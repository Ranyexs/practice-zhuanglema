"""配置加载：优先读取 ~/.claude/settings.json，其次读取 .env。"""
from __future__ import annotations

import json
import os
from pathlib import Path

from dotenv import load_dotenv

SERVER_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = SERVER_DIR / ".env"

load_dotenv(ENV_PATH)


def _read_claude_settings() -> dict:
    """读取 ~/.claude/settings.json 里的 env 字段。读取失败返回空 dict。"""
    try:
        settings_path = Path.home() / ".claude" / "settings.json"
        if not settings_path.exists():
            return {}
        data = json.loads(settings_path.read_text(encoding="utf-8"))
        env = data.get("env", {})
        return env if isinstance(env, dict) else {}
    except Exception:
        return {}


class Settings:
    def __init__(self) -> None:
        claude_env = _read_claude_settings()

        # AI 配置：优先 claude settings，其次 .env
        self.ai_api_key: str = (
            claude_env.get("ANTHROPIC_AUTH_TOKEN")
            or os.getenv("AI_API_KEY", "")
        )
        base_url = (
            claude_env.get("ANTHROPIC_BASE_URL")
            or os.getenv("AI_BASE_URL", "https://api.openai.com")
        )
        self.ai_base_url: str = base_url.rstrip("/")
        self.ai_model: str = (
            claude_env.get("ANTHROPIC_MODEL")
            or os.getenv("AI_MODEL", "gpt-4o-mini")
        )

        self.admin_password: str = os.getenv("ADMIN_PASSWORD", "admin123")
        self.host: str = os.getenv("HOST", "127.0.0.1")
        self.port: int = int(os.getenv("PORT", "8000"))
        self.db_path: str = str(SERVER_DIR / "zhuanglema.db")

    @property
    def ai_configured(self) -> bool:
        return bool(self.ai_api_key)

    @property
    def chat_completions_url(self) -> str:
        base = self.ai_base_url
        # 兼容 base_url 已含 /v1 的情况
        if base.endswith("/v1"):
            return f"{base}/chat/completions"
        return f"{base}/v1/chat/completions"


settings = Settings()
