"""IP-Adapter on local ComfyUI for product preservation + persona LoRA.

Workflow plan (to be filled in workflows/scene_with_persona.json on the office GPU box):

    [LoadImage product] ──┐
                          ├─→ [IPAdapterApply product image, weight=0.8]
    [LoadCheckpoint Flux] ┤
    [LoraLoader persona.lora_url, weight=0.85] ──┐
                                                 ├─→ [Sampler] → [VAEDecode] → [SaveImage]
    [CLIPTextEncode prompt with trigger word] ───┘

This stub raises NotImplementedError until the workflow JSON is in place; the
selector falls back to flux_kontext or nano_banana if those env keys are set.
"""
from __future__ import annotations

import logging
import os
from pathlib import Path

from ..schemas import RenderRequest

log = logging.getLogger(__name__)


async def compose(req: RenderRequest, prompt: str, out_dir: Path) -> Path:
    base = os.getenv("COMFYUI_URL")
    if not base:
        raise RuntimeError("COMFYUI_URL not set for ip_adapter backend")
    # TODO: load workflows/scene_with_persona.json, fill placeholders for
    #   - product image URL
    #   - LoRA URL (req.persona.loraUrl) + trigger word
    #   - scene prompt
    # POST /prompt, poll /history/<id>, download output to out_dir.
    raise NotImplementedError(
        f"ComfyUI ip_adapter workflow not wired yet. base={base} variant={req.variantId}"
    )
