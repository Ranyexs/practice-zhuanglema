"""版本获取：npm registry / PyPI / GitHub Releases / Maven Central，兜底用 AI。"""
from __future__ import annotations

import re

import httpx

from .presets import PRESET_META

UA = {"User-Agent": "zhuanglema-app/1.0"}

# 一些软件在各源里的真实包名/仓库映射
NPM_NAMES = {"nvm": None}  # nvm 不在 npm
PYPI_NAMES: dict[str, str] = {}


def _clean_versions(raw: list[str], limit: int = 15) -> list[str]:
    """过滤掉预发布版本，保留数字点号版本，去重保序。"""
    seen: set[str] = set()
    out: list[str] = []
    for v in raw:
        v = str(v).lstrip("vV").strip()
        if not v:
            continue
        # 跳过明显的预发布/rc/beta
        if re.search(r"(rc|alpha|beta|dev|nightly|pre)", v, re.I):
            continue
        if v in seen:
            continue
        seen.add(v)
        out.append(v)
        if len(out) >= limit:
            break
    return out


def _sort_semver_desc(versions: list[str]) -> list[str]:
    def key(v: str):
        parts = re.findall(r"\d+", v)
        return [int(p) for p in parts[:4]] + [0] * (4 - len(parts[:4]))

    try:
        return sorted(versions, key=key, reverse=True)
    except Exception:
        return versions


async def _fetch_github(repo: str) -> list[str]:
    url = f"https://api.github.com/repos/{repo}/tags?per_page=100"
    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.get(url, headers=UA)
    if resp.status_code != 200:
        return []
    tags = [t.get("name", "") for t in resp.json()]
    # 只保留形如 x.y 或 x.y.z 的
    tags = [t for t in tags if re.search(r"\d+\.\d+", t)]
    return _clean_versions(_sort_semver_desc([t.lstrip("vV") for t in tags]))


async def _fetch_npm(name: str) -> list[str]:
    url = f"https://registry.npmjs.org/{name}"
    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.get(url, headers=UA)
    if resp.status_code != 200:
        return []
    data = resp.json()
    versions = list(data.get("versions", {}).keys())
    return _clean_versions(_sort_semver_desc(versions))


async def _fetch_pypi(name: str) -> list[str]:
    url = f"https://pypi.org/pypi/{name}/json"
    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.get(url, headers=UA)
    if resp.status_code != 200:
        return []
    data = resp.json()
    versions = list(data.get("releases", {}).keys())
    return _clean_versions(_sort_semver_desc(versions))


async def _fetch_maven(group: str, artifact: str) -> list[str]:
    g = group.replace(".", "/")
    url = f"https://repo1.maven.org/maven2/{g}/{artifact}/maven-metadata.xml"
    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.get(url, headers=UA)
    if resp.status_code != 200:
        return []
    versions = re.findall(r"<version>(.*?)</version>", resp.text)
    return _clean_versions(_sort_semver_desc(versions))


async def fetch_versions(software: str, platform: str | None) -> dict:
    """返回 {versions, latest, source}。失败时 source='ai' 由上层兜底。"""
    meta = PRESET_META.get(software.lower())
    versions: list[str] = []
    source = "unknown"

    try:
        if meta:
            src = meta.get("source")
            if src == "github" and meta.get("repo"):
                versions = await _fetch_github(meta["repo"])
                source = "github"
            elif src == "npm":
                versions = await _fetch_npm(meta.get("npm_name", software))
                source = "npm"
            elif src == "pypi":
                versions = await _fetch_pypi(meta.get("pypi_name", software))
                source = "pypi"
            elif src == "maven":
                versions = await _fetch_maven(meta["group"], meta["artifact"])
                source = "maven"
            elif src == "official":
                source = "official"
            elif src == "none":
                source = "ai"
        else:
            # 未知软件：依次尝试 npm -> pypi -> 交给 AI
            versions = await _fetch_npm(software)
            if versions:
                source = "npm"
            else:
                versions = await _fetch_pypi(software)
                if versions:
                    source = "pypi"
    except Exception:
        versions = []

    latest = versions[0] if versions else None
    return {"versions": versions, "latest": latest, "source": source}
