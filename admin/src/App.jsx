import React, { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import {
  Package, MessageSquare, BarChart3, LogOut, Pencil, Trash2, RefreshCw,
  X, Save, Loader2, Lock, Check, CheckCircle2,
} from "lucide-react";
import { api } from "./api.js";

export default function App() {
  const [logged, setLogged] = useState(api.hasToken());
  if (!logged) return <Login onOk={() => setLogged(true)} />;
  return <Dashboard onLogout={() => { api.clearToken(); setLogged(false); }} />;
}

function Login({ onOk }) {
  const [pwd, setPwd] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setErr(""); setLoading(true);
    try {
      const r = await api.login(pwd);
      api.setToken(r.token);
      onOk();
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-3xl">📦</div>
          <h1 className="text-2xl font-black text-slate-800">装了吗 · 管理后台</h1>
          <p className="mt-1 text-sm text-slate-400">今天你装了吗？</p>
        </div>
        <div className="relative">
          <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="password"
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="管理员密码"
            className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-3 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
          />
        </div>
        {err && <p className="mt-2 text-sm text-rose-500">{err}</p>}
        <button
          onClick={submit}
          disabled={loading || !pwd}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 font-bold text-white transition hover:brightness-105 disabled:opacity-50"
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : null} 登录
        </button>
        <p className="mt-4 text-center text-xs text-slate-400">默认密码 admin123，可在 server/.env 修改</p>
      </div>
    </div>
  );
}

const TABS = [
  { key: "plans", label: "安装方案", icon: Package },
  { key: "feedback", label: "用户反馈", icon: MessageSquare },
  { key: "stats", label: "选择统计", icon: BarChart3 },
];

function Dashboard({ onLogout }) {
  const [tab, setTab] = useState("plans");
  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="text-2xl">📦</span>
          <span className="text-lg font-black text-slate-800">装了吗 · 管理后台</span>
        </div>
        <button onClick={onLogout} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-slate-500 transition hover:bg-slate-100">
          <LogOut size={15} /> 退出
        </button>
      </header>

      <div className="mx-auto flex max-w-6xl gap-2 px-6 pt-5">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === t.key ? "bg-slate-800 text-white" : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      <main className="mx-auto max-w-6xl px-6 py-5">
        {tab === "plans" && <PlansTab onExpire={onLogout} />}
        {tab === "feedback" && <FeedbackTab onExpire={onLogout} />}
        {tab === "stats" && <StatsTab onExpire={onLogout} />}
      </main>
    </div>
  );
}

function useExpire(onExpire) {
  return (e) => { if (e.status === 401) onExpire(); };
}

function PlansTab({ onExpire }) {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const handleErr = useExpire(onExpire);

  const load = async () => {
    setLoading(true);
    try {
      const d = await api.listPlans();
      setPlans(d.items);
    } catch (e) { handleErr(e); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  async function del(id) {
    if (!confirm("确定删除这个方案吗？")) return;
    setBusyId(id);
    try { await api.deletePlan(id); await load(); }
    catch (e) { handleErr(e); alert(e.message); }
    finally { setBusyId(null); }
  }

  async function regen(id) {
    setBusyId(id);
    try {
      await api.regeneratePlan(id);
      await load();
      alert("已用 AI 重新生成 ✅");
    } catch (e) { handleErr(e); alert("重新生成失败：" + e.message); }
    finally { setBusyId(null); }
  }

  if (loading) return <Spinner />;

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      {plans.length === 0 ? (
        <Empty text="还没有生成任何方案" />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-500">
              <th className="px-4 py-3">软件</th>
              <th className="px-4 py-3">版本</th>
              <th className="px-4 py-3">平台</th>
              <th className="px-4 py-3">有效/无效</th>
              <th className="px-4 py-3">选择次数</th>
              <th className="px-4 py-3">更新时间</th>
              <th className="px-4 py-3 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-800">{p.software}</td>
                <td className="px-4 py-3 text-slate-600">{p.version}</td>
                <td className="px-4 py-3 text-slate-600">{p.platform}</td>
                <td className="px-4 py-3">
                  <span className="text-emerald-600">{p.valid_count}</span> / <span className="text-rose-500">{p.invalid_count}</span>
                </td>
                <td className="px-4 py-3 text-slate-600">{p.select_count}</td>
                <td className="px-4 py-3 text-xs text-slate-400">{p.updated_at}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1.5">
                    <IconBtn title="查看/编辑" onClick={() => setEditing(p)} disabled={busyId === p.id}><Pencil size={15} /></IconBtn>
                    <IconBtn title="AI 重新生成" onClick={() => regen(p.id)} disabled={busyId === p.id}>
                      {busyId === p.id ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                    </IconBtn>
                    <IconBtn title="删除" danger onClick={() => del(p.id)} disabled={busyId === p.id}><Trash2 size={15} /></IconBtn>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {editing && (
        <PlanEditor
          plan={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await load(); }}
          onExpire={onExpire}
        />
      )}
    </div>
  );
}

function PlanEditor({ plan, onClose, onSaved, onExpire }) {
  const [content, setContent] = useState(plan.content);
  const [saving, setSaving] = useState(false);
  const handleErr = useExpire(onExpire);

  async function save() {
    setSaving(true);
    try { await api.updatePlan(plan.id, content); onSaved(); }
    catch (e) { handleErr(e); alert(e.message); setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6">
      <div className="flex h-[85vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <div className="font-bold text-slate-800">
            编辑方案 · {plan.software} {plan.version} / {plan.platform}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-0 overflow-hidden">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="h-full resize-none border-r border-slate-200 p-4 font-mono text-[13px] leading-relaxed outline-none"
            spellCheck={false}
          />
          <div className="md-preview h-full overflow-auto bg-slate-50 p-4">
            <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeHighlight, { ignoreMissing: true }]]}>
              {content}
            </ReactMarkdown>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">取消</button>
          <button onClick={save} disabled={saving} className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} 保存
          </button>
        </div>
      </div>
    </div>
  );
}

function FeedbackTab({ onExpire }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const handleErr = useExpire(onExpire);

  const load = async () => {
    setLoading(true);
    try { const d = await api.listFeedback(); setItems(d.items); }
    catch (e) { handleErr(e); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  async function handle(id) {
    try { await api.handleFeedback(id); await load(); }
    catch (e) { handleErr(e); alert(e.message); }
  }

  if (loading) return <Spinner />;
  if (items.length === 0) return <div className="rounded-xl border border-slate-200 bg-white"><Empty text="还没有用户反馈" /></div>;

  const KIND = {
    valid: { text: "有效", cls: "bg-emerald-100 text-emerald-700" },
    invalid: { text: "无效", cls: "bg-rose-100 text-rose-700" },
    text: { text: "文字反馈", cls: "bg-sky-100 text-sky-700" },
  };

  return (
    <div className="space-y-3">
      {items.map((f) => {
        const k = KIND[f.kind] || { text: f.kind, cls: "bg-slate-100 text-slate-600" };
        return (
          <div key={f.id} className={`rounded-xl border bg-white p-4 shadow-sm ${f.handled ? "opacity-60" : ""}`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${k.cls}`}>{k.text}</span>
                  <span className="text-sm font-medium text-slate-700">
                    {f.software} {f.version} {f.platform && `/ ${f.platform}`}
                  </span>
                  {f.handled ? (
                    <span className="flex items-center gap-1 text-xs text-emerald-600"><CheckCircle2 size={13} /> 已处理</span>
                  ) : null}
                </div>
                {f.message && <p className="mt-2 text-sm text-slate-600">{f.message}</p>}
                <p className="mt-1 text-xs text-slate-400">{f.created_at}</p>
              </div>
              {!f.handled && (
                <button onClick={() => handle(f.id)} className="flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-white hover:bg-slate-700">
                  <Check size={13} /> 标记已处理
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function StatsTab({ onExpire }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const handleErr = useExpire(onExpire);

  useEffect(() => {
    (async () => {
      try { setData(await api.stats()); }
      catch (e) { handleErr(e); }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <Spinner />;
  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="text-sm text-slate-500">累计选择次数</div>
        <div className="mt-1 text-4xl font-black text-slate-800">{data.total_selections}</div>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <BarCard title="按软件" rows={data.by_software.map((r) => ({ label: r.software, cnt: r.cnt }))} />
        <BarCard title="按平台" rows={data.by_platform.map((r) => ({ label: r.platform, cnt: r.cnt }))} />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 font-bold text-slate-700">热门 软件+版本 Top 20</div>
        {data.by_version.length === 0 ? <Empty text="暂无数据" /> : (
          <div className="space-y-2">
            {data.by_version.map((r, i) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">{r.software} <span className="text-slate-400">{r.version}</span></span>
                <span className="font-medium text-slate-800">{r.cnt}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function BarCard({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.cnt));
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 font-bold text-slate-700">{title}</div>
      {rows.length === 0 ? <Empty text="暂无数据" /> : (
        <div className="space-y-2.5">
          {rows.map((r, i) => (
            <div key={i}>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">{r.label}</span>
                <span className="font-medium text-slate-800">{r.cnt}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-slate-100">
                <div className="h-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500" style={{ width: `${(r.cnt / max) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function IconBtn({ children, onClick, title, danger, disabled }) {
  return (
    <button
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`rounded-lg border p-1.5 transition disabled:opacity-40 ${
        danger ? "border-rose-200 text-rose-500 hover:bg-rose-50" : "border-slate-200 text-slate-500 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function Spinner() {
  return <div className="flex justify-center py-16 text-slate-400"><Loader2 size={28} className="animate-spin" /></div>;
}

function Empty({ text }) {
  return <div className="py-14 text-center text-sm text-slate-400">{text}</div>;
}
