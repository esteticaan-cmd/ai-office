"""Kling AI image-to-video provider, fed by a persona+product reference frame
produced by `preserve.compose_reference_frame`. The persona's face and the
product stay locked across the resulting 5-10s clip.
"""
from __future__ import annotations

import asyncio
import logging
import os
import tempfile
from pathlib import Path
from typing import Any

import httpx

from ..preserve import compose_reference_frame
from ..schemas import RenderRequest, RenderResult
from ..storage import upload_to_storage

log = logging.getLogger(__name__)


class KlingProvider:
    name = "kling"
    _base = os.getenv("KLING_BASE_URL", "https://api.kling.com/v1")

    async def render(self, req: RenderRequest) -> RenderResult:
        api_key = os.getenv("KLING_API_KEY")
        if not api_key:
            raise RuntimeError("KLING_API_KEY not set")

        # 1. Build a reference frame where persona + product are already in scene
        #    and pixel-locked. This frame becomes Kling's first frame.
        scene_prompt = self._scene_prompt(req)
        meta: dict[str, Any] = {"hook": req.hook[:200], "format": req.format}

        ref_frame_url: str | None = None
        used_preservation = "none"
        with tempfile.TemporaryDirectory() as tmp:
            try:
                frame_path, used_preservation = await compose_reference_frame(
                    req, scene_prompt, Path(tmp)
                )
                meta["preservation"] = used_preservation
                ref_frame_url = await upload_to_storage(
                    frame_path, f"frames/{req.variantId}.png"
                )
            except Exception as exc:  # noqa: BLE001
                log.warning("preservation step failed (%s); falling back to product photo as Kling input", exc)
                meta["preservation_error"] = str(exc)

        # 2. Image-to-video on Kling, using the composed frame (or product photo as fallback)
        image_url = ref_frame_url or (str(req.productImageUrl) if req.productImageUrl else None)
        if not image_url:
            raise RuntimeError("Kling needs an input image (either reference frame or product photo)")

        payload = {
            "model": os.getenv("KLING_MODEL", "kling-v1.6"),
            "mode": "std",
            "duration": min(max(req.duration, 5), 10),
            "aspect_ratio": "9:16",
            "image": image_url,
            "prompt": self._motion_prompt(req),
        }

        async with httpx.AsyncClient(timeout=60.0) as client:
            create = await client.post(
                f"{self._base}/videos/image2video",
                headers={"authorization": f"Bearer {api_key}"},
                json=payload,
            )
            create.raise_for_status()
            task_id = create.json()["data"]["task_id"]

            for _ in range(60):
                await asyncio.sleep(5)
                poll = await client.get(
                    f"{self._base}/videos/image2video/{task_id}",
                    headers={"authorization": f"Bearer {api_key}"},
                )
                poll.raise_for_status()
                data = poll.json()["data"]
                status = data.get("task_status")
                if status == "succeed":
                    video_url = data["task_result"]["videos"][0]["url"]
                    return RenderResult(
                        videoUrl=video_url,
                        durationMs=payload["duration"] * 1000,
                        meta={**meta, "task_id": task_id, "model": payload["model"]},
                    )
                if status == "failed":
                    raise RuntimeError(f"Kling failed: {data.get('task_status_msg')}")

        raise TimeoutError("Kling poll timeout")

    def _scene_prompt(self, req: RenderRequest) -> str:
        persona = req.persona
        who = f"{persona.name} ({persona.style or 'natural'})" if persona else "a real person"
        return (
            f"{who} interacting with the product. Format: {req.format}. "
            f"The visible action follows: {req.body[:240]}."
        )

    def _motion_prompt(self, req: RenderRequest) -> str:
        return (
            f"UGC vertical short, 9:16. {req.body[:200]} "
            f"Natural handheld camera, soft motion. Subject and product remain stable, no morphing."
        )
