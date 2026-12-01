import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Download,
  Lock,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const FEATURES = [
  {
    icon: TrendingUp,
    title: "Real-Time Cashflow Dashboard",
    description:
      "Track total balance, monthly income, expenses, and net savings rate with instant interactive Chart.js visuals.",
  },
  {
    icon: PiggyBank,
    title: "Smart Monthly Budgets",
    description:
      "Set category spending caps, monitor live utilization bars, and spot overspending warnings before month-end.",
  },
  {
    icon: BarChart3,
    title: "Category & Trend Analytics",
    description:
      "Understand where your money goes with 6-month income vs. expense comparisons and category breakdowns.",
  },
  {
    icon: Download,
    title: "One-Click CSV Reports",
    description:
      "Filter financial records by month, type, or category and export clean CSV statements anytime.",
  },
  {
    icon: ShieldCheck,
    title: "Secure User Accounts",
    description:
      "Protected with salted password hashing, HTTP-only Flask sessions, isolated user data, and password reset.",
  },
  {
    icon: Sparkles,
    title: "Savings Goals Tracker",
    description:
      "Plan for emergencies, gadgets, or trips with target amounts, progress tracking, and quick top-ups.",
  },
];

export default function LandingPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const handleDemoLogin = async () => {
    try {
      await login({ email: "demo@fintrack.edu", password: "Demo@1234" });
      navigate("/dashboard");
    } catch {
      navigate("/login");
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-white">VaultFlow</span>
          </Link>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-slate-900 hover:text-white"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden px-4 pb-20 pt-16 sm:px-8 sm:pt-24">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
              <Lock className="h-3.5 w-3.5" />
              Full-Stack React + Flask + SQLite Finance Platform
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
              Master your money with{" "}
              <span className="bg-gradient-to-r from-emerald-400 to-cyan-300 bg-clip-text text-transparent">
                clarity & control.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              VaultFlow brings expense tracking, monthly budget guardrails, savings goals, interactive
              Chart.js analytics, and CSV reporting together in one fast, secure web workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to={user ? "/dashboard" : "/register"}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                {user ? "Go to Dashboard" : "Get Started Free"}
                <ArrowRight className="h-4 w-4" />
              </Link>

              {!user && (
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-emerald-500/50 hover:bg-slate-800"
                >
                  Try Live Demo Account
                </button>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                User-isolated SQLite database
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Instant CSV exports
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                No external setup required
              </span>
            </div>
          </div>

          {/* Interactive Dashboard Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl shadow-black/50">
              <div className="mb-6 flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Net Worth Snapshot
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold text-white">₹3,24,850.00</p>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400">
                  +54.8% Savings Rate
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
                  <p className="text-xs text-slate-400">Monthly Income</p>
                  <p className="mt-1 text-xl font-bold text-emerald-400">₹1,07,500</p>
                  <p className="mt-1 text-[11px] text-slate-500">Salary + Freelance</p>
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
                  <p className="text-xs text-slate-400">Monthly Expenses</p>
                  <p className="mt-1 text-xl font-bold text-rose-400">₹48,500</p>
                  <p className="mt-1 text-[11px] text-slate-500">Within 6 category budgets</p>
                </div>
              </div>

              {/* Mini bar visualization */}
              <div className="mt-5 rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">6-Month Cashflow Trend</span>
                  <span className="text-slate-500">Income vs Expenses</span>
                </div>
                <div className="flex h-28 items-end justify-between gap-3 pt-2">
                  {[
                    { m: "Jul", inc: 74, exp: 42 },
                    { m: "Aug", inc: 82, exp: 48 },
                    { m: "Sep", inc: 79, exp: 45 },
                    { m: "Oct", inc: 90, exp: 52 },
                    { m: "Nov", inc: 86, exp: 44 },
                    { m: "Dec", inc: 96, exp: 46 },
                  ].map((bar) => (
                    <div key={bar.m} className="flex flex-1 flex-col items-center gap-1.5">
                      <div className="flex h-20 w-full items-end justify-center gap-1">
                        <div
                          className="w-2.5 rounded-t bg-emerald-500"
                          style={{ height: `${bar.inc}%` }}
                        />
                        <div
                          className="w-2.5 rounded-t bg-rose-400/80"
                          style={{ height: `${bar.exp}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-slate-500">{bar.m}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="border-t border-slate-800/80 bg-slate-900/40 px-4 py-20 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              Everything you need
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
              Built like a production fintech suite
            </h2>
            <p className="mt-3 text-slate-400">
              Designed for personal clarity and structured around a clean REST API, relational SQLite
              storage, and responsive React views.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 transition hover:border-emerald-500/40"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 px-4 py-8 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-xs text-slate-500 sm:flex-row">
          <p>VaultFlow Personal Finance Tracker — React, Tailwind CSS, Chart.js, Flask & SQLite</p>
          <div className="flex gap-5">
            <Link to="/login" className="hover:text-slate-300">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-slate-300">
              Create Account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
