"""AI 调用封装：OpenAI 兼容 Chat Completions 接口。"""
from __future__ import annotations

import json
import re

import httpx

from .config import settings


class AIError(Exception):
    pass


async def _chat(messages: list[dict], temperature: float = 0.3,
                max_tokens: int = 8000) -> str:
    if not settings.ai_configured:
        raise AIError("AI 未配置：缺少 API Key。请在 server/.env 或 ~/.claude/settings.json 中配置。")

    payload = {
        "model": settings.ai_model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    headers = {
        "Authorization": f"Bearer {settings.ai_api_key}",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(timeout=180) as client:
        try:
            resp = await client.post(
                settings.chat_completions_url, json=payload, headers=headers
            )
        except httpx.HTTPError as exc:
            raise AIError(f"AI 请求失败：{exc}") from exc

    if resp.status_code != 200:
        raise AIError(f"AI 接口返回 {resp.status_code}: {resp.text[:500]}")

    data = resp.json()
    try:
        choice = data["choices"][0]
        content = choice["message"].get("content") or ""
    except (KeyError, IndexError) as exc:
        raise AIError(f"AI 返回格式异常：{json.dumps(data)[:500]}") from exc

    # 推理模型（如 deepseek reasoner）会先消耗 token 做推理，若 max_tokens 太小会导致
    # content 为空、finish_reason=length。此处给出清晰提示。
    if not content.strip():
        finish = choice.get("finish_reason")
        if finish == "length":
            raise AIError("AI 输出被截断（可能是推理模型 token 预算不足），请稍后重试。")
        raise AIError("AI 返回了空内容，请重试。")
    return content


async def extract_software_name(query: str) -> dict:
    """从用户输入中提炼软件名称。返回 {name, display_name}。"""
    messages = [
        {
            "role": "system",
            "content": (
                "你是软件安装助手。从用户输入中提炼出唯一的一个软件/工具名称。"
                "只返回 JSON，格式：{\"name\": \"小写英文标识\", \"display_name\": \"展示名\"}。"
                "name 用小写英文和连字符（如 nodejs、intellij-idea、vscode）。"
                "不要输出任何多余文字。"
            ),
        },
        {"role": "user", "content": query},
    ]
    content = await _chat(messages, temperature=0.0, max_tokens=4000)
    return _parse_json(content)


async def list_versions_by_ai(software: str, platform: str | None) -> list[str]:
    """让 AI 提供版本列表（兜底方案）。"""
    messages = [
        {
            "role": "system",
            "content": (
                "你是软件版本助手。给出该软件当前常用的稳定版本号列表（新到旧），"
                "第一个必须是最新稳定版。只返回 JSON 数组，如 [\"8.0.36\",\"5.7.44\"]，"
                "最多 12 个，不要输出多余文字。"
            ),
        },
        {"role": "user", "content": f"软件：{software}，平台：{platform or '通用'}"},
    ]
    content = await _chat(messages, temperature=0.0, max_tokens=4000)
    data = _parse_json(content)
    if isinstance(data, list):
        return [str(v) for v in data]
    if isinstance(data, dict) and "versions" in data:
        return [str(v) for v in data["versions"]]
    return []


PLATFORM_LABEL = {"windows": "Windows", "macos": "macOS", "linux": "Linux"}


async def generate_install_plan(software: str, version: str, platform: str) -> str:
    """生成 Markdown 安装方案。"""
    label = PLATFORM_LABEL.get(platform, platform)
    shell = "PowerShell" if platform == "windows" else "Bash"
    messages = [
        {
            "role": "system",
            "content": (
                "你是资深运维/全栈工程师，专门编写靠谱的软件安装方案。要求：\n"
                "1. 输出纯 Markdown（不要用 ```markdown 包裹整体）。\n"
                f"2. 目标平台：{label}，脚本语言用 {shell}。\n"
                "3. 提供【一键安装脚本】代码块，脚本必须包含：中文注释、环境变量配置（如需要）、安装后的验证命令。\n"
                "4. 提供【脚本运行说明】和【执行后建议】两个小节。\n"
                "5. 对于有官方下载页的 GUI 软件（如 VS Code、IntelliJ IDEA），直接给官方下载/安装链接，"
                "而不是写脚本硬装。\n"
                "6. 禁止推荐任何学习资源，禁止对软件本身做多余介绍，专注安装本身。\n"
                "7. 处理常见问题（权限提升、PATH 未生效等）。\n"
                "8. 全程使用简体中文。"
            ),
        },
        {
            "role": "user",
            "content": (
                f"请为「{software}」版本「{version}」在「{label}」平台生成完整安装方案。"
            ),
        },
    ]
    return await _chat(messages, temperature=0.3, max_tokens=8000)


def _parse_json(content: str):
    content = content.strip()
    # 去除代码围栏
    fenced = re.search(r"```(?:json)?\s*(.*?)```", content, re.S)
    if fenced:
        content = fenced.group(1).strip()
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        # 尝试抓取第一个 JSON 对象或数组
        m = re.search(r"(\{.*\}|\[.*\])", content, re.S)
        if m:
            try:
                return json.loads(m.group(1))
            except json.JSONDecodeError:
                pass
    raise AIError(f"无法解析 AI 返回的 JSON：{content[:300]}")
