import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import api, { formatApiError } from "../lib/api";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { Mail, Shield, LogOut } from "lucide-react";

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name || "");
  const [loading, setLoading] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.patch("/profile", { name });
      setUser({ ...user, ...data });
      toast.success("Profile updated");
    } catch (e) {
      toast.error(formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6 animate-float-in">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">Profile & settings</h1>
        <p className="text-slate-500 mt-1">Manage your account details.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#FF6200] to-[#E65800] flex items-center justify-center text-white font-display font-bold text-2xl">
            {(user?.name || "U").slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="font-display text-xl font-bold text-slate-900" data-testid="profile-name">{user?.name}</div>
            <div className="text-sm text-slate-500 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> {user?.email}</div>
          </div>
        </div>

        <form onSubmit={save} className="space-y-4" data-testid="profile-form">
          <div>
            <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Full name</label>
            <input
              value={name} onChange={(e) => setName(e.target.value)} required
              data-testid="profile-name-input"
              className="mt-2 w-full bg-white border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
            />
          </div>
          <button
            type="submit" disabled={loading} data-testid="profile-save"
            className="bg-[#FF6200] text-white hover:bg-[#E65800] rounded-xl px-6 py-3 font-semibold transition-colors disabled:opacity-60"
          >
            {loading ? "Saving…" : "Save changes"}
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <h3 className="font-display text-lg font-semibold text-slate-900 mb-4">Security</h3>
        <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">Two-factor (PIN)</div>
              <div className="text-xs text-slate-500">Required for every payment</div>
            </div>
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">Active</span>
        </div>
      </div>

      <button
        onClick={async () => { await logout(); navigate("/login"); }}
        data-testid="profile-logout"
        className="w-full sm:w-auto bg-white border border-red-200 text-red-600 hover:bg-red-50 rounded-xl px-6 py-3 font-semibold transition-colors flex items-center justify-center gap-2"
      >
        <LogOut className="w-4 h-4" /> Log out
      </button>
    </div>
  );
}
