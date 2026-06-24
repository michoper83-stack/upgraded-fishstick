import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import api from "../lib/api";
import { toast } from "sonner";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("demo@ing.com");
  const [password, setPassword] = useState("ING2026!demo");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (res.ok) {
      toast.success("Welcome back");
      navigate("/");
    } else {
      toast.error(res.error || "Login failed");
    }
  };

  return (
    <div className="min-h-screen flex bg-white">
      {/* Left visual */}
      <div className="hidden lg:flex w-1/2 relative bg-slate-900 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1762279389083-abf71f22d338"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900/85 via-slate-900/60 to-[#FF6200]/40" />
        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-2">
            <div className="w-11 h-11 rounded-lg bg-[#FF6200] flex items-center justify-center">
              <span className="font-display font-black text-white text-xl">ING</span>
            </div>
            <span className="font-display font-bold text-xl">Direct.</span>
          </div>
          <div>
            <h1 className="font-display text-4xl xl:text-5xl font-bold leading-tight tracking-tight mb-4 text-balance">
              Banking made <span className="text-[#FF6200]">refreshingly direct.</span>
            </h1>
            <p className="text-slate-200 text-base max-w-md leading-relaxed">
              Instant payments, sharp insights, and total control over your money — anywhere in Europe.
            </p>
            <div className="mt-8 flex items-center gap-2 text-xs text-slate-300">
              <ShieldCheck className="w-4 h-4 text-[#FF6200]" />
              Secured by 256-bit encryption · PayID · NPP
            </div>
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-10">
            <div className="w-10 h-10 rounded-lg bg-[#FF6200] flex items-center justify-center">
              <span className="font-display font-black text-white">ING</span>
            </div>
            <span className="font-display font-bold text-lg">Direct.</span>
          </div>

          <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">Welcome back</h2>
          <p className="text-slate-500 mt-2">Log in to access your accounts.</p>

          <form onSubmit={submit} className="mt-8 space-y-4" data-testid="login-form">
            <div>
              <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="login-email"
                className="mt-2 w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent transition"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Password</label>
              <div className="mt-2 relative">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  data-testid="login-password"
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 pr-12 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FF6200] focus:border-transparent transition"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              data-testid="login-submit"
              className="w-full bg-[#FF6200] text-white hover:bg-[#E65800] rounded-xl px-6 py-3.5 font-semibold transition-colors disabled:opacity-60"
            >
              {loading ? "Logging in…" : "Log in"}
            </button>

            <div className="text-sm text-slate-500 text-center pt-2">
              New to ING Direct?{" "}
              <Link to="/register" data-testid="register-link" className="text-[#FF6200] font-semibold hover:underline">
                Create an account
              </Link>
            </div>

            <div className="rounded-xl bg-orange-50 border border-orange-100 p-3 text-xs text-orange-900 mt-4">
              <span className="font-bold">Demo:</span> demo@ing.com · ING2026!demo
            </div>

            <button
              type="button"
              data-testid="biometric-login-btn"
              onClick={async () => {
                try {
                  if (!window.PublicKeyCredential) return toast.error("Biometrics not supported here");
                  const savedEmail = localStorage.getItem("ing_biometric_email") || email;
                  const challenge = new Uint8Array(32); crypto.getRandomValues(challenge);
                  const assertion = await navigator.credentials.get({ publicKey: {
                    challenge, timeout: 60000, userVerification: "required",
                  }});
                  const credId = btoa(String.fromCharCode(...new Uint8Array(assertion.rawId)));
                  const { data } = await api.post("/webauthn/assert", { email: savedEmail, credential_id: credId });
                  if (data.access_token) localStorage.setItem("ing_token", data.access_token);
                  window.location.href = "/";
                } catch (e) { toast.error(e.message || "Biometric unlock failed"); }
              }}
              className="w-full bg-slate-100 text-slate-900 hover:bg-slate-200 rounded-xl px-6 py-3 font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" /> Unlock with biometric
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
