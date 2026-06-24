from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import bcrypt
import jwt
import secrets
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, Query
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict


# ---------------- DB ----------------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_ALGORITHM = "HS256"
JWT_SECRET = os.environ['JWT_SECRET']

app = FastAPI(title="ING Direct Banking API")
api_router = APIRouter(prefix="/api")


# ---------------- Helpers ----------------
def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def now_iso() -> str:
    return now_utc().isoformat()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id, "email": email,
        "exp": now_utc() + timedelta(hours=12),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": now_utc() + timedelta(days=7), "type": "refresh"}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def set_auth_cookies(response: Response, access: str, refresh: str):
    response.set_cookie(key="access_token", value=access, httponly=True, secure=True,
                        samesite="none", max_age=43200, path="/")
    response.set_cookie(key="refresh_token", value=refresh, httponly=True, secure=True,
                        samesite="none", max_age=604800, path="/")


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ---------------- Models ----------------
class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TransferRequest(BaseModel):
    from_account_id: str
    to_iban: str
    to_name: str
    amount: float = Field(gt=0)
    description: str = ""
    category: str = "Transfer"


class BillPayRequest(BaseModel):
    from_account_id: str
    biller_name: str
    biller_account: str
    amount: float = Field(gt=0)
    reference: str = ""


class PayIDLookupRequest(BaseModel):
    payid: str


class PayIDSendRequest(BaseModel):
    from_account_id: str
    to_payid: str
    amount: float = Field(gt=0)
    description: str = ""
    pin: Optional[str] = None


class SetPinRequest(BaseModel):
    pin: str = Field(min_length=4, max_length=4)


class VerifyPinRequest(BaseModel):
    pin: str


class WebAuthnRegister(BaseModel):
    credential_id: str
    public_key: str = ""


class WebAuthnAssert(BaseModel):
    email: EmailStr
    credential_id: str


class CardFreezeRequest(BaseModel):
    frozen: bool


class ProfileUpdate(BaseModel):
    name: Optional[str] = None


# ---------------- Demo Data Seeder ----------------
def random_iban() -> str:
    return "NL" + "".join([str(secrets.randbelow(10)) for _ in range(2)]) + "INGB" + "".join([str(secrets.randbelow(10)) for _ in range(10)])


def random_card_number() -> str:
    return " ".join(["".join([str(secrets.randbelow(10)) for _ in range(4)]) for _ in range(4)])


async def seed_user_assets(user_id: str, user_name: str):
    """Create demo accounts, cards, and transactions for a new user."""
    accounts = [
        {
            "id": str(uuid.uuid4()), "user_id": user_id,
            "name": "Orange Everyday", "type": "checking",
            "iban": random_iban(), "balance": 4287.45,
            "currency": "AUD", "color": "#FF6200",
            "created_at": now_iso(),
        },
        {
            "id": str(uuid.uuid4()), "user_id": user_id,
            "name": "Orange Savings", "type": "savings",
            "iban": random_iban(), "balance": 18500.00,
            "currency": "AUD", "color": "#0A0A0A",
            "created_at": now_iso(),
        },
        {
            "id": str(uuid.uuid4()), "user_id": user_id,
            "name": "Credit Line", "type": "credit",
            "iban": random_iban(), "balance": -312.80,
            "credit_limit": 5000.00,
            "currency": "AUD", "color": "#52525B",
            "created_at": now_iso(),
        },
    ]
    await db.accounts.insert_many(accounts)

    checking_id = accounts[0]["id"]
    credit_id = accounts[2]["id"]

    cards = [
        {
            "id": str(uuid.uuid4()), "user_id": user_id, "account_id": checking_id,
            "card_number": random_card_number(), "holder": user_name.upper(),
            "expiry": "12/29", "cvv": "***", "type": "debit",
            "brand": "Mastercard", "frozen": False,
            "monthly_limit": 3000.00, "monthly_spent": 845.20,
            "created_at": now_iso(),
        },
        {
            "id": str(uuid.uuid4()), "user_id": user_id, "account_id": credit_id,
            "card_number": random_card_number(), "holder": user_name.upper(),
            "expiry": "08/28", "cvv": "***", "type": "credit",
            "brand": "Visa", "frozen": False,
            "monthly_limit": 5000.00, "monthly_spent": 312.80,
            "created_at": now_iso(),
        },
    ]
    await db.cards.insert_many(cards)

    samples = [
        ("Woolworths", -64.32, "Groceries", -1),
        ("Salary - Acme Pty Ltd", 3850.00, "Income", -3),
        ("Spotify Premium", -10.99, "Entertainment", -2),
        ("Sydney Trains", -28.40, "Transport", -4),
        ("Amazon AU Order", -129.95, "Shopping", -5),
        ("Coffee Club", -4.20, "Food & Drink", -6),
        ("AGL Energy", -89.00, "Utilities", -8),
        ("Transfer to Anna", -120.00, "Transfer", -9),
        ("Apple Services", -9.99, "Entertainment", -10),
        ("Coles Supermarket", -42.18, "Groceries", -11),
        ("Kmart", -17.50, "Shopping", -12),
        ("Refund - The Iconic", 56.00, "Refund", -13),
        ("Uber Eats", -22.40, "Food & Drink", -14),
        ("ATO - Tax", -180.00, "Tax", -15),
        ("Booking.com", -312.00, "Travel", -18),
    ]
    txs = []
    for desc, amt, cat, days in samples:
        ts = now_utc() + timedelta(days=days, hours=secrets.randbelow(20))
        txs.append({
            "id": str(uuid.uuid4()), "user_id": user_id,
            "account_id": checking_id, "amount": amt,
            "description": desc, "category": cat,
            "type": "credit" if amt > 0 else "debit",
            "timestamp": ts.isoformat(),
            "counterparty_iban": random_iban() if amt < 0 else None,
            "status": "completed",
        })
    await db.transactions.insert_many(txs)


# ---------------- Auth Endpoints ----------------
@api_router.post("/auth/register")
async def register(payload: RegisterRequest, response: Response):
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id, "email": email, "name": payload.name,
        "password_hash": hash_password(payload.password),
        "role": "user", "created_at": now_iso(),
        "avatar_url": "https://images.unsplash.com/photo-1589386417686-0d34b5903d23",
    }
    await db.users.insert_one(user_doc)
    await seed_user_assets(user_id, payload.name)
    access = create_access_token(user_id, email)
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return {
        "id": user_id, "email": email, "name": payload.name,
        "role": "user", "avatar_url": user_doc["avatar_url"],
        "access_token": access,
    }


@api_router.post("/auth/login")
async def login(payload: LoginRequest, response: Response):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    access = create_access_token(user["id"], email)
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    return {
        "id": user["id"], "email": user["email"], "name": user["name"],
        "role": user.get("role", "user"),
        "avatar_url": user.get("avatar_url"),
        "access_token": access,
    }


@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"success": True}


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


# ---------------- Accounts ----------------
@api_router.get("/accounts")
async def list_accounts(user: dict = Depends(get_current_user)):
    accounts = await db.accounts.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    return accounts


@api_router.get("/accounts/{account_id}")
async def get_account(account_id: str, user: dict = Depends(get_current_user)):
    acc = await db.accounts.find_one({"id": account_id, "user_id": user["id"]}, {"_id": 0})
    if not acc:
        raise HTTPException(status_code=404, detail="Account not found")
    return acc


# ---------------- Hold release helper ----------------
async def release_expired_holds(user_id: str):
    """Auto-complete any pending_hold transactions whose release_at has passed.
       Deducts the amount from the source account when releasing."""
    now = now_iso()
    pending = await db.transactions.find({
        "user_id": user_id, "status": "pending_hold",
        "release_at": {"$lte": now}
    }).to_list(200)
    for tx in pending:
        acc = await db.accounts.find_one({"id": tx["account_id"]})
        if acc:
            await db.accounts.update_one(
                {"id": acc["id"]},
                {"$set": {"balance": acc["balance"] - abs(tx["amount"])}}
            )
        await db.transactions.update_one(
            {"id": tx["id"]},
            {"$set": {"status": "completed", "released_at": now}}
        )


# ---------------- Transactions ----------------
@api_router.get("/transactions")
async def list_transactions(
    user: dict = Depends(get_current_user),
    account_id: Optional[str] = None,
    search: Optional[str] = None,
    category: Optional[str] = None,
    limit: int = 100,
):
    await release_expired_holds(user["id"])
    query = {"user_id": user["id"]}
    if account_id:
        query["account_id"] = account_id
    if category and category != "all":
        query["category"] = category
    if search:
        query["description"] = {"$regex": search, "$options": "i"}
    txs = await db.transactions.find(query, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    return txs


# ---------------- Transfers / Live Payment ----------------
@api_router.post("/transfers")
async def create_transfer(payload: TransferRequest, user: dict = Depends(get_current_user)):
    acc = await db.accounts.find_one({"id": payload.from_account_id, "user_id": user["id"]})
    if not acc:
        raise HTTPException(status_code=404, detail="Source account not found")
    if acc["type"] != "credit" and acc["balance"] < payload.amount:
        raise HTTPException(status_code=400, detail="Insufficient funds")
    if acc["type"] == "credit":
        used = abs(acc["balance"])
        if used + payload.amount > acc.get("credit_limit", 0):
            raise HTTPException(status_code=400, detail="Credit limit exceeded")

    new_balance = acc["balance"] - payload.amount
    await db.accounts.update_one({"id": acc["id"]}, {"$set": {"balance": new_balance}})

    tx = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "account_id": acc["id"],
        "amount": -payload.amount,
        "description": f"Transfer to {payload.to_name}" + (f" - {payload.description}" if payload.description else ""),
        "category": payload.category or "Transfer",
        "type": "debit",
        "timestamp": now_iso(),
        "counterparty_iban": payload.to_iban,
        "counterparty_name": payload.to_name,
        "status": "completed",
    }
    await db.transactions.insert_one(tx)
    tx.pop("_id", None)
    return {"transaction": tx, "new_balance": new_balance}


# ---------------- Bill payments ----------------
@api_router.post("/bills/pay")
async def pay_bill(payload: BillPayRequest, user: dict = Depends(get_current_user)):
    acc = await db.accounts.find_one({"id": payload.from_account_id, "user_id": user["id"]})
    if not acc:
        raise HTTPException(status_code=404, detail="Account not found")
    if acc["balance"] < payload.amount and acc["type"] != "credit":
        raise HTTPException(status_code=400, detail="Insufficient funds")
    new_balance = acc["balance"] - payload.amount
    await db.accounts.update_one({"id": acc["id"]}, {"$set": {"balance": new_balance}})
    tx = {
        "id": str(uuid.uuid4()), "user_id": user["id"], "account_id": acc["id"],
        "amount": -payload.amount, "description": f"Bill: {payload.biller_name}",
        "category": "Bills", "type": "debit", "timestamp": now_iso(),
        "counterparty_iban": payload.biller_account, "counterparty_name": payload.biller_name,
        "status": "completed", "reference": payload.reference,
    }
    await db.transactions.insert_one(tx)
    tx.pop("_id", None)
    return {"transaction": tx, "new_balance": new_balance}


# ---------------- PayID (24h hold) ----------------
@api_router.post("/payid/lookup")
async def payid_lookup(payload: PayIDLookupRequest, user: dict = Depends(get_current_user)):
    """Look up a recipient by PayID (email). Returns the masked name if found."""
    pid = payload.payid.lower().strip()
    recipient = await db.users.find_one({"email": pid}, {"_id": 0, "name": 1, "email": 1, "id": 1})
    if not recipient or recipient["id"] == user["id"]:
        # demo: also allow any well-formed email as an external PayID
        if "@" in pid and "." in pid:
            return {"found": True, "external": True, "name": pid.split("@")[0].title(), "payid": pid}
        raise HTTPException(status_code=404, detail="PayID not found")
    return {"found": True, "external": False, "name": recipient["name"], "payid": pid}


@api_router.post("/payid/send")
async def payid_send(payload: PayIDSendRequest, user: dict = Depends(get_current_user)):
    """Send via PayID with a mandatory 24h hold. PIN required."""
    # Verify PIN
    full_user = await db.users.find_one({"id": user["id"]})
    if not full_user or not full_user.get("pin_hash"):
        raise HTTPException(status_code=400, detail="Set your PIN in Profile first")
    if not payload.pin or not verify_password(payload.pin, full_user["pin_hash"]):
        raise HTTPException(status_code=401, detail="Incorrect PIN")

    acc = await db.accounts.find_one({"id": payload.from_account_id, "user_id": user["id"]})
    if not acc:
        raise HTTPException(status_code=404, detail="Source account not found")

    pending_txs = await db.transactions.find({
        "user_id": user["id"], "account_id": acc["id"], "status": "pending_hold"
    }).to_list(200)
    pending_total = sum(abs(t["amount"]) for t in pending_txs)
    available = acc["balance"] - pending_total

    if acc["type"] != "credit" and available < payload.amount:
        raise HTTPException(status_code=400, detail=f"Insufficient available funds (A${available:.2f} available after pending holds)")

    pid = payload.to_payid.lower().strip()
    recipient = await db.users.find_one({"email": pid}, {"_id": 0, "id": 1, "name": 1})
    recipient_name = recipient["name"] if recipient else pid.split("@")[0].title()

    release_at = (now_utc() + timedelta(hours=24)).isoformat()
    tx_id = str(uuid.uuid4())
    tx = {
        "id": tx_id, "user_id": user["id"], "account_id": acc["id"],
        "amount": -payload.amount,
        "description": f"PayID to {recipient_name}" + (f" - {payload.description}" if payload.description else ""),
        "category": "PayID", "type": "debit", "timestamp": now_iso(),
        "counterparty_payid": pid, "counterparty_name": recipient_name,
        "counterparty_user_id": recipient["id"] if recipient else None,
        "status": "pending_hold", "release_at": release_at,
    }
    await db.transactions.insert_one(tx)

    # Notify recipient AND create paired pending credit on their account
    if recipient:
        rec_acc = await db.accounts.find_one(
            {"user_id": recipient["id"], "type": "checking"}, {"_id": 0}
        )
        paired_id = str(uuid.uuid4())
        if rec_acc:
            await db.transactions.insert_one({
                "id": paired_id, "user_id": recipient["id"], "account_id": rec_acc["id"],
                "amount": payload.amount,
                "description": f"PayID from {user['name']}" + (f" - {payload.description}" if payload.description else ""),
                "category": "PayID", "type": "credit", "timestamp": now_iso(),
                "counterparty_payid": user["email"], "counterparty_name": user["name"],
                "counterparty_user_id": user["id"],
                "status": "pending_credit", "release_at": release_at,
                "paired_tx_id": tx_id,
            })
            await db.transactions.update_one({"id": tx_id}, {"$set": {"paired_tx_id": paired_id}})

        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "user_id": recipient["id"],
            "type": "incoming_hold", "title": "Incoming PayID in 24h",
            "body": f"{user['name']} sent you A${payload.amount:.2f}. Releases {datetime.fromisoformat(release_at).strftime('%d %b, %H:%M')}.",
            "amount": payload.amount, "from_name": user["name"],
            "related_tx_id": tx_id, "read": False, "created_at": now_iso(),
        })

    tx.pop("_id", None)
    return {"transaction": tx, "available_balance": available - payload.amount, "release_at": release_at}


# ---------------- PIN management ----------------
@api_router.post("/profile/set-pin")
async def set_pin(payload: SetPinRequest, user: dict = Depends(get_current_user)):
    if not payload.pin.isdigit() or len(payload.pin) != 4:
        raise HTTPException(status_code=400, detail="PIN must be exactly 4 digits")
    await db.users.update_one({"id": user["id"]}, {"$set": {"pin_hash": hash_password(payload.pin)}})
    return {"success": True}


@api_router.post("/profile/verify-pin")
async def verify_pin(payload: VerifyPinRequest, user: dict = Depends(get_current_user)):
    full_user = await db.users.find_one({"id": user["id"]})
    if not full_user or not full_user.get("pin_hash"):
        raise HTTPException(status_code=400, detail="No PIN set")
    if not verify_password(payload.pin, full_user["pin_hash"]):
        raise HTTPException(status_code=401, detail="Incorrect PIN")
    return {"success": True}


# ---------------- Notifications ----------------
@api_router.get("/notifications")
async def list_notifications(user: dict = Depends(get_current_user)):
    await release_expired_holds(user["id"])  # also fires release notifs for sender
    items = await db.notifications.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return items


@api_router.post("/notifications/{nid}/read")
async def read_notification(nid: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"id": nid, "user_id": user["id"]}, {"$set": {"read": True}})
    return {"success": True}


@api_router.post("/notifications/read-all")
async def read_all(user: dict = Depends(get_current_user)):
    await db.notifications.update_many({"user_id": user["id"], "read": False}, {"$set": {"read": True}})
    return {"success": True}


# ---------------- WebAuthn (demo: stores credential, no signature verify) ----------------
@api_router.post("/webauthn/register")
async def webauthn_register(payload: WebAuthnRegister, user: dict = Depends(get_current_user)):
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"webauthn_credential_id": payload.credential_id,
                  "webauthn_public_key": payload.public_key}}
    )
    return {"success": True}


@api_router.post("/webauthn/assert")
async def webauthn_assert(payload: WebAuthnAssert, response: Response):
    user = await db.users.find_one({"email": payload.email.lower().strip()})
    if not user or user.get("webauthn_credential_id") != payload.credential_id:
        raise HTTPException(status_code=401, detail="Biometric not recognized")
    access = create_access_token(user["id"], user["email"])
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    return {"id": user["id"], "email": user["email"], "name": user["name"],
            "role": user.get("role", "user"), "avatar_url": user.get("avatar_url"),
            "access_token": access}


@api_router.get("/payments/pending")
async def list_pending(user: dict = Depends(get_current_user)):
    txs = await db.transactions.find(
        {"user_id": user["id"], "status": "pending_hold"},
        {"_id": 0}
    ).sort("release_at", 1).to_list(100)
    return txs


@api_router.post("/payments/{tx_id}/cancel")
async def cancel_pending(tx_id: str, user: dict = Depends(get_current_user)):
    tx = await db.transactions.find_one({"id": tx_id, "user_id": user["id"]})
    if not tx:
        raise HTTPException(status_code=404, detail="Payment not found")
    if tx.get("status") != "pending_hold":
        raise HTTPException(status_code=400, detail="Only pending payments can be cancelled")
    await db.transactions.update_one(
        {"id": tx_id},
        {"$set": {"status": "cancelled", "cancelled_at": now_iso()}}
    )
    # Also cancel paired incoming credit on recipient side
    paired = tx.get("paired_tx_id")
    if paired:
        await db.transactions.update_one(
            {"id": paired},
            {"$set": {"status": "cancelled", "cancelled_at": now_iso()}}
        )
    return {"success": True, "id": tx_id}


# ---------------- Cards ----------------
@api_router.get("/cards")
async def list_cards(user: dict = Depends(get_current_user)):
    cards = await db.cards.find({"user_id": user["id"]}, {"_id": 0}).to_list(50)
    return cards


@api_router.patch("/cards/{card_id}/freeze")
async def freeze_card(card_id: str, payload: CardFreezeRequest, user: dict = Depends(get_current_user)):
    res = await db.cards.update_one(
        {"id": card_id, "user_id": user["id"]},
        {"$set": {"frozen": payload.frozen}}
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Card not found")
    card = await db.cards.find_one({"id": card_id}, {"_id": 0})
    return card


# ---------------- Analytics ----------------
@api_router.get("/analytics/spending")
async def spending_by_category(user: dict = Depends(get_current_user), days: int = 30):
    cutoff = (now_utc() - timedelta(days=days)).isoformat()
    pipeline = [
        {"$match": {
            "user_id": user["id"],
            "amount": {"$lt": 0},
            "timestamp": {"$gte": cutoff},
        }},
        {"$group": {"_id": "$category", "total": {"$sum": "$amount"}, "count": {"$sum": 1}}},
        {"$project": {"category": "$_id", "total": {"$abs": "$total"}, "count": 1, "_id": 0}},
        {"$sort": {"total": -1}},
    ]
    results = await db.transactions.aggregate(pipeline).to_list(50)
    return results


@api_router.get("/analytics/monthly")
async def monthly_flow(user: dict = Depends(get_current_user), months: int = 6):
    cutoff = (now_utc() - timedelta(days=months * 31)).isoformat()
    pipeline = [
        {"$match": {"user_id": user["id"], "timestamp": {"$gte": cutoff}}},
        {"$addFields": {"ts_date": {"$toDate": "$timestamp"}}},
        {"$group": {
            "_id": {"y": {"$year": "$ts_date"}, "m": {"$month": "$ts_date"}},
            "income": {"$sum": {"$cond": [{"$gt": ["$amount", 0]}, "$amount", 0]}},
            "spending": {"$sum": {"$cond": [{"$lt": ["$amount", 0]}, {"$abs": "$amount"}, 0]}},
        }},
        {"$sort": {"_id.y": 1, "_id.m": 1}},
    ]
    results = await db.transactions.aggregate(pipeline).to_list(50)
    out = []
    months_label = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    for r in results:
        out.append({
            "label": months_label[r["_id"]["m"] - 1],
            "income": round(r["income"], 2),
            "spending": round(r["spending"], 2),
        })
    return out


# ---------------- Profile ----------------
@api_router.patch("/profile")
async def update_profile(payload: ProfileUpdate, user: dict = Depends(get_current_user)):
    updates = {}
    if payload.name:
        updates["name"] = payload.name
    if updates:
        await db.users.update_one({"id": user["id"]}, {"$set": updates})
    new_user = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return new_user


@api_router.get("/")
async def root():
    return {"message": "ING Direct Banking API"}


# ---------------- App setup ----------------
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.accounts.create_index("user_id")
    await db.transactions.create_index([("user_id", 1), ("timestamp", -1)])
    await db.cards.create_index("user_id")
    await db.notifications.create_index([("user_id", 1), ("created_at", -1)])

    admin_email = os.environ.get("ADMIN_EMAIL", "demo@ing.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "ING2026!demo")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        admin_id = str(uuid.uuid4())
        await db.users.insert_one({
            "id": admin_id, "email": admin_email, "name": "Stacey Fry",
            "password_hash": hash_password(admin_password),
            "pin_hash": hash_password("1234"),
            "role": "user", "created_at": now_iso(),
            "avatar_url": "https://images.unsplash.com/photo-1589386417686-0d34b5903d23",
        })
        await seed_user_assets(admin_id, "Stacey Fry")
        logger.info(f"Seeded demo user {admin_email}")
    else:
        updates = {"name": "Stacey Fry"}
        if not verify_password(admin_password, existing["password_hash"]):
            updates["password_hash"] = hash_password(admin_password)
        if not existing.get("pin_hash"):
            updates["pin_hash"] = hash_password("1234")
        await db.users.update_one({"email": admin_email}, {"$set": updates})


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
