import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Edit2,
  PiggyBank,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { financeApi } from "../api/client";
import AppShell from "../components/AppShell";
import TransactionModal from "../components/TransactionModal";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, formatDateShort, formatMonthLabel, getCurrentMonth } from "../utils/format";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export default function DashboardPage() {
  const { user } = useAuth();
  const currency = user?.currency || "INR";

  const [month, setMonth] = useState(getCurrentMonth());
  const [summary, setSummary] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [goals, setGoals] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);

  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalCurrent, setGoalCurrent] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, budRes, goalRes, catRes] = await Promise.all([
        financeApi.getSummary(month),
        financeApi.getBudgets(month),
        financeApi.getGoals(),
        financeApi.getCategories(),
      ]);
      setSummary(sumRes);
      setBudgets(budRes.budgets || []);
      setGoals(goalRes.goals || []);
      setCategories(catRes.categories || []);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSaveTx = async (payload) => {
    if (editingTx) {
      await financeApi.updateTransaction(editingTx.id, payload);
    } else {
      await financeApi.createTransaction(payload);
    }
    setEditingTx(null);
    await loadDashboard();
  };

  const handleDeleteTx = async (id) => {
    await financeApi.deleteTransaction(id);
    await loadDashboard();
  };

  const handleSeedDemo = async () => {
    await financeApi.seedDemo();
    await loadDashboard();
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    if (!goalName.trim() || !goalTarget) return;
    await financeApi.createGoal({
      name: goalName.trim(),
      target_amount: Number(goalTarget),
      current_amount: Number(goalCurrent || 0),
    });
    setGoalName("");
    setGoalTarget("");
    setGoalCurrent("");
    setGoalFormOpen(false);
    await loadDashboard();
  };

  const handleBoostGoal = async (goal, delta) => {
    const next = Math.min(goal.target_amount, Math.max(0, goal.current_amount + delta));
    await financeApi.updateGoal(goal.id, { current_amount: next });
    await loadDashboard();
  };

  const handleDeleteGoal = async (id) => {
    await financeApi.deleteGoal(id);
    await loadDashboard();
  };

  const trendData = {
    labels: (summary?.monthly_trend || []).map((m) => formatMonthLabel(m.month)),
    datasets: [
      {
        label: "Income",
        data: (summary?.monthly_trend || []).map((m) => m.income),
        backgroundColor: "#10b981",
        borderRadius: 6,
      },
      {
        label: "Expenses",
        data: (summary?.monthly_trend || []).map((m) => m.expense),
        backgroundColor: "#f43f5e",
        borderRadius: 6,
      },
    ],
  };

  const doughnutData = {
    labels: (summary?.expense_by_category || []).map((c) => c.category),
    datasets: [
      {
        data: (summary?.expense_by_category || []).map((c) => c.total),
        backgroundColor: (summary?.expense_by_category || []).map((c) => c.color),
        borderWidth: 2,
        borderColor: "#ffffff",
      },
    ],
  };

  const pctDiff = (curr, prev) => {
    if (!prev) return null;
    const diff = ((curr - prev) / prev) * 100;
    return `${diff >= 0 ? "+" : ""}${diff.toFixed(1)}% vs last month`;
  };

  return (
    <AppShell
      title="Financial Overview"
      subtitle={`Summary for ${formatMonthLabel(month)}`}
      actions={
        <>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-emerald-500"
          />
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </>
      }
    >
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Empty Account Welcome Banner */}
          {summary && summary.all_time_income === 0 && summary.all_time_expense === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <div>
                <h2 className="font-bold text-emerald-950">Welcome to VaultFlow!</h2>
                <p className="mt-1 text-sm text-emerald-800">
                  Your ledger is empty right now. Add your first transaction or load 6 months of
                  realistic sample data to explore charts and budgets immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeedDemo}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
              >
                <Sparkles className="h-4 w-4" />
                Load Sample Data
              </button>
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-950 p-5 text-white shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Total Balance
                </span>
                <div className="rounded-lg bg-emerald-500/20 p-2 text-emerald-400">
                  <Wallet className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-display text-2xl font-bold sm:text-3xl">
                {formatCurrency(summary?.total_balance, currency)}
              </p>
              <p className="mt-1.5 text-xs text-slate-400">All-time net cash position</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Monthly Income
                </span>
                <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                  <ArrowUpRight className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                {formatCurrency(summary?.monthly_income, currency)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-emerald-600">
                {pctDiff(summary?.monthly_income, summary?.prev_month_income) || "Selected month"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Monthly Expenses
                </span>
                <div className="rounded-lg bg-rose-50 p-2 text-rose-600">
                  <ArrowDownRight className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                {formatCurrency(summary?.monthly_expense, currency)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-slate-500">
                {pctDiff(summary?.monthly_expense, summary?.prev_month_expense) || "Selected month"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Monthly Savings
                </span>
                <div className="rounded-lg bg-cyan-50 p-2 text-cyan-600">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                {formatCurrency(summary?.monthly_savings, currency)}
              </p>
              <p className="mt-1.5 text-xs font-semibold text-cyan-700">
                Savings Rate: {summary?.savings_rate ?? 0}%
              </p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Income vs Expenses (6 Months)</h2>
                  <p className="text-xs text-slate-500">Monthly cashflow comparison</p>
                </div>
              </div>
              <div className="h-72">
                <Bar
                  data={trendData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: "bottom" } },
                    scales: { y: { beginAtZero: true } },
                  }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">Spending by Category</h2>
                <p className="text-xs text-slate-500">{formatMonthLabel(month)} breakdown</p>
              </div>
              {summary?.expense_by_category?.length ? (
                <div className="h-72">
                  <Doughnut
                    data={doughnutData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      cutout: "62%",
                      plugins: { legend: { position: "bottom" } },
                    }}
                  />
                </div>
              ) : (
                <div className="flex h-72 items-center justify-center text-sm text-slate-400">
                  No expense transactions recorded for {formatMonthLabel(month)}.
                </div>
              )}
            </div>
          </div>

          {/* Budgets & Savings Goals */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Budgets Snapshot */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PiggyBank className="h-5 w-5 text-emerald-600" />
                  <h2 className="text-base font-bold text-slate-900">Budget Guardrails</h2>
                </div>
                <Link to="/budgets" className="text-xs font-semibold text-emerald-600 hover:underline">
                  Manage Budgets
                </Link>
              </div>
              {budgets.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">
                  No budgets set for this month.{" "}
                  <Link to="/budgets" className="font-semibold text-emerald-600 underline">
                    Create one
                  </Link>
                </p>
              ) : (
                <div className="space-y-4">
                  {budgets.slice(0, 4).map((b) => (
                    <div key={b.id}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                          {b.category}
                          {b.status === "exceeded" && (
                            <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                          )}
                        </span>
                        <span className="text-xs text-slate-500">
                          {formatCurrency(b.spent_amount, currency)} /{" "}
                          {formatCurrency(b.limit_amount, currency)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${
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
                  ))}
                </div>
              )}
            </div>

            {/* Savings Goals */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="h-5 w-5 text-cyan-600" />
                  <h2 className="text-base font-bold text-slate-900">Savings Goals</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setGoalFormOpen((v) => !v)}
                  className="text-xs font-semibold text-emerald-600 hover:underline"
                >
                  {goalFormOpen ? "Cancel" : "+ New Goal"}
                </button>
              </div>

              {goalFormOpen && (
                <form
                  onSubmit={handleCreateGoal}
                  className="mb-4 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3"
                >
                  <input
                    type="text"
                    required
                    placeholder="Goal name"
                    value={goalName}
                    onChange={(e) => setGoalName(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none"
                  />
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="Target"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      placeholder="Saved"
                      value={goalCurrent}
                      onChange={(e) => setGoalCurrent(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}

              {goals.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">
                  No savings goals yet. Add a target to track your progress!
                </p>
              ) : (
                <div className="space-y-4">
                  {goals.map((g) => {
                    const pct = Math.min(100, Math.round((g.current_amount / g.target_amount) * 100));
                    return (
                      <div key={g.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{g.name}</p>
                            <p className="text-xs text-slate-500">
                              {formatCurrency(g.current_amount, currency)} of{" "}
                              {formatCurrency(g.target_amount, currency)} ({pct}%)
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleBoostGoal(g, 1000)}
                              className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-slate-200 hover:bg-emerald-50"
                            >
                              +1k
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteGoal(g.id)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-cyan-600 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Recent Transactions</h2>
              <Link to="/transactions" className="text-xs font-semibold text-emerald-600 hover:underline">
                View All Transactions
              </Link>
            </div>
            {summary?.recent_transactions?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                      <th className="pb-3 font-semibold">Title</th>
                      <th className="pb-3 font-semibold">Category</th>
                      <th className="pb-3 font-semibold">Date</th>
                      <th className="pb-3 text-right font-semibold">Amount</th>
                      <th className="pb-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.recent_transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/70">
                        <td className="py-3 font-medium text-slate-900">{tx.title}</td>
                        <td className="py-3">
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            {tx.category}
                          </span>
                        </td>
                        <td className="py-3 text-slate-500">{formatDateShort(tx.date)}</td>
                        <td
                          className={`py-3 text-right font-semibold ${
                            tx.type === "income" ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {tx.type === "income" ? "+" : "-"}
                          {formatCurrency(tx.amount, currency)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTx(tx);
                                setTxModalOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTx(tx.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-slate-400">No transactions yet.</p>
            )}
          </div>
        </div>
      )}

      <TransactionModal
        isOpen={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTx}
        categories={categories}
        initialData={editingTx}
      />
    </AppShell>
  );
}
