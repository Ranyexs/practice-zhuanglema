const BASE = "http://127.0.0.1:8000";

async function post(path, body) {
  const resp = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    let detail = `请求失败 (${resp.status})`;
    try {
      const data = await resp.json();
      detail = data.detail || detail;
    } catch (_) {}
    throw new Error(detail);
  }
  return resp.json();
}

async function get(path) {
  const resp = await fetch(`${BASE}${path}`);
  if (!resp.ok) throw new Error(`请求失败 (${resp.status})`);
  return resp.json();
}

export const api = {
  health: () => get("/api/health"),
  listSoftware: () => get("/api/software"),
  extract: (query) => post("/api/extract", { query }),
  versions: (software, platform) => post("/api/versions", { software, platform }),
  plan: (software, version, platform, force = false) =>
    post("/api/plan", { software, version, platform, force }),
  feedback: (payload) => post("/api/feedback", payload),
};
