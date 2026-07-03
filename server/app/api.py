"""RESTful API 路由。"""
from __future__ import annotations

from fastapi import APIRouter, Header, HTTPException

from . import ai
from .config import settings
from .database import db_cursor
from .presets import PRESET_META, PRESET_SOFTWARE
from .schemas import (
    AdminLoginRequest,
    ExtractRequest,
    ExtractResponse,
    FeedbackRequest,
    GeneratePlanRequest,
    PlanResponse,
    PlanUpdateRequest,
    VersionsRequest,
    VersionsResponse,
)
from .versions import fetch_versions

router = APIRouter(prefix="/api")


# ---------------- 通用 / 用户端 ----------------

@router.get("/health")
async def health():
    return {"status": "ok", "ai_configured": settings.ai_configured}


@router.get("/software")
async def list_software():
    """返回预置 + 已入库的软件列表。"""
    with db_cursor() as cur:
        rows = cur.execute(
            "SELECT name, display_name, category FROM software ORDER BY id"
        ).fetchall()
    items = [dict(r) for r in rows]
    # 附带 source 信息（用于前端提示）
    for it in items:
        meta = PRESET_META.get(it["name"])
        it["source"] = meta.get("source") if meta else "unknown"
    return {"items": items}


@router.post("/extract", response_model=ExtractResponse)
async def extract(req: ExtractRequest):
    query = req.query.strip()
    if not query:
        raise HTTPException(400, "输入不能为空")

    # 先尝试匹配预置软件（名称或展示名包含）
    low = query.lower()
    for item in PRESET_SOFTWARE:
        if (item["name"] in low
                or item["display_name"].lower() in low
                or low in item["name"]):
            return ExtractResponse(
                software=item["name"],
                display_name=item["display_name"],
                matched_preset=True,
            )

    # 交给 AI 提炼
    try:
        result = await ai.extract_software_name(query)
    except ai.AIError as exc:
        raise HTTPException(502, str(exc))
    name = str(result.get("name", "")).strip().lower()
    display = str(result.get("display_name", name)).strip()
    if not name:
        raise HTTPException(422, "无法识别软件名称，请换个说法")
    return ExtractResponse(software=name, display_name=display, matched_preset=False)


@router.post("/versions", response_model=VersionsResponse)
async def versions(req: VersionsRequest):
    software = req.software.strip().lower()
    if not software:
        raise HTTPException(400, "软件名不能为空")

    result = await fetch_versions(software, req.platform)

    # 官方下载页软件：不需要版本列表
    if result["source"] == "official":
        return VersionsResponse(
            software=software, versions=["latest"], latest="latest", source="official"
        )

    # 没取到版本 -> AI 兜底
    if not result["versions"]:
        try:
            ai_versions = await ai.list_versions_by_ai(software, req.platform)
            result = {
                "versions": ai_versions,
                "latest": ai_versions[0] if ai_versions else None,
                "source": "ai",
            }
        except ai.AIError:
            result = {"versions": [], "latest": None, "source": "none"}

    return VersionsResponse(
        software=software,
        versions=result["versions"],
        latest=result["latest"],
        source=result["source"],
    )


@router.post("/plan", response_model=PlanResponse)
async def generate_plan(req: GeneratePlanRequest):
    software = req.software.strip().lower()
    version = req.version.strip()
    platform = req.platform.strip().lower()
    if not (software and version and platform):
        raise HTTPException(400, "参数不完整")

    # 记录选择统计
    with db_cursor() as cur:
        cur.execute(
            "INSERT INTO stats (software, version, platform) VALUES (?,?,?)",
            (software, version, platform),
        )

    # 查缓存
    if not req.force:
        with db_cursor() as cur:
            row = cur.execute(
                "SELECT * FROM plans WHERE software=? AND version=? AND platform=?",
                (software, version, platform),
            ).fetchone()
        if row:
            with db_cursor() as cur:
                cur.execute(
                    "UPDATE plans SET select_count = select_count + 1 WHERE id=?",
                    (row["id"],),
                )
            return PlanResponse(
                id=row["id"], software=software, version=version,
                platform=platform, content=row["content"], cached=True,
            )

    # 生成新方案
    try:
        content = await ai.generate_install_plan(software, version, platform)
    except ai.AIError as exc:
        raise HTTPException(502, str(exc))

    with db_cursor() as cur:
        cur.execute(
            """INSERT INTO plans (software, version, platform, content, select_count)
               VALUES (?,?,?,?,1)
               ON CONFLICT(software, version, platform)
               DO UPDATE SET content=excluded.content,
                             updated_at=datetime('now','localtime'),
                             select_count = plans.select_count + 1""",
            (software, version, platform, content),
        )
        row = cur.execute(
            "SELECT id FROM plans WHERE software=? AND version=? AND platform=?",
            (software, version, platform),
        ).fetchone()

    return PlanResponse(
        id=row["id"], software=software, version=version,
        platform=platform, content=content, cached=False,
    )


@router.post("/feedback")
async def submit_feedback(req: FeedbackRequest):
    if req.kind not in ("valid", "invalid", "text"):
        raise HTTPException(400, "反馈类型不合法")

    with db_cursor() as cur:
        cur.execute(
            """INSERT INTO feedback (plan_id, software, version, platform, kind, message)
               VALUES (?,?,?,?,?,?)""",
            (req.plan_id, req.software, req.version, req.platform, req.kind, req.message),
        )
        if req.plan_id:
            if req.kind == "valid":
                cur.execute(
                    "UPDATE plans SET valid_count = valid_count + 1 WHERE id=?",
                    (req.plan_id,),
                )
            elif req.kind == "invalid":
                cur.execute(
                    "UPDATE plans SET invalid_count = invalid_count + 1 WHERE id=?",
                    (req.plan_id,),
                )
    return {"ok": True}


# ---------------- 管理后台 ----------------

def _check_admin(token: str | None):
    if token != settings.admin_password:
        raise HTTPException(401, "未授权，请先登录")


@router.post("/admin/login")
async def admin_login(req: AdminLoginRequest):
    if req.password != settings.admin_password:
        raise HTTPException(401, "密码错误")
    # 简单起见，直接把密码当 token 返回
    return {"token": settings.admin_password}


@router.get("/admin/plans")
async def admin_list_plans(x_admin_token: str | None = Header(None)):
    _check_admin(x_admin_token)
    with db_cursor() as cur:
        rows = cur.execute(
            "SELECT * FROM plans ORDER BY updated_at DESC"
        ).fetchall()
    return {"items": [dict(r) for r in rows]}


@router.get("/admin/plans/{plan_id}")
async def admin_get_plan(plan_id: int, x_admin_token: str | None = Header(None)):
    _check_admin(x_admin_token)
    with db_cursor() as cur:
        row = cur.execute("SELECT * FROM plans WHERE id=?", (plan_id,)).fetchone()
    if not row:
        raise HTTPException(404, "方案不存在")
    return dict(row)


@router.put("/admin/plans/{plan_id}")
async def admin_update_plan(plan_id: int, req: PlanUpdateRequest,
                            x_admin_token: str | None = Header(None)):
    _check_admin(x_admin_token)
    with db_cursor() as cur:
        cur.execute(
            "UPDATE plans SET content=?, updated_at=datetime('now','localtime') WHERE id=?",
            (req.content, plan_id),
        )
    return {"ok": True}


@router.delete("/admin/plans/{plan_id}")
async def admin_delete_plan(plan_id: int, x_admin_token: str | None = Header(None)):
    _check_admin(x_admin_token)
    with db_cursor() as cur:
        cur.execute("DELETE FROM plans WHERE id=?", (plan_id,))
    return {"ok": True}


@router.post("/admin/plans/{plan_id}/regenerate")
async def admin_regenerate_plan(plan_id: int, x_admin_token: str | None = Header(None)):
    _check_admin(x_admin_token)
    with db_cursor() as cur:
        row = cur.execute("SELECT * FROM plans WHERE id=?", (plan_id,)).fetchone()
    if not row:
        raise HTTPException(404, "方案不存在")
    try:
        content = await ai.generate_install_plan(
            row["software"], row["version"], row["platform"]
        )
    except ai.AIError as exc:
        raise HTTPException(502, str(exc))
    with db_cursor() as cur:
        cur.execute(
            "UPDATE plans SET content=?, updated_at=datetime('now','localtime') WHERE id=?",
            (content, plan_id),
        )
    return {"ok": True, "content": content}


@router.get("/admin/feedback")
async def admin_list_feedback(x_admin_token: str | None = Header(None)):
    _check_admin(x_admin_token)
    with db_cursor() as cur:
        rows = cur.execute(
            "SELECT * FROM feedback ORDER BY created_at DESC"
        ).fetchall()
    return {"items": [dict(r) for r in rows]}


@router.post("/admin/feedback/{fb_id}/handle")
async def admin_handle_feedback(fb_id: int, x_admin_token: str | None = Header(None)):
    _check_admin(x_admin_token)
    with db_cursor() as cur:
        cur.execute("UPDATE feedback SET handled=1 WHERE id=?", (fb_id,))
    return {"ok": True}


@router.get("/admin/stats")
async def admin_stats(x_admin_token: str | None = Header(None)):
    _check_admin(x_admin_token)
    with db_cursor() as cur:
        by_software = cur.execute(
            "SELECT software, COUNT(*) AS cnt FROM stats GROUP BY software ORDER BY cnt DESC"
        ).fetchall()
        by_platform = cur.execute(
            "SELECT platform, COUNT(*) AS cnt FROM stats GROUP BY platform ORDER BY cnt DESC"
        ).fetchall()
        by_version = cur.execute(
            "SELECT software, version, COUNT(*) AS cnt FROM stats "
            "GROUP BY software, version ORDER BY cnt DESC LIMIT 20"
        ).fetchall()
        totals = cur.execute("SELECT COUNT(*) AS c FROM stats").fetchone()
    return {
        "total_selections": totals["c"],
        "by_software": [dict(r) for r in by_software],
        "by_platform": [dict(r) for r in by_platform],
        "by_version": [dict(r) for r in by_version],
    }
