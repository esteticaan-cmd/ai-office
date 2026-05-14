"""Flux LoRA training for a persona.

Local mode (FLUX_LORA_LOCAL):
    Drives `ai-toolkit` (https://github.com/ostris/ai-toolkit) on the office GPU.
    Expects `AI_TOOLKIT_DIR` env var pointing at the cloned repo and a Python env
    with its requirements installed. Writes a config yaml, spawns the trainer,
    parses the final loss from logs, uploads the resulting .safetensors to MinIO/S3,
    and returns its URL.

Cloud mode (FLUX_LORA_FAL):
    Uploads the image set to fal.ai's `fal-ai/flux-lora-fast-training` endpoint
    and polls until the LoRA URL is available. Useful when the office GPU is busy
    or for cross-checking quality.

The function is async; CPU/GPU-bound steps are run in a thread executor so they
do not block the FastAPI event loop.
"""
from __future__ import annotations

import asyncio
import logging
import os
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from uuid import uuid4

import httpx

from ..schemas import TrainRequest
from ..storage import upload_to_storage

log = logging.getLogger(__name__)


@dataclass
class TrainingResult:
    lora_url: str
    meta: dict[str, Any]


async def train_persona(req: TrainRequest) -> TrainingResult:
    if req.trainingMethod == "FLUX_LORA_FAL":
        return await _train_fal(req)
    return await _train_local(req)


# ---------------- local (office GPU via ai-toolkit) ----------------

async def _train_local(req: TrainRequest) -> TrainingResult:
    toolkit = os.getenv("AI_TOOLKIT_DIR")
    if not toolkit:
        raise RuntimeError(
            "AI_TOOLKIT_DIR is not set. Install ostris/ai-toolkit on the GPU box "
            "and point AI_TOOLKIT_DIR at its clone."
        )

    workdir = Path(os.getenv("TRAIN_WORKDIR", "/tmp/aioffice-training")) / req.personaId
    images_dir = workdir / "images"
    output_dir = workdir / "output"
    shutil.rmtree(workdir, ignore_errors=True)
    images_dir.mkdir(parents=True, exist_ok=True)
    output_dir.mkdir(parents=True, exist_ok=True)

    # 1. download images + write captions (filename.txt next to filename.jpg as ai-toolkit expects)
    async with httpx.AsyncClient(timeout=60.0) as client:
        for idx, url in enumerate(req.imageUrls):
            resp = await client.get(url)
            resp.raise_for_status()
            ext = _guess_ext(url, resp.headers.get("content-type"))
            base = images_dir / f"img_{idx:03d}"
            base.with_suffix(ext).write_bytes(resp.content)
            caption = req.captions[idx] if idx < len(req.captions) and req.captions[idx] else ""
            text = f"{req.triggerWord} {caption}".strip()
            base.with_suffix(".txt").write_text(text, encoding="utf-8")

    # 2. write ai-toolkit config
    config_path = workdir / "config.yaml"
    config_path.write_text(
        _AI_TOOLKIT_CONFIG.format(
            name=req.personaId,
            trigger=req.triggerWord,
            images_dir=str(images_dir),
            output_dir=str(output_dir),
            steps=int(os.getenv("LORA_STEPS", "1500")),
        ),
        encoding="utf-8",
    )

    # 3. spawn training process — blocking, run in thread
    def _run() -> int:
        proc = subprocess.run(
            ["python", "run.py", str(config_path)],
            cwd=toolkit,
            check=False,
            capture_output=True,
            text=True,
        )
        log.info("ai-toolkit stdout tail:\n%s", proc.stdout[-2000:])
        if proc.returncode != 0:
            log.error("ai-toolkit stderr tail:\n%s", proc.stderr[-2000:])
        return proc.returncode

    rc = await asyncio.to_thread(_run)
    if rc != 0:
        raise RuntimeError(f"ai-toolkit exited {rc}")

    # 4. find the final .safetensors and upload
    candidates = sorted(output_dir.rglob("*.safetensors"), key=lambda p: p.stat().st_mtime)
    if not candidates:
        raise RuntimeError("ai-toolkit produced no .safetensors output")
    lora_path = candidates[-1]
    object_key = f"loras/{req.personaId}/{uuid4().hex}.safetensors"
    lora_url = await upload_to_storage(lora_path, object_key)

    return TrainingResult(
        lora_url=lora_url,
        meta={
            "method": "FLUX_LORA_LOCAL",
            "trigger": req.triggerWord,
            "trainingImages": len(req.imageUrls),
            "localPath": str(lora_path),
        },
    )


# ---------------- cloud fallback (fal.ai) ----------------

async def _train_fal(req: TrainRequest) -> TrainingResult:
    api_key = os.getenv("FAL_API_KEY")
    if not api_key:
        raise RuntimeError("FAL_API_KEY not set for FLUX_LORA_FAL training")

    payload = {
        "images_data_url": req.imageUrls,  # fal accepts a list
        "trigger_word": req.triggerWord,
        "steps": int(os.getenv("LORA_STEPS", "1000")),
        "create_masks": True,
        "is_style": False,
    }
    headers = {"authorization": f"Key {api_key}", "content-type": "application/json"}

    async with httpx.AsyncClient(timeout=600.0) as client:
        sub = await client.post(
            "https://queue.fal.run/fal-ai/flux-lora-fast-training",
            headers=headers,
            json=payload,
        )
        sub.raise_for_status()
        request_id = sub.json()["request_id"]

        for _ in range(120):
            await asyncio.sleep(10)
            poll = await client.get(
                f"https://queue.fal.run/fal-ai/flux-lora-fast-training/requests/{request_id}",
                headers=headers,
            )
            poll.raise_for_status()
            data = poll.json()
            if data.get("status") == "COMPLETED":
                lora_url = data["response"]["diffusers_lora_file"]["url"]
                return TrainingResult(
                    lora_url=lora_url,
                    meta={"method": "FLUX_LORA_FAL", "request_id": request_id, "trigger": req.triggerWord},
                )
            if data.get("status") in {"FAILED", "ERROR"}:
                raise RuntimeError(f"fal training failed: {data}")
    raise TimeoutError("fal training timeout")


_AI_TOOLKIT_CONFIG = """\
---
job: extension
config:
  name: "{name}"
  process:
    - type: 'sd_trainer'
      training_folder: "{output_dir}"
      device: cuda:0
      trigger_word: "{trigger}"
      network:
        type: lora
        linear: 32
        linear_alpha: 32
      save:
        dtype: float16
        save_every: 250
        max_step_saves_to_keep: 4
      datasets:
        - folder_path: "{images_dir}"
          caption_ext: txt
          caption_dropout_rate: 0.05
          shuffle_tokens: false
          cache_latents_to_disk: true
          resolution: [512, 768, 1024]
      train:
        batch_size: 1
        steps: {steps}
        gradient_accumulation_steps: 1
        train_unet: true
        train_text_encoder: false
        gradient_checkpointing: true
        noise_scheduler: flowmatch
        optimizer: adamw8bit
        lr: 1e-4
        ema_config:
          use_ema: true
          ema_decay: 0.99
        dtype: bf16
      model:
        name_or_path: "black-forest-labs/FLUX.1-dev"
        is_flux: true
        quantize: true
      sample:
        sampler: flowmatch
        sample_every: 250
        width: 1024
        height: 1024
        prompts:
          - "{trigger} portrait, natural light, vertical 9:16"
        seed: 42
        walk_seed: true
        guidance_scale: 4
        sample_steps: 20
"""


def _guess_ext(url: str, content_type: str | None) -> str:
    if content_type:
        if "jpeg" in content_type or "jpg" in content_type:
            return ".jpg"
        if "png" in content_type:
            return ".png"
        if "webp" in content_type:
            return ".webp"
    lower = url.lower()
    for ext in (".jpg", ".jpeg", ".png", ".webp"):
        if lower.endswith(ext):
            return ext if ext != ".jpeg" else ".jpg"
    return ".jpg"
