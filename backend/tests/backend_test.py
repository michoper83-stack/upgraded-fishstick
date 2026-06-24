"""ING Direct Banking - Backend API tests."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://pay-live.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"
DEMO_EMAIL = "demo@ing.com"
DEMO_PASS = "ING2026!demo"


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def auth(session):
    r = session.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASS})
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "access_token" in data
    token = data["access_token"]
    session.headers.update({"Authorization": f"Bearer {token}"})
    return data


# --- Auth ---
class TestAuth:
    def test_login_success(self, session, auth):
        assert auth["email"] == DEMO_EMAIL
        assert "access_token" in auth

    def test_login_bad_password(self, session):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me(self, session, auth):
        r = session.get(f"{API}/auth/me")
        assert r.status_code == 200
        assert r.json()["email"] == DEMO_EMAIL

    def test_me_unauthenticated(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_register_and_seed(self):
        s = requests.Session()
        email = f"TEST_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/register", json={"name": "Test User", "email": email, "password": "Pass1234"})
        assert r.status_code == 200, r.text
        token = r.json()["access_token"]
        s.headers.update({"Authorization": f"Bearer {token}"})
        # verify seeded accounts
        accs = s.get(f"{API}/accounts").json()
        assert len(accs) == 3
        names = sorted([a["name"] for a in accs])
        assert names == sorted(["Orange Everyday", "Orange Savings", "Credit Line"])
        cards = s.get(f"{API}/cards").json()
        assert len(cards) == 2
        txs = s.get(f"{API}/transactions").json()
        assert len(txs) >= 10

    def test_register_duplicate(self, session):
        r = session.post(f"{API}/auth/register", json={"name": "Demo", "email": DEMO_EMAIL, "password": "whatever"})
        assert r.status_code == 400


# --- Accounts ---
class TestAccounts:
    def test_list_accounts(self, session, auth):
        r = session.get(f"{API}/accounts")
        assert r.status_code == 200
        accs = r.json()
        assert len(accs) >= 3
        for a in accs:
            assert "_id" not in a
            assert "balance" in a and "iban" in a

    def test_get_single_account(self, session, auth):
        accs = session.get(f"{API}/accounts").json()
        aid = accs[0]["id"]
        r = session.get(f"{API}/accounts/{aid}")
        assert r.status_code == 200
        assert r.json()["id"] == aid


# --- Transactions ---
class TestTransactions:
    def test_list_transactions(self, session, auth):
        r = session.get(f"{API}/transactions")
        assert r.status_code == 200
        txs = r.json()
        assert isinstance(txs, list)
        assert len(txs) > 0

    def test_search_transactions(self, session, auth):
        r = session.get(f"{API}/transactions", params={"search": "Spotify"})
        assert r.status_code == 200
        txs = r.json()
        for t in txs:
            assert "spotify" in t["description"].lower()

    def test_category_filter(self, session, auth):
        r = session.get(f"{API}/transactions", params={"category": "Groceries"})
        assert r.status_code == 200
        for t in r.json():
            assert t["category"] == "Groceries"


# --- Transfers ---
class TestTransfers:
    def test_transfer_success_and_balance(self, session, auth):
        accs = session.get(f"{API}/accounts").json()
        checking = next(a for a in accs if a["name"] == "Orange Everyday")
        before = checking["balance"]
        amount = 12.34
        r = session.post(f"{API}/transfers", json={
            "from_account_id": checking["id"], "to_iban": "NL00INGB1234567890",
            "to_name": "Alice", "amount": amount, "description": "Test", "category": "Transfer"
        })
        assert r.status_code == 200, r.text
        data = r.json()
        assert abs(data["new_balance"] - (before - amount)) < 0.01
        assert data["transaction"]["amount"] == -amount
        # verify persistence
        new_acc = session.get(f"{API}/accounts/{checking['id']}").json()
        assert abs(new_acc["balance"] - (before - amount)) < 0.01

    def test_transfer_insufficient_funds(self, session, auth):
        accs = session.get(f"{API}/accounts").json()
        checking = next(a for a in accs if a["name"] == "Orange Everyday")
        r = session.post(f"{API}/transfers", json={
            "from_account_id": checking["id"], "to_iban": "NL00INGB1234567890",
            "to_name": "X", "amount": checking["balance"] + 100000, "description": "", "category": "Transfer"
        })
        assert r.status_code == 400

    def test_transfer_invalid_account(self, session, auth):
        r = session.post(f"{API}/transfers", json={
            "from_account_id": "nope", "to_iban": "NL00INGB1234567890",
            "to_name": "X", "amount": 1, "description": "", "category": "Transfer"
        })
        assert r.status_code == 404


# --- Cards ---
class TestCards:
    def test_list_cards(self, session, auth):
        r = session.get(f"{API}/cards")
        assert r.status_code == 200
        assert len(r.json()) >= 2

    def test_freeze_card(self, session, auth):
        cards = session.get(f"{API}/cards").json()
        cid = cards[0]["id"]
        r = session.patch(f"{API}/cards/{cid}/freeze", json={"frozen": True})
        assert r.status_code == 200
        assert r.json()["frozen"] is True
        r2 = session.patch(f"{API}/cards/{cid}/freeze", json={"frozen": False})
        assert r2.json()["frozen"] is False


# --- Analytics ---
class TestAnalytics:
    def test_spending(self, session, auth):
        r = session.get(f"{API}/analytics/spending", params={"days": 30})
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_spending_range_7(self, session, auth):
        r = session.get(f"{API}/analytics/spending", params={"days": 7})
        assert r.status_code == 200

    def test_monthly(self, session, auth):
        r = session.get(f"{API}/analytics/monthly")
        assert r.status_code == 200


# --- Profile ---
class TestProfile:
    def test_update_name(self, session, auth):
        r = session.patch(f"{API}/profile", json={"name": "Demo User Updated"})
        assert r.status_code == 200
        assert r.json()["name"] == "Demo User Updated"
        # revert
        session.patch(f"{API}/profile", json={"name": "Demo User"})


# --- Logout ---
class TestLogout:
    def test_logout(self):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASS})
        assert r.status_code == 200
        r2 = s.post(f"{API}/auth/logout")
        assert r2.status_code == 200
