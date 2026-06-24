import React, { useEffect, useState, useRef } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ArrowLeftRight, Send, CreditCard,
  PieChart, User, LogOut, Bell, Search, Clock, CheckCircle2, ArrowDownLeft,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";

const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true, tid: "nav-overview" },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight, tid: "nav-transactions" },
  { to: "/send", label: "Send Money", icon: Send, tid: "nav-send" },
  { to: "/cards", label: "Cards", icon: CreditCard, tid: "nav-cards" },
  { to: "/analytics", label: "Analytics", icon: PieChart, tid: "nav-analytics" },
  { to: "/profile", label: "Profile", icon: User, tid: "nav-profile" },
];

function IngLogo({ className = "" }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="w-9 h-9 rounded-lg bg-[#FF6200] flex items-center justify-center shadow-sm">
        <span className="font-display font-black text-white text-lg leading-none">ING</span>
      </div>
      <div className="font-display font-bold text-slate-900 text-base leading-tight">
        Direct<span className="text-[#FF6200]">.</span>
      </div>
    </div>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifs, setNotifs] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const dropRef = useRef(null);

  const loadNotifs = () => api.get("/notifications").then((r) => {
    setNotifs((prev) => {
      const prevIds = new Set(prev.map((n) => n.id));
      const fresh = r.data.filter((n) => !prevIds.has(n.id));
      const newReleases = fresh.filter((n) => n.type === "hold_released" || n.type === "incoming_received");
      if (prev.length > 0 && newReleases.length > 0) triggerCoins(newReleases.length);
      // Fire browser/OS notifications for any new items
      if (prev.length > 0 && fresh.length > 0 && typeof Notification !== "undefined" && Notification.permission === "granted") {
        fresh.forEach((n) => {
          try { new Notification(n.title, { body: n.body, icon: "/favicon.ico", tag: n.id }); } catch (_) {}
        });
      }
      return r.data;
    });
  }).catch(() => {});

  const triggerCoins = (count) => {
    const root = document.body;
    for (let i = 0; i < Math.min(count * 4, 12); i++) {
      const coin = document.createElement("div");
      coin.className = "coin-fly";
      coin.style.setProperty("--from-x", `${(Math.random() * 200 - 100).toFixed(0)}vw`);
      coin.style.setProperty("--from-y", `${(Math.random() * 80 - 40 - 30).toFixed(0)}vh`);
      coin.style.animationDelay = `${i * 90}ms`;
      coin.textContent = "$";
      root.appendChild(coin);
      setTimeout(() => coin.remove(), 2200 + i * 90);
    }
  };

  useEffect(() => {
    loadNotifs();
    // Request OS notification permission once on app shell mount
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      try { Notification.requestPermission().catch(() => {}); } catch (_) {}
    }
    const t = setInterval(loadNotifs, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onClick = (e) => { if (dropRef.current && !dropRef.current.contains(e.target)) setShowNotifs(false); };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const unread = notifs.filter((n) => !n.read).length;

  const markAllRead = async () => {
    await api.post("/notifications/read-all");
    loadNotifs();
  };

  const iconFor = (t) => {
    if (t === "incoming_hold") return <Clock className="w-4 h-4 text-amber-600" />;
    if (t === "hold_released") return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
    if (t === "incoming_received") return <ArrowDownLeft className="w-4 h-4 text-emerald-600" />;
    return <Bell className="w-4 h-4 text-slate-500" />;
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-white border-r border-slate-200 flex-col">
        <div className="px-6 py-6">
          <IngLogo />
        </div>
        <nav className="px-3 flex-1 space-y-1" data-testid="sidebar-nav">
          {NAV.map(({ to, label, icon: Icon, end, tid }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              data-testid={tid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? "bg-[#FFF0E5] text-[#E65800]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`
              }
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-100">
          <button
            data-testid="logout-btn"
            onClick={async () => { await logout(); navigate("/login"); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            <LogOut className="w-[18px] h-[18px]" />
            Log out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between sticky top-0 z-10">
          <div className="lg:hidden">
            <IngLogo />
          </div>
          <div className="hidden lg:flex items-center gap-2 text-slate-400 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 w-80">
            <Search className="w-4 h-4" />
            <span className="text-sm">Search transactions, cards, contacts…</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative" ref={dropRef}>
              <button
                onClick={() => { setShowNotifs((s) => !s); if (unread) markAllRead(); }}
                data-testid="notifications-btn"
                className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center hover:bg-slate-100 transition-colors relative"
              >
                <Bell className="w-4 h-4 text-slate-600" />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF6200] text-white text-[10px] font-bold flex items-center justify-center" data-testid="unread-badge">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl p-3 z-50" data-testid="notifications-dropdown">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 px-2 pb-2 flex justify-between items-center">
                    <span>Notifications</span>
                    <span className="text-slate-400 font-medium normal-case tracking-normal">{notifs.length}</span>
                  </div>
                  <div className="max-h-96 overflow-y-auto">
                    {notifs.length === 0 && <div className="text-sm text-slate-400 text-center py-6">All caught up</div>}
                    {notifs.map((n) => (
                      <div key={n.id} className="flex gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition" data-testid={`notif-${n.id}`}>
                        <div className="w-8 h-8 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                          {iconFor(n.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                          <div className="text-xs text-slate-500 leading-relaxed">{n.body}</div>
                          <div className="text-[10px] text-slate-400 mt-1">{new Date(n.created_at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 pl-2">
              <div className="hidden sm:block text-right">
                <div className="text-sm font-semibold text-slate-900 leading-tight" data-testid="header-user-name">{user?.name}</div>
                <div className="text-xs text-slate-500">{user?.email}</div>
              </div>
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#FF6200] to-[#E65800] flex items-center justify-center text-white font-bold">
                {(user?.name || "U").slice(0, 1).toUpperCase()}
              </div>
            </div>
          </div>
        </header>

        {/* Mobile bottom nav */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-20 grid grid-cols-6 px-1 py-1">
          {NAV.map(({ to, label, icon: Icon, end, tid }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              data-testid={`m-${tid}`}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-2 text-[10px] font-medium gap-0.5 ${
                  isActive ? "text-[#FF6200]" : "text-slate-500"
                }`
              }
            >
              <Icon className="w-[18px] h-[18px]" />
              <span>{label.split(" ")[0]}</span>
            </NavLink>
          ))}
        </nav>

        {/* Page content */}
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 pb-24 lg:pb-8 max-w-7xl w-full mx-auto" data-testid="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
