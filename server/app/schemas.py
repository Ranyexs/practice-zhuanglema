"""Pydantic 请求/响应模型。"""
from __future__ import annotations

from typing import Optional

from pydantic import BaseModel


class ExtractRequest(BaseModel):
    query: str


class ExtractResponse(BaseModel):
    software: str
    display_name: str
    matched_preset: bool = False


class VersionsRequest(BaseModel):
    software: str
    platform: Optional[str] = None


class VersionsResponse(BaseModel):
    software: str
    versions: list[str]
    latest: Optional[str] = None
    source: str


class GeneratePlanRequest(BaseModel):
    software: str
    version: str
    platform: str  # windows / macos / linux
    force: bool = False  # 强制重新生成，忽略缓存


class PlanResponse(BaseModel):
    id: int
    software: str
    version: str
    platform: str
    content: str
    cached: bool = False


class FeedbackRequest(BaseModel):
    plan_id: Optional[int] = None
    software: Optional[str] = None
    version: Optional[str] = None
    platform: Optional[str] = None
    kind: str  # valid / invalid / text
    message: Optional[str] = None


class AdminLoginRequest(BaseModel):
    password: str


class PlanUpdateRequest(BaseModel):
    content: str
