import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { authApi } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function AuthPage({ mode = "login" }) {
  const navigate = useNavigate();
  const { login, register } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [showPassword, setShowPassword] = useState(false);

  // Forgot/Reset password state
  const [resetToken, setResetToken] = useState("");
  const [demoTokenHint, setDemoTokenHint] = useState("");
  const [resetRequested, setResetRequested] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      if (mode === "login") {
        await login({ email, password });
        navigate("/dashboard");
      } else if (mode === "register") {
        await register({ name, email, password, currency });
        navigate("/dashboard");
      } else if (mode === "forgot") {
        if (!resetRequested) {
          const res = await authApi.forgotPassword(email);
          setResetRequested(true);
          setSuccessMsg(res.message);
          if (res.demo_reset_token) {
            setDemoTokenHint(res.demo_reset_token);
            setResetToken(res.demo_reset_token);
          }
        } else {
          const res = await authApi.resetPassword({ token: resetToken, new_password: newPassword });
          setSuccessMsg(res.message);
          setTimeout(() => navigate("/login"), 1200);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoUser = async () => {
    setError("");
    setSubmitting(true);
    try {
      await login({ email: "demo@fintrack.edu", password: "Demo@1234" });
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const titles = {
    login: {
      heading: "Welcome back",
      sub: "Sign in to view your budgets, cashflow analytics, and recent transactions.",
    },
    register: {
      heading: "Create your VaultFlow account",
      sub: "Start tracking expenses, setting monthly budgets, and hitting savings goals.",
    },
    forgot: {
      heading: resetRequested ? "Set a new password" : "Reset your password",
      sub: resetRequested
        ? "Enter the verification token and your new password below."
        : "Enter your account email to generate a password reset token.",
    },
  };

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="hidden flex-col justify-between bg-slate-950 p-10 text-white lg:col-span-5 lg:flex">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight">VaultFlow</span>
          </Link>
        </div>

        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            End-to-End Private Accounts
          </div>
          <h2 className="font-display text-3xl font-bold leading-snug">
            Every rupee & dollar accounted for, effortlessly.
          </h2>
          <p className="text-sm leading-relaxed text-slate-400">
            Your transactions, monthly budgets, and savings goals stay securely isolated in your
            personal account with instant Chart.js analytics and downloadable CSV statements.
          </p>
        </div>

        <p className="text-xs text-slate-500">
          Demo credentials: <span className="text-slate-300">demo@fintrack.edu</span> /{" "}
          <span className="text-slate-300">Demo@1234</span>
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col justify-center px-4 py-12 sm:px-10 lg:col-span-7">
        <div className="mx-auto w-full max-w-md">
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>

          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            {titles[mode].heading}
          </h1>
          <p className="mt-2 text-sm text-slate-500">{titles[mode].sub}</p>

          {error && (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <p className="font-medium">{successMsg}</p>
              {demoTokenHint && (
                <p className="mt-1.5 text-xs">
                  Local Demo Reset Token:{" "}
                  <code className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono font-bold">
                    {demoTokenHint}
                  </code>
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rishabh Chamoli"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            )}

            {!(mode === "forgot" && resetRequested) && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            )}

            {(mode === "login" || mode === "register") && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Password
                  </label>
                  {mode === "login" && (
                    <Link
                      to="/forgot-password"
                      className="text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                    >
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 pr-10 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Preferred Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="INR">INR (₹) — Indian Rupee</option>
                  <option value="USD">USD ($) — US Dollar</option>
                  <option value="EUR">EUR (€) — Euro</option>
                  <option value="GBP">GBP (£) — British Pound</option>
                </select>
              </div>
            )}

            {mode === "forgot" && resetRequested && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Reset Token
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      placeholder="Paste reset token"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : mode === "register"
                ? "Create Account"
                : resetRequested
                ? "Update Password"
                : "Generate Reset Token"}
            </button>
          </form>

          {mode === "login" && (
            <button
              type="button"
              onClick={handleDemoUser}
              disabled={submitting}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <Sparkles className="h-4 w-4 text-emerald-600" />
              Sign In with Demo Account
            </button>
          )}

          <div className="mt-6 text-center text-sm text-slate-500">
            {mode === "login" && (
              <>
                Don&apos;t have an account?{" "}
                <Link to="/register" className="font-semibold text-emerald-600 hover:underline">
                  Sign up free
                </Link>
              </>
            )}
            {mode === "register" && (
              <>
                Already have an account?{" "}
                <Link to="/login" className="font-semibold text-emerald-600 hover:underline">
                  Sign in
                </Link>
              </>
            )}
            {mode === "forgot" && (
              <>
                Remembered your password?{" "}
                <Link to="/login" className="font-semibold text-emerald-600 hover:underline">
                  Back to Sign In
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
