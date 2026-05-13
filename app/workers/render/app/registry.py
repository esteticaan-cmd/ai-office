"""Provider selection. Order: explicit override → format-based → fallback stub."""
from __future__ import annotations

import os

from .providers.base import Provider
from .providers.stub import StubProvider
from .providers.kling import KlingProvider
from .providers.comfyui import ComfyUIProvider
from .schemas import RenderRequest


def pick_provider(req: RenderRequest) -> Provider:
    override = os.getenv("FORCE_PROVIDER")
    if override:
        return _by_name(override)

    if req.format in {"TESTIMONIAL", "UGC_SELFIE"} and os.getenv("COMFYUI_URL"):
        return ComfyUIProvider()
    if os.getenv("KLING_API_KEY"):
        return KlingProvider()
    return StubProvider()


def _by_name(name: str) -> Provider:
    return {
        "stub": StubProvider(),
        "kling": KlingProvider(),
        "comfyui": ComfyUIProvider(),
    }.get(name, StubProvider())
