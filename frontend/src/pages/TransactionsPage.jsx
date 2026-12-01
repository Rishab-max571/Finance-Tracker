import { useCallback, useEffect, useState } from "react";
import { Download, Edit2, Plus, Search, Tag, Trash2 } from "lucide-react";
import { financeApi } from "../api/client";
import AppShell from "../components/AppShell";
import TransactionModal from "../components/TransactionModal";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, formatDateShort } from "../utils/format";

export default function TransactionsPage() {
  const { user } = useAuth();
  const currency = user?.currency || "INR";

  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);

  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState("expense");
  const [newCatColor, setNewCatColor] = useState("#10b981");
  const [catError, setCatError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [txRes, catRes] = await Promise.all([
        financeApi.getTransactions({
          search,
          type: typeFilter,
          category: categoryFilter,
          month: monthFilter,
        }),
        financeApi.getCategories(),
      ]);
      setTransactions(txRes.transactions || []);
      setCategories(catRes.categories || []);
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, categoryFilter, monthFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (payload) => {
    if (editingTx) {
      await financeApi.updateTransaction(editingTx.id, payload);
    } else {
      await financeApi.createTransaction(payload);
    }
    setEditingTx(null);
    await loadData();
  };

  const handleDelete = async (id) => {
    await financeApi.deleteTransaction(id);
    await loadData();
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    setCatError("");
    try {
      await financeApi.createCategory({
        name: newCatName.trim(),
        type: newCatType,
        color: newCatColor,
      });
      setNewCatName("");
      await loadData();
    } catch (err) {
      setCatError(err.message);
    }
  };

  const handleDeleteCategory = async (id) => {
    await financeApi.deleteCategory(id);
    await loadData();
  };

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((acc, t) => acc + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((acc, t) => acc + t.amount, 0);

  return (
    <AppShell
      title="Transactions & Categories"
      subtitle="Search, filter, edit, and export your full financial ledger"
      actions={
        <>
          <a
            href={financeApi.getExportUrl({
              month: monthFilter,
              type: typeFilter,
              category: categoryFilter,
            })}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Filters */}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, category, or notes..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-10 pr-3 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
          >
            <option value="">All Types</option>
            <option value="income">Income Only</option>
            <option value="expense">Expense Only</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name} ({c.type})
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
            {(search || typeFilter || categoryFilter || monthFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setTypeFilter("");
                  setCategoryFilter("");
                  setMonthFilter("");
                }}
                className="rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Summary strip */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-3.5">
            <p className="text-xs font-semibold uppercase text-slate-400">Filtered Entries</p>
            <p className="mt-1 text-lg font-bold text-slate-900">{transactions.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-3.5">
            <p className="text-xs font-semibold uppercase text-slate-400">Filtered Income</p>
            <p className="mt-1 text-lg font-bold text-emerald-600">
              {formatCurrency(totalIncome, currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-3.5">
            <p className="text-xs font-semibold uppercase text-slate-400">Filtered Expenses</p>
            <p className="mt-1 text-lg font-bold text-rose-600">
              {formatCurrency(totalExpense, currency)}
            </p>
          </div>
        </div>

        {/* Transactions Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {loading ? (
            <p className="py-10 text-center text-sm text-slate-400">Loading transactions...</p>
          ) : transactions.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No transactions match your current filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase text-slate-400">
                    <th className="pb-3 font-semibold">Date</th>
                    <th className="pb-3 font-semibold">Title</th>
                    <th className="pb-3 font-semibold">Category</th>
                    <th className="pb-3 font-semibold">Notes</th>
                    <th className="pb-3 text-right font-semibold">Amount</th>
                    <th className="pb-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap py-3.5 text-slate-500">
                        {formatDateShort(tx.date)}
                      </td>
                      <td className="py-3.5 font-semibold text-slate-900">{tx.title}</td>
                      <td className="py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            tx.type === "income"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {tx.category}
                        </span>
                      </td>
                      <td className="max-w-xs truncate py-3.5 text-slate-500">{tx.notes || "—"}</td>
                      <td
                        className={`whitespace-nowrap py-3.5 text-right font-bold ${
                          tx.type === "income" ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {tx.type === "income" ? "+" : "-"}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="whitespace-nowrap py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTx(tx);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(tx.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Custom Categories Manager */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Tag className="h-4 w-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">Manage Categories</h2>
          </div>

          <form onSubmit={handleAddCategory} className="mb-4 flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              required
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New category name (e.g., Side Hustle)"
              className="min-w-[200px] flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
            />
            <select
              value={newCatType}
              onChange={(e) => setNewCatType(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <input
              type="color"
              value={newCatColor}
              onChange={(e) => setNewCatColor(e.target.value)}
              className="h-9 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
            />
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Add Category
            </button>
          </form>

          {catError && <p className="mb-3 text-xs font-medium text-rose-600">{catError}</p>}

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <span
                key={cat.id}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                {cat.name}
                <span className="text-[10px] uppercase text-slate-400">{cat.type}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="text-slate-400 hover:text-rose-600"
                  title="Delete category"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSave}
        categories={categories}
        initialData={editingTx}
      />
    </AppShell>
  );
}
