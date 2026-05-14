from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, HttpUrl


class PersonaPayload(BaseModel):
    id: str
    name: str
    triggerWord: str
    loraUrl: Optional[str] = None
    referenceImageUrls: list[str] = Field(default_factory=list)
    style: Optional[str] = None
    gender: Optional[str] = None
    ageRange: Optional[str] = None
    trainingMethod: str


class PreservationOptions(BaseModel):
    strategy: Literal["auto", "ip_adapter", "flux_kontext", "nano_banana"] = "auto"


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
    persona: Optional[PersonaPayload] = None
    preservation: PreservationOptions = Field(default_factory=PreservationOptions)


class TrainRequest(BaseModel):
    personaId: str
    triggerWord: str
    imageUrls: list[str] = Field(min_length=1)
    captions: list[str] = Field(default_factory=list)
    trainingMethod: Literal["FLUX_LORA_LOCAL", "FLUX_LORA_FAL"]
    callbackUrl: HttpUrl


class TrainAccepted(BaseModel):
    accepted: bool
    queuedAt: str


class RenderResult(BaseModel):
    videoUrl: Optional[str] = None
    thumbUrl: Optional[str] = None
    durationMs: Optional[int] = None
    meta: Optional[dict[str, Any]] = None


class RenderAccepted(BaseModel):
    accepted: bool
    provider: str
