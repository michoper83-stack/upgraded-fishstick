import React, { useEffect, useState } from "react";
import api, { formatEUR } from "../lib/api";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const COLORS = ["#FF6200", "#0A0A0A", "#3B82F6", "#10B981", "#A855F7", "#F59E0B", "#EF4444", "#06B6D4", "#EC4899"];

export default function Analytics() {
  const [spending, setSpending] = useState([]);
  const [days, setDays] = useState(30);

  useEffect(() => {
    api.get(`/analytics/spending?days=${days}`).then((r) => setSpending(r.data));
  }, [days]);

  const total = spending.reduce((s, c) => s + c.total, 0);

  return (
    <div className="space-y-6 animate-float-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">Spending insights</h1>
          <p className="text-slate-500 mt-1">Where your money goes — visualized.</p>
        </div>
        <div className="flex bg-white border border-slate-200 rounded-xl p-1 self-start" data-testid="analytics-range">
          {[7, 30, 90].map((d) => (
            <button
              key={d} onClick={() => setDays(d)}
              data-testid={`range-${d}`}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${days === d ? "bg-[#FF6200] text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6">
          <div className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Total spent</div>
          <div className="font-display text-4xl font-bold text-slate-900 mt-1" data-testid="total-spent">{formatEUR(total)}</div>
          <p className="text-xs text-slate-500 mt-1">in the last {days} days</p>

          <div className="h-64 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={spending} dataKey="total" nameKey="category" cx="50%" cy="50%" innerRadius={55} outerRadius={95} paddingAngle={2}>
                  {spending.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip
                  formatter={(v) => `A$${Number(v).toFixed(2)}`}
                  contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 13 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-6">
          <h3 className="font-display text-lg font-semibold text-slate-900 mb-4">Breakdown by category</h3>
          <div className="space-y-3" data-testid="category-breakdown">
            {spending.map((c, i) => {
              const pct = total > 0 ? (c.total / total) * 100 : 0;
              return (
                <div key={c.category}>
                  <div className="flex justify-between text-sm mb-1">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="font-semibold text-slate-900">{c.category}</span>
                      <span className="text-xs text-slate-400">· {c.count} transactions</span>
                    </div>
                    <span className="font-mono font-semibold text-slate-900">{formatEUR(c.total)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                  </div>
                </div>
              );
            })}
            {spending.length === 0 && (
              <div className="text-sm text-slate-400 py-6 text-center">No spending data yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
