import React, { useEffect, useMemo, useState } from "react";
import api, { formatEUR } from "../lib/api";
import { ArrowDownLeft, ArrowUpRight, Search, Filter } from "lucide-react";

const CATEGORIES = ["all", "Groceries", "Income", "Entertainment", "Transport", "Shopping", "Food & Drink", "Utilities", "Transfer", "Tax", "Travel", "Bills", "Refund"];

export default function Transactions() {
  const [txs, setTxs] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (category && category !== "all") params.set("category", category);
    params.set("limit", "200");
    api.get(`/transactions?${params}`).then((r) => setTxs(r.data)).finally(() => setLoading(false));
  }, [search, category]);

  const grouped = useMemo(() => {
    const g = {};
    for (const tx of txs) {
      const d = new Date(tx.timestamp).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
      g[d] = g[d] || [];
      g[d].push(tx);
    }
    return g;
  }, [txs]);

  return (
    <div className="space-y-6 animate-float-in">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">Transactions</h1>
        <p className="text-slate-500 mt-1">All your money movements, searchable.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by description…"
            data-testid="tx-search"
            className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
          />
        </div>
        <div className="relative">
          <Filter className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <select
            value={category} onChange={(e) => setCategory(e.target.value)}
            data-testid="tx-category-filter"
            className="bg-white border border-slate-200 rounded-xl pl-10 pr-8 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent appearance-none"
          >
            {CATEGORIES.map((c) => <option key={c} value={c}>{c === "all" ? "All categories" : c}</option>)}
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
        {loading && <div className="p-6 text-center text-slate-400 text-sm">Loading…</div>}
        {!loading && Object.entries(grouped).map(([date, items]) => (
          <div key={date} className="p-4 sm:p-6">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">{date}</div>
            {items.map((tx) => {
              const positive = tx.amount > 0;
              return (
                <div key={tx.id} className="flex items-center gap-4 py-3" data-testid={`tx-row-${tx.id}`}>
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${positive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-700"}`}>
                    {positive ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{tx.description}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100">{tx.category}</span>
                      <span>{new Date(tx.timestamp).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                  </div>
                  <div className={`font-mono text-sm font-semibold ${positive ? "text-emerald-600" : "text-slate-900"}`}>
                    {positive ? "+" : ""}{formatEUR(tx.amount)}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
        {!loading && txs.length === 0 && <div className="p-12 text-center text-slate-400 text-sm">No transactions match.</div>}
      </div>
    </div>
  );
}
