"""ComfyUI provider stub.

Submits a JSON workflow to a local ComfyUI server. The actual workflow JSON is project-specific
(IP-Adapter + LTX-Video or Wan2.1 for image-to-video). Implement once the office workflow is fixed.
"""
from __future__ import annotations

import os

from ..schemas import RenderRequest, RenderResult


class ComfyUIProvider:
    name = "comfyui"

    async def render(self, req: RenderRequest) -> RenderResult:
        base = os.getenv("COMFYUI_URL", "http://localhost:8188")
        # TODO: load workflow from workflows/<format>.json, fill in product image and prompt,
        # POST /prompt, poll /history/<prompt_id>, download output.
        raise NotImplementedError(
            f"ComfyUI provider not yet wired up. base={base} variant={req.variantId}"
        )
