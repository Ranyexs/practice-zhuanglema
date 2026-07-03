import React, { useEffect, useMemo, useState } from "react";
import {
  Search, Sparkles, Loader2, ThumbsUp, ThumbsDown, RefreshCw,
  Send, PartyPopper, Package, Monitor, Apple, Terminal, ServerCrash,
} from "lucide-react";
import { api } from "./lib/api.js";
import MarkdownView from "./components/MarkdownView.jsx";
import InstallConsole from "./components/InstallConsole.jsx";

const PLATFORMS = [
  { key: "windows", label: "Windows", icon: Monitor },
  { key: "macos", label: "macOS", icon: Apple },
  { key: "linux", label: "Linux", icon: Terminal },
];

const EMOJI = {
  数据库: "🗄️", 运行时: "⚙️", 工具: "🔧", 构建工具: "🏗️", 容器: "📦",
  服务器: "🌐", 编辑器: "📝", IDE: "💡", 包管理器: "🍺", 版本管理: "🔀",
};

export default function App() {
  const [platform, setPlatform] = useState("windows");
  const [presets, setPresets] = useState([]);
  const [serverOk, setServerOk] = useState(null);
  const [aiConfigured, setAiConfigured] = useState(true);

  const [query, setQuery] = useState("");
  const [software, setSoftware] = useState(null); // {software, display_name}
  const [versions, setVersions] = useState([]);
  const [versionSource, setVersionSource] = useState("");
  const [selectedVersion, setSelectedVersion] = useState("");

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState({ extract: false, versions: false, plan: false });
  const [error, setError] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [feedbackText, setFeedbackText] = useState("");
  const [installScript, setInstallScript] = useState(null);

  useEffect(() => {
    if (window.zlm?.getPlatform) {
      window.zlm.getPlatform().then(setPlatform);
    }
    api.health()
      .then((h) => { setServerOk(true); setAiConfigured(h.ai_configured); })
      .catch(() => setServerOk(false));
    api.listSoftware().then((d) => setPresets(d.items)).catch(() => {});
  }, []);

  const reset = () => {
    setSoftware(null); setVersions([]); setSelectedVersion("");
    setPlan(null); setError(""); setFeedbackMsg(""); setFeedbackText("");
  };

  async function chooseSoftware(name, display) {
    reset();
    setLoading((s) => ({ ...s, versions: true }));
    setSoftware({ software: name, display_name: display });
    try {
      const v = await api.versions(name, platform);
      setVersions(v.versions);
      setVersionSource(v.source);
      setSelectedVersion(v.latest || (v.versions[0] ?? ""));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading((s) => ({ ...s, versions: false }));
    }
  }

  async function handleSearch() {
    const q = query.trim();
    if (!q) return;
    setError("");
    setLoading((s) => ({ ...s, extract: true }));
    try {
      const r = await api.extract(q);
      await chooseSoftware(r.software, r.display_name);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading((s) => ({ ...s, extract: false }));
    }
  }

  async function generate(force = false) {
    if (!software || !selectedVersion) return;
    setError(""); setFeedbackMsg("");
    setLoading((s) => ({ ...s, plan: true }));
    try {
      const p = await api.plan(software.software, selectedVersion, platform, force);
      setPlan(p);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading((s) => ({ ...s, plan: false }));
    }
  }

  async function sendFeedback(kind, message) {
    if (!plan) return;
    try {
      await api.feedback({
        plan_id: plan.id, software: plan.software, version: plan.version,
        platform: plan.platform, kind, message,
      });
      setFeedbackMsg(kind === "valid" ? "感谢！已记录为有效 🎉"
        : kind === "invalid" ? "已记录为无效，我们会改进 🙇"
        : "反馈已提交，谢谢你的建议 💌");
      if (kind === "text") setFeedbackText("");
    } catch (e) {
      setFeedbackMsg("反馈提交失败：" + e.message);
    }
  }

  const busy = loading.extract || loading.versions || loading.plan;

  return (
    <div className="flex h-full flex-col">
      <Header serverOk={serverOk} aiConfigured={aiConfigured} />

      <div className="flex-1 overflow-auto px-6 pb-10 pt-4">
        <div className="mx-auto max-w-4xl">
          {/* 平台选择 */}
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm text-slate-400">目标平台：</span>
            {PLATFORMS.map((p) => {
              const Icon = p.icon;
              const active = platform === p.key;
              return (
                <button
                  key={p.key}
                  onClick={() => { setPlatform(p.key); if (software) chooseSoftware(software.software, software.display_name); }}
                  className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition ${
                    active
                      ? "border-amber-400 bg-amber-400/15 text-amber-300"
                      : "border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200"
                  }`}
                >
                  <Icon size={15} /> {p.label}
                </button>
              );
            })}
          </div>

          {/* 搜索框 */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={20} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="想装点啥？比如「我想装 MySQL」、「node」、「给我整个 docker」..."
              className="w-full rounded-2xl border border-slate-700 bg-slate-900/70 py-4 pl-12 pr-32 text-base text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-amber-400/70 focus:ring-2 focus:ring-amber-400/20"
            />
            <button
              onClick={handleSearch}
              disabled={busy || !query.trim()}
              className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading.extract ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              找它
            </button>
          </div>

          {/* 预置软件 */}
          {!software && (
            <div className="mt-8 animate-fade-in">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-300">
                <Package size={16} className="text-sky-400" /> 常见软件，点一下就开装
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {presets.map((s) => (
                  <button
                    key={s.name}
                    onClick={() => chooseSoftware(s.name, s.display_name)}
                    className="group flex items-center gap-3 rounded-xl border border-slate-700/70 bg-slate-900/50 px-4 py-3 text-left transition hover:-translate-y-0.5 hover:border-amber-400/50 hover:bg-slate-800/70"
                  >
                    <span className="text-2xl">{EMOJI[s.category] || "📦"}</span>
                    <span>
                      <span className="block font-medium text-slate-100">{s.display_name}</span>
                      <span className="block text-xs text-slate-500">{s.category}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              <ServerCrash size={18} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 版本选择 & 生成 */}
          {software && (
            <div className="mt-6 animate-fade-in rounded-2xl border border-slate-700/70 bg-slate-900/40 p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-lg font-bold text-slate-100">
                  <span className="text-2xl">📦</span> {software.display_name}
                </div>
                <button onClick={reset} className="text-sm text-slate-400 hover:text-slate-200">
                  换一个
                </button>
              </div>

              {loading.versions ? (
                <div className="flex items-center gap-2 text-slate-400">
                  <Loader2 size={16} className="animate-spin" /> 正在获取版本列表...
                </div>
              ) : (
                <div className="flex flex-wrap items-end gap-4">
                  <div>
                    <label className="mb-1.5 block text-xs text-slate-400">
                      选择版本
                      {versionSource && (
                        <span className="ml-2 rounded bg-slate-700/60 px-1.5 py-0.5 text-[10px] text-sky-300">
                          来源: {versionSource}
                        </span>
                      )}
                    </label>
                    {versions.length > 0 ? (
                      <select
                        value={selectedVersion}
                        onChange={(e) => setSelectedVersion(e.target.value)}
                        className="min-w-[180px] rounded-lg border border-slate-600 bg-slate-800 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-amber-400"
                      >
                        {versions.map((v, i) => (
                          <option key={v} value={v}>
                            {v} {i === 0 ? "（最新稳定版）" : ""}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={selectedVersion}
                        onChange={(e) => setSelectedVersion(e.target.value)}
                        placeholder="手动输入版本号"
                        className="min-w-[180px] rounded-lg border border-slate-600 bg-slate-800 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-amber-400"
                      />
                    )}
                  </div>
                  <button
                    onClick={() => generate(false)}
                    disabled={loading.plan || !selectedVersion}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-105 disabled:opacity-50"
                  >
                    {loading.plan ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    {loading.plan ? "AI 生成中..." : "生成安装方案"}
                  </button>
                  {plan && (
                    <button
                      onClick={() => generate(true)}
                      disabled={loading.plan}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-600 px-4 py-2.5 text-sm text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
                    >
                      <RefreshCw size={14} /> 重新生成
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 方案展示 */}
          {plan && (
            <div className="mt-6 animate-fade-in rounded-2xl border border-slate-700/70 bg-slate-900/40 p-6">
              <div className="mb-2 flex items-center gap-2 text-sm text-slate-400">
                <PartyPopper size={16} className="text-amber-400" />
                {software.display_name} {plan.version} · {plan.platform}
                {plan.cached && <span className="rounded bg-sky-500/20 px-2 py-0.5 text-xs text-sky-300">缓存命中</span>}
              </div>

              <MarkdownView content={plan.content} onInstall={(s) => setInstallScript(s)} />

              {/* 反馈区 */}
              <div className="mt-6 border-t border-slate-700/60 pt-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-slate-400">这个方案好使吗？</span>
                  <button onClick={() => sendFeedback("valid")} className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-sm text-emerald-300 transition hover:bg-emerald-500/20">
                    <ThumbsUp size={14} /> 有效
                  </button>
                  <button onClick={() => sendFeedback("invalid")} className="flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-sm text-rose-300 transition hover:bg-rose-500/20">
                    <ThumbsDown size={14} /> 无效
                  </button>
                  {feedbackMsg && <span className="text-sm text-amber-300">{feedbackMsg}</span>}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="有什么想吐槽或建议的？写给我们～"
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-400/60"
                  />
                  <button
                    onClick={() => feedbackText.trim() && sendFeedback("text", feedbackText.trim())}
                    disabled={!feedbackText.trim()}
                    className="flex items-center gap-1.5 rounded-lg bg-slate-700 px-4 py-2 text-sm text-slate-100 transition hover:bg-slate-600 disabled:opacity-50"
                  >
                    <Send size={14} /> 提交
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {installScript && (
        <InstallConsole script={installScript} onClose={() => setInstallScript(null)} />
      )}
    </div>
  );
}

function Header({ serverOk, aiConfigured }) {
  return (
    <header className="flex items-center justify-between border-b border-slate-800 bg-slate-900/60 px-6 py-4 backdrop-blur">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-2xl shadow-lg animate-float">
          📦
        </div>
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-50">装了吗</h1>
          <p className="text-xs font-medium text-amber-300/90">今天你装了吗？ 🚀</p>
        </div>
      </div>
      <div className="flex items-center gap-3 text-xs">
        <StatusDot ok={serverOk} okText="服务在线" badText="服务离线" nullText="连接中..." />
        {serverOk && (
          <StatusDot ok={aiConfigured} okText="AI 就绪" badText="AI 未配置" nullText="" />
        )}
      </div>
    </header>
  );
}

function StatusDot({ ok, okText, badText, nullText }) {
  const color = ok === null ? "bg-slate-500" : ok ? "bg-emerald-400" : "bg-rose-400";
  const text = ok === null ? nullText : ok ? okText : badText;
  if (!text) return null;
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-slate-800/70 px-2.5 py-1 text-slate-300">
      <span className={`h-2 w-2 rounded-full ${color} ${ok ? "" : "animate-pulse"}`} /> {text}
    </span>
  );
}
