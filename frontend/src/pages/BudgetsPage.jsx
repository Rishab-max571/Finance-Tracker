import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, PiggyBank, Plus, Trash2 } from "lucide-react";
import { financeApi } from "../api/client";
import AppShell from "../components/AppShell";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, formatMonthLabel, getCurrentMonth } from "../utils/format";

export default function BudgetsPage() {
  const { user } = useAuth();
  const currency = user?.currency || "INR";

  const [month, setMonth] = useState(getCurrentMonth());
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState("Food & Dining");
  const [limitAmount, setLimitAmount] = useState("");
  const [error, setError] = useState("");

  const loadBudgets = useCallback(async () => {
    setLoading(true);
    try {
      const [budRes, catRes] = await Promise.all([
        financeApi.getBudgets(month),
        financeApi.getCategories(),
      ]);
      setBudgets(budRes.budgets || []);
      const expenseCats = (catRes.categories || []).filter((c) => c.type === "expense");
      setCategories(expenseCats);
      if (expenseCats.length && !expenseCats.some((c) => c.name === category)) {
        setCategory(expenseCats[0].name);
      }
    } finally {
      setLoading(false);
    }
  }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    setError("");
    if (!limitAmount || Number(limitAmount) <= 0) {
      setError("Enter a positive budget limit.");
      return;
    }
    try {
      await financeApi.upsertBudget({
        category,
        month,
        limit_amount: Number(limitAmount),
      });
      setLimitAmount("");
      await loadBudgets();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    await financeApi.deleteBudget(id);
    await loadBudgets();
  };

  const totalLimit = budgets.reduce((s, b) => s + b.limit_amount, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent_amount, 0);
  const overallPct = totalLimit > 0 ? Math.min(100, Math.round((totalSpent / totalLimit) * 100)) : 0;

  return (
    <AppShell
      title="Monthly Budgets"
      subtitle={`Track spending limits for ${formatMonthLabel(month)}`}
      actions={
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-emerald-500"
        />
      }
    >
      <div className="space-y-6">
        {/* Overall Monthly Budget Card */}
        <div className="rounded-2xl border border-slate-200 bg-slate-950 p-6 text-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Total Budgeted Spending ({formatMonthLabel(month)})
              </p>
              <p className="mt-1 font-display text-2xl font-bold sm:text-3xl">
                {formatCurrency(totalSpent, currency)}{" "}
                <span className="text-base font-normal text-slate-400">
                  / {formatCurrency(totalLimit, currency)}
                </span>
              </p>
            </div>
            <span className="rounded-full bg-emerald-500/15 px-3.5 py-1.5 text-sm font-semibold text-emerald-400">
              {overallPct}% Utilized
            </span>
          </div>
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${
                totalSpent > totalLimit ? "bg-rose-500" : "bg-emerald-500"
              }`}
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>

        {/* Set / Update Budget Form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
            <Plus className="h-4 w-4 text-emerald-600" />
            Set or Update Category Budget
          </h2>
          {error && (
            <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}
          <form onSubmit={handleSaveBudget} className="grid gap-3 sm:grid-cols-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={limitAmount}
              onChange={(e) => setLimitAmount(e.target.value)}
              placeholder="Monthly limit amount"
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />

            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              Save Budget Limit
            </button>
          </form>
        </div>

        {/* Budget Cards */}
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-400">Loading budgets...</p>
        ) : budgets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <PiggyBank className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              No category budgets configured for {formatMonthLabel(month)}.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {budgets.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">{b.category}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Limit: {formatCurrency(b.limit_amount, currency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(b.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">
                      Spent: {formatCurrency(b.spent_amount, currency)}
                    </span>
                    <span
                      className={
                        b.status === "exceeded"
                          ? "text-rose-600"
                          : b.status === "warning"
                          ? "text-amber-600"
                          : "text-emerald-600"
                      }
                    >
                      {b.percent_used}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        b.status === "exceeded"
                          ? "bg-rose-500"
                          : b.status === "warning"
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      }`}
                      style={{ width: `${Math.min(100, b.percent_used)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-1.5 text-xs font-medium">
                  {b.status === "exceeded" ? (
                    <span className="flex items-center gap-1 text-rose-600">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Over by {formatCurrency(Math.abs(b.remaining_amount), currency)}
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {formatCurrency(b.remaining_amount, currency)} remaining
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
