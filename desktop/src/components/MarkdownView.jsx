import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Copy, Check, Play } from "lucide-react";

function hastText(node) {
  if (!node) return "";
  if (node.type === "text") return node.value || "";
  if (Array.isArray(node.children)) return node.children.map(hastText).join("");
  return "";
}

function getLang(node) {
  try {
    const codeNode = node.children.find((c) => c.tagName === "code");
    const cls = codeNode?.properties?.className || [];
    const langCls = cls.find((c) => String(c).startsWith("language-"));
    return langCls ? String(langCls).replace("language-", "") : "";
  } catch {
    return "";
  }
}

const RUNNABLE = ["bash", "sh", "shell", "powershell", "ps1", "ps", "zsh", "cmd", "bat"];

function CodeBlock({ node, children, onInstall }) {
  const [copied, setCopied] = useState(false);
  const code = hastText(node);
  const lang = getLang(node);
  const runnable = RUNNABLE.includes(lang.toLowerCase());

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  return (
    <div className="group relative my-4 overflow-hidden rounded-xl border border-slate-700/60 bg-[#0b1120] shadow-lg">
      <div className="flex items-center justify-between border-b border-slate-700/50 bg-slate-800/40 px-4 py-2">
        <span className="text-xs font-medium uppercase tracking-wider text-sky-300/80">
          {lang || "code"}
        </span>
        <div className="flex items-center gap-2">
          {runnable && onInstall && (
            <button
              onClick={() => onInstall(code)}
              className="flex items-center gap-1 rounded-md bg-emerald-500/90 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-emerald-400"
              title="在本机直接执行此脚本"
            >
              <Play size={13} /> 一键安装
            </button>
          )}
          <button
            onClick={copy}
            className="flex items-center gap-1 rounded-md bg-slate-700/70 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-600"
          >
            {copied ? (
              <>
                <Check size={13} className="text-emerald-400" /> 已复制
              </>
            ) : (
              <>
                <Copy size={13} /> 复制
              </>
            )}
          </button>
        </div>
      </div>
      <pre className="!m-0">{children}</pre>
    </div>
  );
}

export default function MarkdownView({ content, onInstall }) {
  return (
    <div className="md-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        components={{
          pre({ node, children }) {
            return (
              <CodeBlock node={node} onInstall={onInstall}>
                {children}
              </CodeBlock>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
