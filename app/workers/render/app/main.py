"""FastAPI entry-point for the render worker."""
from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone

import httpx
from fastapi import BackgroundTasks, FastAPI

from .schemas import RenderAccepted, RenderRequest, TrainAccepted, TrainRequest
from .registry import pick_provider
from .training.flux_lora import train_persona

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s · %(message)s")
log = logging.getLogger("render-worker")

app = FastAPI(title="ai-office-render", version="0.2.0")


@app.get("/health")
async def health():
    return {"ok": True, "service": "ai-office-render", "version": "0.2.0"}


@app.post("/render", response_model=RenderAccepted)
async def render(req: RenderRequest, tasks: BackgroundTasks) -> RenderAccepted:
    provider = pick_provider(req)
    log.info(
        "accepted variant=%s provider=%s persona=%s preservation=%s",
        req.variantId,
        provider.name,
        req.persona.name if req.persona else "none",
        req.preservation.strategy,
    )
    tasks.add_task(_process_render, req, provider)
    return RenderAccepted(accepted=True, provider=provider.name)


@app.post("/train", response_model=TrainAccepted)
async def train(req: TrainRequest, tasks: BackgroundTasks) -> TrainAccepted:
    log.info("accepted training for persona=%s method=%s images=%d",
             req.personaId, req.trainingMethod, len(req.imageUrls))
    tasks.add_task(_process_training, req)
    return TrainAccepted(accepted=True, queuedAt=datetime.now(timezone.utc).isoformat())


async def _process_render(req: RenderRequest, provider) -> None:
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
    await _post_callback(str(req.callbackUrl), payload)


async def _process_training(req: TrainRequest) -> None:
    try:
        result = await train_persona(req)
        payload = {"personaId": req.personaId, "loraUrl": result.lora_url, "meta": result.meta}
    except Exception as exc:  # noqa: BLE001
        log.exception("training failed for persona=%s", req.personaId)
        payload = {"personaId": req.personaId, "error": str(exc)}
    await _post_callback(str(req.callbackUrl), payload)


async def _post_callback(url: str, payload: dict) -> None:
    timeout = httpx.Timeout(15.0, connect=5.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        for attempt in range(4):
            try:
                r = await client.post(url, json=payload)
                r.raise_for_status()
                return
            except Exception as exc:  # noqa: BLE001
                log.warning("callback failed (attempt %s): %s", attempt + 1, exc)
                await asyncio.sleep(2 ** attempt)
    log.error("callback exhausted retries: %s", url)
