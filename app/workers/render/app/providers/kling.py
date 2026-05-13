"""Kling AI image-to-video provider. Best for product-in-scene 5-10s shorts.

Docs: https://docs.kling.com/  (image2video endpoint)
"""
from __future__ import annotations

import asyncio
import os
from typing import Any

import httpx

from ..schemas import RenderRequest, RenderResult


class KlingProvider:
    name = "kling"
    _base = os.getenv("KLING_BASE_URL", "https://api.kling.com/v1")

    async def render(self, req: RenderRequest) -> RenderResult:
        api_key = os.getenv("KLING_API_KEY")
        if not api_key:
            raise RuntimeError("KLING_API_KEY not set")

        prompt = self._build_prompt(req)
        payload: dict[str, Any] = {
            "model": "kling-v1.6",
            "mode": "std",
            "duration": min(max(req.duration, 5), 10),
            "aspect_ratio": "9:16",
            "prompt": prompt,
        }
        if req.productImageUrl:
            payload["image"] = str(req.productImageUrl)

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
                        meta={"task_id": task_id, "model": payload["model"]},
                    )
                if status == "failed":
                    raise RuntimeError(f"Kling failed: {data.get('task_status_msg')}")

        raise TimeoutError("Kling poll timeout")

    def _build_prompt(self, req: RenderRequest) -> str:
        return (
            f"UGC-style vertical short. Format: {req.format}. "
            f"Product: {req.productTitle}. "
            f"Hook on screen: {req.hook}. "
            f"Action: {req.body}. "
            "Natural lighting, handheld camera, real-person feel, vertical 9:16, social-media aesthetic."
        )
