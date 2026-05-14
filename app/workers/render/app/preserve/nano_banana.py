"""Product-preserving scene composition via Google's Gemini 2.5 Flash Image
("Nano Banana"). Strongest at keeping the product pixel-locked while changing
the scene around it. Takes the product photo + (optional) persona reference
and an instruction, returns one image.
"""
from __future__ import annotations

import logging
import os
import uuid
from io import BytesIO
from pathlib import Path

import httpx

from ..schemas import RenderRequest

log = logging.getLogger(__name__)

_MODEL = "gemini-2.5-flash-image"


async def compose(req: RenderRequest, prompt: str, out_dir: Path) -> Path:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY not set for nano_banana backend")
    if not req.productImageUrl:
        raise RuntimeError("nano_banana requires productImageUrl")

    # Lazy import so worker boots without google-genai installed in stub mode
    from google import genai  # type: ignore
    from google.genai import types  # type: ignore

    client = genai.Client(api_key=api_key)

    parts: list = [types.Part.from_text(_build_instruction(req, prompt))]
    parts.append(await _fetch_part(str(req.productImageUrl), "product"))
    if req.persona and req.persona.referenceImageUrls:
        parts.append(await _fetch_part(req.persona.referenceImageUrls[0], "persona"))

    def _run():
        return client.models.generate_content(
            model=_MODEL,
            contents=[types.Content(parts=parts, role="user")],
            config=types.GenerateContentConfig(response_modalities=["image", "text"]),
        )

    import asyncio
    response = await asyncio.to_thread(_run)
    image_bytes = _extract_image(response)

    out_path = out_dir / f"frame_{uuid.uuid4().hex}.png"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(image_bytes)
    return out_path


def _build_instruction(req: RenderRequest, scene: str) -> str:
    persona = req.persona
    persona_clause = ""
    if persona:
        persona_clause = (
            f" The person in the frame is {persona.name} "
            f"({persona.ageRange or 'adult'}, {persona.gender or ''}, {persona.style or 'natural'}). "
            "Keep their face consistent with the reference photo provided."
        )
    return (
        "Generate a single photorealistic vertical 9:16 frame for a social-media UGC ad. "
        "The product shown in the reference image must appear in the new frame UNCHANGED — "
        "exact same packaging, exact same label, exact same colors, exact same shape. "
        "Do not redraw the product, do not stylize it.{persona_clause} "
        "Scene to depict: {scene}. "
        "Natural lighting, handheld phone camera feel, real-life UGC aesthetic."
    ).format(persona_clause=persona_clause, scene=scene)


async def _fetch_part(url: str, role: str):
    from google.genai import types  # type: ignore
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.get(url)
        resp.raise_for_status()
    mime = resp.headers.get("content-type", "image/jpeg")
    return types.Part.from_bytes(data=resp.content, mime_type=mime)


def _extract_image(response) -> bytes:
    for cand in response.candidates or []:
        for part in cand.content.parts or []:
            inline = getattr(part, "inline_data", None)
            if inline and inline.data:
                return inline.data
    raise RuntimeError("Nano Banana returned no image data")
