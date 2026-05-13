"""Stub provider: returns a deterministic public sample mp4. Useful for end-to-end smoke."""
from __future__ import annotations

import asyncio
import random

from ..schemas import RenderRequest, RenderResult


SAMPLE_VIDEOS = [
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
]


class StubProvider:
    name = "stub"

    async def render(self, req: RenderRequest) -> RenderResult:
        await asyncio.sleep(2)
        url = random.choice(SAMPLE_VIDEOS)
        return RenderResult(
            videoUrl=url,
            thumbUrl=None,
            durationMs=req.duration * 1000,
            meta={"stub": True, "format": req.format, "hook": req.hook[:80]},
        )
