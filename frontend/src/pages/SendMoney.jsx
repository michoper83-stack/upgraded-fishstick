import React, { useEffect, useState } from "react";
import api, { formatApiError, formatEUR, maskIban } from "../lib/api";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ShieldCheck, CheckCircle2, ChevronRight, AtSign, CreditCard, Clock } from "lucide-react";

const QUICK_CONTACTS_IBAN = [
  { name: "Anna Smith", iban: "AU12-INGB-0001-2345-67" },
  { name: "Maxime Lee", iban: "AU44-INGB-0002-3456-78" },
];

const QUICK_CONTACTS_PAYID = [
  { name: "Anna Smith", payid: "anna.smith@email.com" },
  { name: "Lukas Bauer", payid: "lukas@bauer.com" },
  { name: "Sofia Rossi", payid: "sofia.rossi@email.com" },
];

export default function SendMoney() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("iban"); // 'iban' | 'payid'
  const [accounts, setAccounts] = useState([]);
  const [step, setStep] = useState(1);
  const [fromId, setFromId] = useState("");

  // IBAN fields
  const [toIban, setToIban] = useState("");
  const [toName, setToName] = useState("");

  // PayID fields
  const [toPayid, setToPayid] = useState("");
  const [resolvedName, setResolvedName] = useState("");

  // shared
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    api.get("/accounts").then((r) => {
      setAccounts(r.data);
      if (r.data.length) setFromId(r.data[0].id);
    });
  }, []);

  const fromAccount = accounts.find((a) => a.id === fromId);
  const switchTab = (t) => { setTab(t); setStep(1); setResult(null); setPin(""); setAmount(""); setDescription(""); setResolvedName(""); setToIban(""); setToName(""); setToPayid(""); };

  const goConfirm = async (e) => {
    e.preventDefault();
    if (!fromId) return toast.error("Pick a source account");
    const n = parseFloat(amount);
    if (!n || n <= 0) return toast.error("Enter a valid amount");

    if (tab === "iban") {
      if (!toIban.trim()) return toast.error("Enter the recipient IBAN");
      if (!toName.trim()) return toast.error("Enter the recipient name");
      if (fromAccount && fromAccount.type !== "credit" && n > fromAccount.balance) return toast.error("Insufficient funds");
      setStep(2);
    } else {
      if (!toPayid.includes("@")) return toast.error("Enter a valid PayID (email)");
      // Lookup
      try {
        const { data } = await api.post("/payid/lookup", { payid: toPayid.trim() });
        setResolvedName(data.name);
        setStep(2);
      } catch (err) {
        toast.error(formatApiError(err));
      }
    }
  };

  const submit = async (pinValue) => {
    setLoading(true);
    try {
      if (tab === "iban") {
        const { data } = await api.post("/transfers", {
          from_account_id: fromId,
          to_iban: toIban.trim().replace(/\s+/g, ""),
          to_name: toName.trim(),
          amount: parseFloat(amount),
          description, category: "Transfer",
        });
        setResult({ ...data, kind: "iban" });
      } else {
        const { data } = await api.post("/payid/send", {
          from_account_id: fromId,
          to_payid: toPayid.trim(),
          amount: parseFloat(amount),
          description,
          pin: pinValue,
        });
        setResult({ ...data, kind: "payid" });
      }
      setStep(4);
      toast.success(tab === "payid" ? "Payment queued — 24h hold applied" : "Payment sent successfully");
    } catch (e) {
      toast.error(formatApiError(e));
      setStep(3); setPin("");
    } finally {
      setLoading(false);
    }
  };

  const handlePinDigit = (d) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) setTimeout(() => submit(next), 200);
  };

  const recipientName = tab === "iban" ? toName : resolvedName;
  const recipientLine = tab === "iban" ? maskIban(toIban) : toPayid;

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-float-in">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">Send money</h1>
        <p className="text-slate-500 mt-1">
          {tab === "iban" ? "Standard transfer — arrives in seconds." : "PayID transfer — held for 24h, then released automatically."}
        </p>
      </div>

      {step === 1 && (
        <>
          {/* Tab switch */}
          <div className="bg-white border border-slate-200 rounded-2xl p-1 flex gap-1" data-testid="send-tabs">
            <button
              type="button" onClick={() => switchTab("iban")}
              data-testid="tab-iban"
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${tab === "iban" ? "bg-[#FF6200] text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              <CreditCard className="w-4 h-4" /> By BSB / IBAN
            </button>
            <button
              type="button" onClick={() => switchTab("payid")}
              data-testid="tab-payid"
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${tab === "payid" ? "bg-[#FF6200] text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              <AtSign className="w-4 h-4" /> By PayID
            </button>
          </div>

          <form onSubmit={goConfirm} className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5" data-testid="send-form">
            {tab === "payid" && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-900" data-testid="payid-hold-notice">
                <Clock className="w-4 h-4 mt-0.5 shrink-0" />
                <div><span className="font-bold">24-hour hold applies.</span> Your balance stays untouched until the hold expires. You can cancel anytime before release.</div>
              </div>
            )}

            {/* Quick contacts */}
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500 mb-3">Quick contacts</div>
              <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
                {(tab === "iban" ? QUICK_CONTACTS_IBAN : QUICK_CONTACTS_PAYID).map((c, idx) => (
                  <button
                    key={idx} type="button"
                    data-testid={`contact-${c.name.split(" ")[0].toLowerCase()}`}
                    onClick={() => {
                      if (tab === "iban") { setToName(c.name); setToIban(c.iban); }
                      else { setToPayid(c.payid); }
                    }}
                    className="flex flex-col items-center gap-1.5 min-w-[72px] group"
                  >
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center font-bold text-slate-700 group-hover:from-[#FFF0E5] group-hover:to-orange-200 transition">
                      {c.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}
                    </div>
                    <span className="text-[11px] font-medium text-slate-600 text-center">{c.name.split(" ")[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">From account</label>
              <select
                value={fromId} onChange={(e) => setFromId(e.target.value)}
                data-testid="send-from-account"
                className="mt-2 w-full bg-white border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} · {formatEUR(a.balance)}</option>
                ))}
              </select>
            </div>

            {tab === "iban" ? (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Recipient name</label>
                  <input
                    value={toName} onChange={(e) => setToName(e.target.value)} required
                    data-testid="send-name" placeholder="Anna Smith"
                    className="mt-2 w-full bg-white border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">BSB / Account</label>
                  <input
                    value={toIban} onChange={(e) => setToIban(e.target.value.toUpperCase())} required
                    data-testid="send-iban" placeholder="062-000 / 12345678"
                    className="mt-2 w-full bg-white border border-slate-300 rounded-xl px-4 py-3 font-mono focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Recipient PayID (email)</label>
                <div className="mt-2 relative">
                  <AtSign className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={toPayid} onChange={(e) => setToPayid(e.target.value.toLowerCase())} required
                    type="email" data-testid="send-payid" placeholder="anna.smith@email.com"
                    className="w-full bg-white border border-slate-300 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Amount (AUD)</label>
              <div className="mt-2 relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-display text-2xl">A$</span>
                <input
                  type="number" step="0.01" min="0.01" required
                  value={amount} onChange={(e) => setAmount(e.target.value)}
                  data-testid="send-amount" placeholder="0.00"
                  className="w-full bg-white border border-slate-300 rounded-xl pl-14 pr-4 py-4 text-2xl font-display font-bold focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Description (optional)</label>
              <input
                value={description} onChange={(e) => setDescription(e.target.value)}
                data-testid="send-description" placeholder="Dinner last week"
                className="mt-2 w-full bg-white border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
              />
            </div>

            <button
              type="submit" data-testid="send-continue"
              className="w-full bg-[#FF6200] text-white hover:bg-[#E65800] rounded-xl px-6 py-3.5 font-semibold transition-colors flex items-center justify-center gap-2"
            >
              Continue <ChevronRight className="w-4 h-4" />
            </button>
          </form>
        </>
      )}

      {step === 2 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5" data-testid="send-confirm">
          <div className="text-center">
            <div className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">You're sending</div>
            <div className="font-display text-5xl font-bold text-slate-900 mt-2">{formatEUR(parseFloat(amount))}</div>
            {tab === "payid" && (
              <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-full">
                <Clock className="w-3.5 h-3.5" /> 24-hour hold
              </div>
            )}
          </div>
          <div className="border-t border-b border-slate-100 py-4 space-y-3">
            <Row label="To" value={recipientName} />
            <Row label={tab === "iban" ? "Account" : "PayID"} value={recipientLine} mono />
            <Row label="From" value={fromAccount?.name} />
            <Row label="Description" value={description || "—"} />
            <Row label="Fee" value={tab === "iban" ? "Free (NPP Instant)" : "Free (PayID)"} highlight />
            {tab === "payid" && <Row label="Releases at" value={new Date(Date.now() + 24*3600*1000).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })} />}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            {tab === "iban" ? "Protected by ING Direct Secure · Arrives within 10 seconds" : "Protected by ING Direct Secure · Cancellable anytime within 24h"}
          </div>
          <div className="flex gap-3">
            <button onClick={() => setStep(1)} className="flex-1 bg-slate-100 text-slate-900 hover:bg-slate-200 rounded-xl px-6 py-3.5 font-semibold transition-colors" data-testid="send-back">Back</button>
            <button onClick={() => setStep(3)} className="flex-1 bg-[#FF6200] text-white hover:bg-[#E65800] rounded-xl px-6 py-3.5 font-semibold transition-colors" data-testid="send-confirm-btn">
              Confirm with PIN
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5 text-center" data-testid="send-pin">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Enter your 4-digit PIN</div>
            <p className="text-xs text-slate-400 mt-1">Default for demo user: <span className="font-mono font-bold">1234</span></p>
          </div>
          <div className="flex justify-center gap-3">
            {[0,1,2,3].map((i) => (
              <div key={i} className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl font-bold ${pin.length > i ? "border-[#FF6200] bg-[#FFF0E5]" : "border-slate-200"}`}>
                {pin.length > i ? "•" : ""}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2 max-w-[260px] mx-auto">
            {["1","2","3","4","5","6","7","8","9","","0","⌫"].map((d, i) => (
              <button
                key={i} disabled={d === "" || loading}
                onClick={() => { if (d === "⌫") return setPin(pin.slice(0, -1)); if (d) handlePinDigit(d); }}
                data-testid={`pin-${d || `blank-${i}`}`}
                className={`h-14 rounded-2xl font-display text-xl font-semibold transition-colors ${d === "" ? "invisible" : "bg-slate-50 hover:bg-slate-100 text-slate-900 active:bg-[#FFF0E5]"}`}
              >
                {d}
              </button>
            ))}
          </div>
          {loading && <div className="text-sm text-[#FF6200] font-medium">Processing payment…</div>}
        </div>
      )}

      {step === 4 && result && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 animate-float-in" data-testid="send-success">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto ${result.kind === "payid" ? "bg-amber-50" : "bg-emerald-50"}`}>
            {result.kind === "payid" ? <Clock className="w-10 h-10 text-amber-500" strokeWidth={2.5} /> : <CheckCircle2 className="w-10 h-10 text-emerald-500" strokeWidth={2.5} />}
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              {result.kind === "payid" ? "Payment scheduled" : "Payment sent"}
            </h2>
            <p className="text-slate-500 mt-1">
              {result.kind === "payid"
                ? `${formatEUR(parseFloat(amount))} is held for 24 hours and will release to ${recipientName}.`
                : `${formatEUR(parseFloat(amount))} is on its way to ${recipientName}.`}
            </p>
          </div>
          <div className="border-t border-slate-100 pt-4 text-left max-w-sm mx-auto space-y-2">
            {result.kind === "iban" ? (
              <Row label="New balance" value={formatEUR(result.new_balance)} highlight />
            ) : (
              <>
                <Row label="Available balance" value={formatEUR(result.available_balance)} highlight />
                <Row label="Releases" value={new Date(result.release_at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })} />
              </>
            )}
            <Row label="Reference" value={result.transaction?.id?.slice(0, 8).toUpperCase()} mono />
          </div>
          <div className="flex gap-3 max-w-sm mx-auto pt-2">
            <button onClick={() => { switchTab(tab); }} className="flex-1 bg-slate-100 text-slate-900 hover:bg-slate-200 rounded-xl px-4 py-3 font-semibold transition-colors" data-testid="send-another">Send another</button>
            <button onClick={() => navigate("/")} className="flex-1 bg-[#FF6200] text-white hover:bg-[#E65800] rounded-xl px-4 py-3 font-semibold transition-colors" data-testid="send-done">Done</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, mono, highlight }) {
  return (
    <div className="flex justify-between items-center text-sm">
      <span className="text-slate-500">{label}</span>
      <span className={`${mono ? "font-mono" : "font-semibold"} ${highlight ? "text-[#FF6200] font-bold" : "text-slate-900"}`}>{value}</span>
    </div>
  );
}
