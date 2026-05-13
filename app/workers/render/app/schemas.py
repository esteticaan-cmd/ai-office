from __future__ import annotations

from typing import Any, Optional

from pydantic import BaseModel, Field, HttpUrl


class RenderRequest(BaseModel):
    variantId: str
    productTitle: str
    productImageUrl: Optional[HttpUrl] = None
    hook: str
    body: str
    cta: Optional[str] = None
    format: str
    duration: int = Field(ge=5, le=120)
    voiceTag: Optional[str] = None
    callbackUrl: HttpUrl


class RenderResult(BaseModel):
    videoUrl: Optional[str] = None
    thumbUrl: Optional[str] = None
    durationMs: Optional[int] = None
    meta: Optional[dict[str, Any]] = None


class RenderAccepted(BaseModel):
    accepted: bool
    provider: str
