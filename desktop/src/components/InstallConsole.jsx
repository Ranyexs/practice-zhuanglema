import React, { useEffect, useRef, useState } from "react";
import { X, TerminalSquare, Loader2 } from "lucide-react";

const COLOR = {
  info: "text-sky-300",
  stdout: "text-slate-200",
  stderr: "text-rose-300",
  success: "text-emerald-400",
  error: "text-rose-400",
};

export default function InstallConsole({ script, onClose }) {
  const [logs, setLogs] = useState([]);
  const [running, setRunning] = useState(true);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!window.zlm) {
      setLogs([
        { type: "error", data: "未检测到桌面运行环境（需在 Electron 中运行才能执行脚本）。\n" },
      ]);
      setRunning(false);
      return;
    }

    const off = window.zlm.onScriptLog((payload) => {
      setLogs((prev) => [...prev, payload]);
    });

    window.zlm
      .runScript(script)
      .then(() => setRunning(false))
      .catch(() => setRunning(false));

    return () => off && off();
  }, [script]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm">
      <div className="flex h-[70vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0b1120] shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between border-b border-slate-700 bg-slate-800/50 px-5 py-3">
          <div className="flex items-center gap-2 font-semibold text-slate-100">
            <TerminalSquare size={18} className="text-emerald-400" />
            安装执行日志
            {running && <Loader2 size={16} className="animate-spin text-sky-400" />}
          </div>
          <button
            onClick={onClose}
            disabled={running}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-700 hover:text-white disabled:opacity-40"
            title={running ? "执行中，请稍候" : "关闭"}
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-auto bg-[#05080f] p-4 font-mono text-[13px] leading-relaxed">
          {logs.length === 0 && (
            <div className="text-slate-500">准备执行中...</div>
          )}
          {logs.map((l, i) => (
            <pre key={i} className={`whitespace-pre-wrap break-words ${COLOR[l.type] || "text-slate-200"}`}>
              {l.data}
            </pre>
          ))}
          <div ref={bottomRef} />
        </div>
        <div className="border-t border-slate-700 bg-slate-800/40 px-5 py-2.5 text-xs text-slate-400">
          {running
            ? "正在本机执行脚本，遇到需要管理员权限的操作可能会弹出授权窗口..."
            : "执行结束。若安装未成功，可复制脚本手动排查，或去反馈告诉我们～"}
        </div>
      </div>
    </div>
  );
}
