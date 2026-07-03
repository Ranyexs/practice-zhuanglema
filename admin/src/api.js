const BASE = "http://127.0.0.1:8000";

function getToken() {
  return localStorage.getItem("zlm_admin_token") || "";
}

async function request(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) headers["X-Admin-Token"] = getToken();
  const resp = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!resp.ok) {
    let detail = `请求失败 (${resp.status})`;
    try {
      const d = await resp.json();
      detail = d.detail || detail;
    } catch (_) {}
    const err = new Error(detail);
    err.status = resp.status;
    throw err;
  }
  return resp.json();
}

export const api = {
  login: (password) => request("/api/admin/login", { method: "POST", body: { password }, auth: false }),
  listPlans: () => request("/api/admin/plans"),
  getPlan: (id) => request(`/api/admin/plans/${id}`),
  updatePlan: (id, content) => request(`/api/admin/plans/${id}`, { method: "PUT", body: { content } }),
  deletePlan: (id) => request(`/api/admin/plans/${id}`, { method: "DELETE" }),
  regeneratePlan: (id) => request(`/api/admin/plans/${id}/regenerate`, { method: "POST" }),
  listFeedback: () => request("/api/admin/feedback"),
  handleFeedback: (id) => request(`/api/admin/feedback/${id}/handle`, { method: "POST" }),
  stats: () => request("/api/admin/stats"),
  setToken: (t) => localStorage.setItem("zlm_admin_token", t),
  clearToken: () => localStorage.removeItem("zlm_admin_token"),
  hasToken: () => !!getToken(),
};
