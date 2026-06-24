import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { formatApiError, formatEUR, maskIban } from "../lib/api";
import {
  ArrowUpRight, ArrowDownLeft, Send, Receipt, QrCode, Plus,
  TrendingUp, ChevronRight, Sparkles, Clock, X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";

const QUICK_ACTIONS = [
  { to: "/send", label: "Send", icon: Send, tid: "qa-send" },
  { to: "/transactions", label: "Activity", icon: Receipt, tid: "qa-activity" },
  { to: "/cards", label: "Cards", icon: QrCode, tid: "qa-cards" },
  { to: "/analytics", label: "Insights", icon: TrendingUp, tid: "qa-insights" },
];

function CardVisual({ account, primary }) {
  return (
    <div className={`relative rounded-2xl p-6 overflow-hidden shadow-lg ${primary ? "bg-slate-900" : "bg-gradient-to-br from-slate-800 to-slate-900"} text-white card-shine min-h-[180px] flex flex-col justify-between`}>
      <div className="absolute -right-12 -top-12 w-44 h-44 rounded-full bg-[#FF6200]/30 blur-3xl" />
      <div className="absolute right-4 top-4 w-2 h-2 bg-[#FF6200] rounded-full" />
      <div className="relative">
        <div className="text-xs font-bold uppercase tracking-[0.15em] text-white/60">{account.name}</div>
        <div className="font-mono text-xs text-white/70 mt-1">{maskIban(account.iban)}</div>
      </div>
      <div className="relative">
        <div className="text-xs text-white/60 uppercase tracking-wider mb-1">Available balance</div>
        <div className="font-display text-3xl sm:text-4xl font-bold" data-testid={`balance-${account.type}`}>
          {formatEUR(account.balance)}
        </div>
      </div>
    </div>
  );
}

function TxRow({ tx }) {
  const positive = tx.amount > 0;
  return (
    <div className="flex items-center gap-4 py-3 border-b border-slate-100 last:border-0" data-testid={`tx-row-${tx.id}`}>
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${positive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-700"}`}>
        {positive ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-slate-900 truncate">{tx.description}</div>
        <div className="text-xs text-slate-500">{tx.category} · {new Date(tx.timestamp).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}</div>
      </div>
      <div className={`font-mono text-sm font-semibold ${positive ? "text-emerald-600" : "text-slate-900"}`}>
        {positive ? "+" : ""}{formatEUR(tx.amount)}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [pending, setPending] = useState([]);

  const loadAll = () => Promise.all([
    api.get("/accounts").then((r) => setAccounts(r.data)),
    api.get("/transactions?limit=8").then((r) => setTransactions(r.data)),
    api.get("/analytics/monthly?months=6").then((r) => setMonthly(r.data)),
    api.get("/payments/pending").then((r) => setPending(r.data)),
  ]).catch(() => {});

  useEffect(() => { loadAll(); }, []);

  const cancelPending = async (tx) => {
    try {
      await api.post(`/payments/${tx.id}/cancel`);
      toast.success("Pending payment cancelled");
      loadAll();
    } catch (e) {
      toast.error(formatApiError(e));
    }
  };

  const total = accounts.reduce((s, a) => s + (a.type !== "credit" ? a.balance : 0), 0);
  const primary = accounts[0];

  return (
    <div className="space-y-6 sm:space-y-8 animate-float-in max-w-3xl mx-auto">
      {/* Mobile-style hero */}
      <div className="text-center sm:text-left">
        <div className="text-xs font-bold uppercase tracking-[0.15em] text-slate-500">
          {new Date().toLocaleDateString("en-AU", { weekday: "long" })}
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-1">
          Hi {user?.name?.split(" ")[0] || "there"},
        </h1>
        <p className="text-slate-500 text-sm mt-1">Welcome back to ING Direct.</p>
      </div>

      {/* Total balance hero card (ING-style) */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 text-center sm:text-left shadow-sm">
        <div className="text-xs font-bold uppercase tracking-[0.15em] text-slate-500">Total balance</div>
        <div className="font-display text-4xl sm:text-5xl font-bold text-slate-900 tracking-tight mt-1" data-testid="total-balance">
          {formatEUR(total)}
        </div>
        <div className="text-xs text-slate-400 mt-1">across {accounts.length} account{accounts.length !== 1 ? "s" : ""}</div>
      </div>

      {/* Quick actions — pill-style like ING mobile */}
      <div className="grid grid-cols-4 gap-3" data-testid="quick-actions">
        {QUICK_ACTIONS.map(({ to, label, icon: Icon, tid }) => (
          <Link
            key={to} to={to} data-testid={tid}
            className="flex flex-col items-center gap-2 bg-white border border-slate-200 rounded-2xl py-4 hover:border-[#FF6200] hover:-translate-y-0.5 transition-all"
          >
            <div className="w-11 h-11 rounded-full bg-[#FFF0E5] flex items-center justify-center text-[#FF6200]">
              <Icon className="w-5 h-5" />
            </div>
            <span className="text-xs font-semibold text-slate-700">{label}</span>
          </Link>
        ))}
      </div>

      {/* Bento grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Primary card */}
        <div className="lg:col-span-2 space-y-5">
          {primary && <CardVisual account={primary} primary />}

          {/* Monthly flow chart */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900">Cash flow</h3>
                <p className="text-xs text-slate-500">Income vs spending · last 6 months</p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#FF6200]" /> Spending</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-slate-900" /> Income</span>
              </div>
            </div>
            <div className="h-56" data-testid="cash-flow-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "rgba(255,98,0,0.05)" }}
                    contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 13 }}
                    formatter={(v) => `A$${Number(v).toFixed(2)}`}
                  />
                  <Bar dataKey="income" fill="#0A0A0A" radius={[8, 8, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="spending" fill="#FF6200" radius={[8, 8, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          {/* Accounts list */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-semibold text-slate-900">Your accounts</h3>
              <button className="text-xs text-slate-500 hover:text-[#FF6200]" data-testid="add-account-btn">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1" data-testid="accounts-list">
              {accounts.map((a) => (
                <div key={a.id} className="flex items-center gap-3 py-2.5 border-b border-slate-100 last:border-0">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${a.color}15`, color: a.color }}>
                    <span className="font-bold text-xs">{a.type.slice(0, 2).toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{a.name}</div>
                    <div className="text-[11px] font-mono text-slate-500">{maskIban(a.iban)}</div>
                  </div>
                  <div className="text-sm font-mono font-semibold text-slate-900">{formatEUR(a.balance)}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Smart insight */}
          <div className="bg-gradient-to-br from-[#FFF0E5] to-white border border-orange-100 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-[#FF6200]" />
              <div className="text-xs font-bold uppercase tracking-wider text-[#E65800]">Smart insight</div>
            </div>
            <p className="text-sm text-slate-800 leading-relaxed">
              You've spent <span className="font-bold">22% less on groceries</span> this month. Keep it up — that's A$38 saved.
            </p>
          </div>

          {/* Pending PayID holds */}
          {pending.length > 0 && (
            <div className="bg-white border border-amber-200 rounded-2xl p-5" data-testid="pending-holds">
              <div className="flex items-center gap-2 mb-3">
                <Clock className="w-4 h-4 text-amber-600" />
                <div className="text-xs font-bold uppercase tracking-wider text-amber-700">PayID holds</div>
              </div>
              <div className="space-y-2.5">
                {pending.map((tx) => {
                  const releaseMs = new Date(tx.release_at) - new Date();
                  const hrs = Math.max(0, Math.floor(releaseMs / 3600000));
                  const mins = Math.max(0, Math.floor((releaseMs % 3600000) / 60000));
                  return (
                    <div key={tx.id} className="flex items-center justify-between gap-3 py-1.5" data-testid={`pending-${tx.id}`}>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">{tx.counterparty_name}</div>
                        <div className="text-[11px] text-amber-700 font-mono">Releases in {hrs}h {mins}m</div>
                      </div>
                      <div className="text-sm font-mono font-semibold text-slate-900">{formatEUR(tx.amount)}</div>
                      <button
                        onClick={() => cancelPending(tx)}
                        data-testid={`cancel-pending-${tx.id}`}
                        className="w-7 h-7 rounded-full bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-500 flex items-center justify-center transition"
                        title="Cancel hold"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent transactions */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-display text-lg font-semibold text-slate-900">Recent activity</h3>
          <Link to="/transactions" className="text-xs text-[#FF6200] font-semibold flex items-center gap-0.5" data-testid="see-all-tx">
            See all <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div data-testid="recent-tx-list">
          {transactions.map((tx) => <TxRow key={tx.id} tx={tx} />)}
          {transactions.length === 0 && (
            <div className="text-sm text-slate-400 py-6 text-center">No transactions yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}
