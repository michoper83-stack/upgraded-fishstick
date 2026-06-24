import React, { useEffect, useState } from "react";
import api, { formatApiError, formatEUR } from "../lib/api";
import { Snowflake, Eye, EyeOff, Wifi } from "lucide-react";
import { toast } from "sonner";

function CardItem({ card, onToggle }) {
  const [showFull, setShowFull] = useState(false);
  const usagePct = card.monthly_limit > 0 ? Math.min(100, (card.monthly_spent / card.monthly_limit) * 100) : 0;
  const isCredit = card.type === "credit";

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5" data-testid={`card-item-${card.id}`}>
      {/* Card visual */}
      <div
        className={`relative rounded-2xl p-6 overflow-hidden text-white min-h-[200px] flex flex-col justify-between shadow-lg ${card.frozen ? "opacity-60" : ""}`}
        style={{
          background: isCredit
            ? "linear-gradient(135deg, #FF6200 0%, #b13f00 100%)"
            : "linear-gradient(135deg, #0A0A0A 0%, #1f1f23 100%)",
        }}
      >
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/10 blur-2xl" />
        <div className="flex items-start justify-between relative">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-white/70 font-bold">ING Direct</div>
            <div className="font-display font-bold text-lg mt-1">{card.brand}</div>
          </div>
          <Wifi className="w-5 h-5 rotate-90 text-white/70" />
        </div>
        <div className="relative">
          <div className="font-mono text-lg tracking-[0.15em] mb-3">
            {showFull ? card.card_number : `•••• •••• •••• ${card.card_number.slice(-4)}`}
          </div>
          <div className="flex justify-between items-end text-xs">
            <div>
              <div className="text-white/60 uppercase tracking-wider">Cardholder</div>
              <div className="font-semibold">{card.holder}</div>
            </div>
            <div>
              <div className="text-white/60 uppercase tracking-wider">Expires</div>
              <div className="font-mono font-semibold">{card.expiry}</div>
            </div>
          </div>
        </div>
        {card.frozen && (
          <div className="absolute inset-0 bg-blue-500/20 backdrop-blur-sm flex items-center justify-center">
            <div className="bg-white text-blue-600 px-4 py-2 rounded-full font-bold text-sm flex items-center gap-2">
              <Snowflake className="w-4 h-4" /> Frozen
            </div>
          </div>
        )}
      </div>

      {/* Usage */}
      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span className="text-slate-500">Monthly limit</span>
          <span className="font-mono font-semibold text-slate-900">
            {formatEUR(card.monthly_spent)} <span className="text-slate-400">/ {formatEUR(card.monthly_limit)}</span>
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full bg-[#FF6200] rounded-full transition-all" style={{ width: `${usagePct}%` }} />
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => onToggle(card)}
          data-testid={`card-freeze-${card.id}`}
          className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${card.frozen ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-900 hover:bg-slate-200"}`}
        >
          <Snowflake className="w-4 h-4" />
          {card.frozen ? "Unfreeze" : "Freeze card"}
        </button>
        <button
          onClick={() => setShowFull((s) => !s)}
          data-testid={`card-reveal-${card.id}`}
          className="flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-900 flex items-center justify-center gap-2"
        >
          {showFull ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {showFull ? "Hide number" : "Reveal number"}
        </button>
      </div>
    </div>
  );
}

export default function Cards() {
  const [cards, setCards] = useState([]);

  const load = () => api.get("/cards").then((r) => setCards(r.data));

  useEffect(() => { load(); }, []);

  const toggleFreeze = async (card) => {
    try {
      await api.patch(`/cards/${card.id}/freeze`, { frozen: !card.frozen });
      toast.success(card.frozen ? "Card unfrozen" : "Card frozen");
      load();
    } catch (e) {
      toast.error(formatApiError(e));
    }
  };

  return (
    <div className="space-y-6 animate-float-in">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">Your cards</h1>
        <p className="text-slate-500 mt-1">Tap to freeze instantly. Reveal details when you need them.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5" data-testid="cards-grid">
        {cards.map((c) => <CardItem key={c.id} card={c} onToggle={toggleFreeze} />)}
      </div>
    </div>
  );
}
