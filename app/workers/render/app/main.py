"""FastAPI entry-point for the render worker."""
from __future__ import annotations

import asyncio
import logging
import os

import httpx
from fastapi import BackgroundTasks, FastAPI

from .schemas import RenderRequest, RenderAccepted
from .registry import pick_provider

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s · %(message)s")
log = logging.getLogger("render-worker")

app = FastAPI(title="ai-office-render", version="0.1.0")


@app.get("/health")
async def health():
    return {"ok": True, "service": "ai-office-render"}


@app.post("/render", response_model=RenderAccepted)
async def render(req: RenderRequest, tasks: BackgroundTasks) -> RenderAccepted:
    provider = pick_provider(req)
    log.info("accepted variant=%s provider=%s", req.variantId, provider.name)
    tasks.add_task(_process, req, provider)
    return RenderAccepted(accepted=True, provider=provider.name)


async def _process(req: RenderRequest, provider) -> None:
    try:
        result = await provider.render(req)
        payload = {
            "variantId": req.variantId,
            "videoUrl": result.videoUrl,
            "thumbUrl": result.thumbUrl,
            "durationMs": result.durationMs,
            "meta": result.meta,
        }
    except Exception as exc:  # noqa: BLE001
        log.exception("provider failed for variant=%s", req.variantId)
        payload = {"variantId": req.variantId, "error": str(exc)}

    timeout = httpx.Timeout(15.0, connect=5.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        for attempt in range(4):
            try:
                r = await client.post(req.callbackUrl, json=payload)
                r.raise_for_status()
                return
            except Exception as exc:  # noqa: BLE001
                log.warning("callback failed (attempt %s): %s", attempt + 1, exc)
                await asyncio.sleep(2 ** attempt)
    log.error("callback exhausted retries for variant=%s", req.variantId)
