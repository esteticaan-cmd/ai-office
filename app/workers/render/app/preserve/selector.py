"""Selects a product-preservation backend based on the requested strategy and
which API keys/services are configured."""
from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import Optional

from ..schemas import RenderRequest
from . import flux_kontext as flux_kontext_backend
from . import ip_adapter as ip_adapter_backend
from . import nano_banana as nano_banana_backend

log = logging.getLogger(__name__)


async def compose_reference_frame(
    req: RenderRequest,
    prompt: str,
    out_dir: Path,
) -> tuple[Path, str]:
    """Returns (path_to_image, backend_name)."""
    strategy = req.preservation.strategy

    if strategy == "auto":
        strategy = _auto_pick(req)
        log.info("preservation auto-picked: %s", strategy)

    if strategy == "nano_banana":
        return await nano_banana_backend.compose(req, prompt, out_dir), "nano_banana"
    if strategy == "flux_kontext":
        return await flux_kontext_backend.compose(req, prompt, out_dir), "flux_kontext"
    return await ip_adapter_backend.compose(req, prompt, out_dir), "ip_adapter"


def _auto_pick(req: RenderRequest) -> str:
    # Heuristic:
    #   - If Gemini key is set and format wants polish (cinematic / hero shots) → nano_banana
    #   - Else if Fal key is set → flux_kontext (still strong)
    #   - Else local IP-Adapter via ComfyUI
    polished_formats = {"PRODUCT_DEMO", "BEFORE_AFTER", "PROBLEM_SOLUTION"}
    if os.getenv("GEMINI_API_KEY") and req.format in polished_formats:
        return "nano_banana"
    if os.getenv("FAL_API_KEY"):
        return "flux_kontext"
    return "ip_adapter"
