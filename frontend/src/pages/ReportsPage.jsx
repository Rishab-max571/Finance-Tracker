import { useCallback, useEffect, useState } from "react";
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { Download, FileSpreadsheet } from "lucide-react";
import { financeApi } from "../api/client";
import AppShell from "../components/AppShell";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, formatMonthLabel, getCurrentMonth } from "../utils/format";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

export default function ReportsPage() {
  const { user } = useAuth();
  const currency = user?.currency || "INR";

  const [month, setMonth] = useState(getCurrentMonth());
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeApi.getSummary(month);
      setSummary(res);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const totalMonthlyExpense = summary?.monthly_expense || 0;

  const lineData = {
    labels: (summary?.monthly_trend || []).map((m) => formatMonthLabel(m.month)),
    datasets: [
      {
        label: "Income",
        data: (summary?.monthly_trend || []).map((m) => m.income),
        borderColor: "#10b981",
        backgroundColor: "rgba(16, 185, 129, 0.12)",
        fill: true,
        tension: 0.35,
      },
      {
        label: "Expenses",
        data: (summary?.monthly_trend || []).map((m) => m.expense),
        borderColor: "#f43f5e",
        backgroundColor: "rgba(244, 63, 94, 0.1)",
        fill: true,
        tension: 0.35,
      },
      {
        label: "Net Savings",
        data: (summary?.monthly_trend || []).map((m) => m.savings),
        borderColor: "#06b6d4",
        borderDash: [5, 5],
        tension: 0.35,
      },
    ],
  };

  return (
    <AppShell
      title="Financial Reports"
      subtitle={`Detailed analytics & CSV export for ${formatMonthLabel(month)}`}
      actions={
        <>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-emerald-500"
          />
          <a
            href={financeApi.getExportUrl({ month })}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Download {formatMonthLabel(month)} CSV
          </a>
          <a
            href={financeApi.getExportUrl()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4" />
            All-Time CSV
          </a>
        </>
      }
    >
      {loading ? (
        <p className="py-12 text-center text-sm text-slate-400">Generating financial report...</p>
      ) : (
        <div className="space-y-6">
          {/* Monthly Report Highlights */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">
                {formatMonthLabel(month)} Income
              </p>
              <p className="mt-2 font-display text-2xl font-bold text-emerald-600">
                {formatCurrency(summary?.monthly_income, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">
                {formatMonthLabel(month)} Expenses
              </p>
              <p className="mt-2 font-display text-2xl font-bold text-rose-600">
                {formatCurrency(summary?.monthly_expense, currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">Net Savings Rate</p>
              <p className="mt-2 font-display text-2xl font-bold text-slate-900">
                {summary?.savings_rate ?? 0}%{" "}
                <span className="text-sm font-medium text-slate-500">
                  ({formatCurrency(summary?.monthly_savings, currency)})
                </span>
              </p>
            </div>
          </div>

          {/* 6-month Trend Line Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              6-Month Cashflow & Savings Trajectory
            </h2>
            <div className="h-80">
              <Line
                data={lineData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: "bottom" } },
                  scales: { y: { beginAtZero: true } },
                }}
              />
            </div>
          </div>

          {/* Category Breakdown Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              Category Expense Breakdown ({formatMonthLabel(month)})
            </h2>
            {summary?.expense_by_category?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                      <th className="pb-3 font-semibold">Category</th>
                      <th className="pb-3 text-right font-semibold">Transactions</th>
                      <th className="pb-3 text-right font-semibold">Share of Spend</th>
                      <th className="pb-3 text-right font-semibold">Total Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.expense_by_category.map((item) => {
                      const share =
                        totalMonthlyExpense > 0
                          ? ((item.total / totalMonthlyExpense) * 100).toFixed(1)
                          : "0.0";
                      return (
                        <tr key={item.category}>
                          <td className="py-3.5 font-semibold text-slate-800">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="h-3 w-3 rounded-full"
                                style={{ backgroundColor: item.color }}
                              />
                              {item.category}
                            </span>
                          </td>
                          <td className="py-3.5 text-right text-slate-500">{item.count}</td>
                          <td className="py-3.5 text-right text-slate-600">{share}%</td>
                          <td className="py-3.5 text-right font-bold text-slate-900">
                            {formatCurrency(item.total, currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-slate-400">
                No expenses recorded for {formatMonthLabel(month)}.
              </p>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
