import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be at least 6 characters.");
    setLoading(true);
    const res = await register(name, email, password);
    setLoading(false);
    if (res.ok) {
      toast.success("Account created — welcome!");
      navigate("/");
    } else {
      toast.error(res.error || "Registration failed");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-10 h-10 rounded-lg bg-[#FF6200] flex items-center justify-center">
            <span className="font-display font-black text-white">ING</span>
          </div>
          <span className="font-display font-bold text-lg">Direct.</span>
        </div>
        <h2 className="font-display text-3xl font-bold text-slate-900 tracking-tight">Open your account</h2>
        <p className="text-slate-500 mt-2">It takes less than 30 seconds.</p>

        <form onSubmit={submit} className="mt-8 space-y-4" data-testid="register-form">
          <div>
            <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Full name</label>
            <input
              type="text" required value={name} onChange={(e) => setName(e.target.value)}
              data-testid="register-name"
              className="mt-2 w-full bg-white border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
              placeholder="Anna Janssen"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Email</label>
            <input
              type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              data-testid="register-email"
              className="mt-2 w-full bg-white border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Password</label>
            <input
              type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              data-testid="register-password"
              className="mt-2 w-full bg-white border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent"
              placeholder="Min. 6 characters"
            />
          </div>

          <button
            type="submit" disabled={loading} data-testid="register-submit"
            className="w-full bg-[#FF6200] text-white hover:bg-[#E65800] rounded-xl px-6 py-3.5 font-semibold transition-colors disabled:opacity-60"
          >
            {loading ? "Creating account…" : "Create account"}
          </button>

          <div className="text-sm text-slate-500 text-center pt-2">
            Already have an account?{" "}
            <Link to="/login" className="text-[#FF6200] font-semibold hover:underline">Log in</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
