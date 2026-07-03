# 装了吗 📦 —— 今天你装了吗？

> **练习项目（Practice Project）** —— 全栈学习向 demo，包含 Electron 桌面端 + FastAPI 服务端 + React 管理后台。

帮学编程的同学一键安装软件的完整系统。输入想装的软件 → 选版本和平台 → AI 生成安装方案 → 一键复制脚本或直接点「一键安装」由 APP 本地执行。

## 三大组成

| 模块 | 目录 | 技术栈 | 说明 |
|------|------|--------|------|
| 桌面 APP（用户端） | `desktop/` | Electron + React + Vite + Tailwind | 搜索软件、选版本、看方案、一键复制/一键安装、反馈 |
| 服务端 | `server/` | Python FastAPI + SQLite | AI 生成方案、版本获取、数据存储、RESTful API |
| Web 管理后台 | `admin/` | React + Vite + Tailwind | 方案管理、反馈处理、选择统计 |

## 快速开始

### 1. 服务端

```powershell
cd server
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# 配置 AI（二选一）：
#   方式A：在 ~/.claude/settings.json 的 env 里写 ANTHROPIC_AUTH_TOKEN / ANTHROPIC_BASE_URL
#   方式B：编辑 server/.env 填 AI_API_KEY / AI_BASE_URL / AI_MODEL
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

服务端接口文档：http://127.0.0.1:8000/docs

### 2. 桌面 APP

```powershell
cd desktop
npm install
npm run dev      # 同时启动 Vite + Electron 窗口
```

### 3. Web 管理后台

```powershell
cd admin
npm install
npm run dev      # http://localhost:5174 ，默认密码 admin123
```

## AI 配置说明

服务端启动时会**优先**读取 `~/.claude/settings.json` 中 `env` 字段：
- `ANTHROPIC_AUTH_TOKEN` → API Key
- `ANTHROPIC_BASE_URL` → Base URL

若该文件不存在，则读取 `server/.env`。接口按 **OpenAI 兼容 Chat Completions**（`/v1/chat/completions`）格式调用。

## 主要 API

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/health` | 健康检查 + AI 是否已配置 |
| GET | `/api/software` | 预置 + 已入库软件列表 |
| POST | `/api/extract` | 从一句话提炼软件名 |
| POST | `/api/versions` | 获取版本列表（缓存→源→AI 兜底） |
| POST | `/api/plan` | 生成/读取安装方案（按 软件+版本+平台 缓存） |
| POST | `/api/feedback` | 提交有效/无效/文字反馈 |
| POST | `/api/admin/login` | 管理员登录 |
| GET/PUT/DELETE | `/api/admin/plans...` | 方案管理 + AI 重新生成 |
| GET | `/api/admin/feedback` | 反馈列表 + 标记已处理 |
| GET | `/api/admin/stats` | 选择次数统计 |

## 版本获取策略

先查服务端缓存 → 按软件类型从对应源获取（GitHub Releases / npm registry / PyPI / Maven Central）→ 官方下载页软件（VS Code、IDEA）直接给官方链接 → 都不行则让 AI 提供版本列表。
