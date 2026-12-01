const API_BASE = import.meta.env.VITE_API_BASE || "";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await res.json() : null;

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const authApi = {
  me: () => request("/api/auth/me"),
  login: (payload) => request("/api/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  register: (payload) => request("/api/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  updateProfile: (payload) => request("/api/auth/profile", { method: "PATCH", body: JSON.stringify(payload) }),
  forgotPassword: (email) =>
    request("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  resetPassword: (payload) =>
    request("/api/auth/reset-password", { method: "POST", body: JSON.stringify(payload) }),
};

export const financeApi = {
  getSummary: (month) => request(`/api/analytics/summary?month=${encodeURIComponent(month)}`),
  getTransactions: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request(`/api/transactions${suffix}`);
  },
  createTransaction: (payload) =>
    request("/api/transactions", { method: "POST", body: JSON.stringify(payload) }),
  updateTransaction: (id, payload) =>
    request(`/api/transactions/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteTransaction: (id) => request(`/api/transactions/${id}`, { method: "DELETE" }),

  getCategories: () => request("/api/categories"),
  createCategory: (payload) =>
    request("/api/categories", { method: "POST", body: JSON.stringify(payload) }),
  deleteCategory: (id) => request(`/api/categories/${id}`, { method: "DELETE" }),

  getBudgets: (month) => request(`/api/budgets?month=${encodeURIComponent(month)}`),
  upsertBudget: (payload) => request("/api/budgets", { method: "POST", body: JSON.stringify(payload) }),
  deleteBudget: (id) => request(`/api/budgets/${id}`, { method: "DELETE" }),

  getGoals: () => request("/api/goals"),
  createGoal: (payload) => request("/api/goals", { method: "POST", body: JSON.stringify(payload) }),
  updateGoal: (id, payload) => request(`/api/goals/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteGoal: (id) => request(`/api/goals/${id}`, { method: "DELETE" }),

  seedDemo: () => request("/api/demo/seed", { method: "POST" }),

  getExportUrl: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return `${API_BASE}/api/reports/export${suffix}`;
  },
};
