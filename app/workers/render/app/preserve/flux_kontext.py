"""Flux Kontext via fal.ai. Instruction-edit on a product photo with persona ref."""
from __future__ import annotations

import asyncio
import logging
import os
import uuid
from pathlib import Path

import httpx

from ..schemas import RenderRequest

log = logging.getLogger(__name__)


async def compose(req: RenderRequest, prompt: str, out_dir: Path) -> Path:
    api_key = os.getenv("FAL_API_KEY")
    if not api_key:
        raise RuntimeError("FAL_API_KEY not set for flux_kontext backend")
    if not req.productImageUrl:
        raise RuntimeError("flux_kontext requires productImageUrl")

    persona_ref = req.persona.referenceImageUrls[0] if req.persona and req.persona.referenceImageUrls else None
    image_urls = [str(req.productImageUrl)] + ([persona_ref] if persona_ref else [])

    instruction = _build_instruction(req, prompt)

    headers = {"authorization": f"Key {api_key}", "content-type": "application/json"}

    # Use the multi-image-edit endpoint when we have a persona reference.
    endpoint = (
        "fal-ai/flux-pro/kontext/multi" if persona_ref else "fal-ai/flux-pro/kontext"
    )

    async with httpx.AsyncClient(timeout=180.0) as client:
        submit = await client.post(
            f"https://queue.fal.run/{endpoint}",
            headers=headers,
            json={
                "prompt": instruction,
                "image_urls" if persona_ref else "image_url": image_urls if persona_ref else image_urls[0],
                "guidance_scale": 3.5,
                "num_images": 1,
                "output_format": "png",
                "aspect_ratio": "9:16",
            },
        )
        submit.raise_for_status()
        request_id = submit.json()["request_id"]

        for _ in range(60):
            await asyncio.sleep(3)
            poll = await client.get(
                f"https://queue.fal.run/{endpoint}/requests/{request_id}",
                headers=headers,
            )
            poll.raise_for_status()
            data = poll.json()
            if data.get("status") == "COMPLETED":
                image_url = data["response"]["images"][0]["url"]
                bytes_resp = await client.get(image_url)
                bytes_resp.raise_for_status()
                out_path = out_dir / f"frame_{uuid.uuid4().hex}.png"
                out_path.parent.mkdir(parents=True, exist_ok=True)
                out_path.write_bytes(bytes_resp.content)
                return out_path
            if data.get("status") in {"FAILED", "ERROR"}:
                raise RuntimeError(f"flux kontext failed: {data}")

    raise TimeoutError("flux kontext poll timeout")


def _build_instruction(req: RenderRequest, scene: str) -> str:
    persona = req.persona
    persona_clause = ""
    if persona and persona.referenceImageUrls:
        persona_clause = (
            f" The person should match the second reference image. "
            f"Style: {persona.style or 'natural'}, age range: {persona.ageRange or 'adult'}."
        )
    return (
        "Edit the scene around the product so it shows: " + scene + ". "
        "The product itself must remain pixel-identical — same packaging, same logo, same label text, same colors, same shape." +
        persona_clause +
        " 9:16 vertical, natural lighting, UGC handheld feel, photorealistic."
    )
