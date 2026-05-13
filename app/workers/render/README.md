# Render Worker

Python FastAPI service that takes a script + product photo and produces a vertical UGC video.

## Providers

The worker picks a provider per request based on the script format and env config:

- `stub` — generates a static placeholder MP4 (no GPU, no API). Default when no keys are configured.
- `comfyui` — talks to a local ComfyUI server (office GPU). Used for image variants and image-to-video via LTX / Wan / CogVideoX nodes.
- `kling` — Kling AI image-to-video HTTP API. Best for product-in-scene 5-10s clips.
- `veo` — Google Veo 3 via Vertex / Fal. Highest quality, highest cost.
- `liveportrait` — local talking-head pipeline for TESTIMONIAL/UGC_SELFIE formats.

Add a provider by dropping a module in `app/providers/` that exposes `async def render(req: RenderRequest) -> RenderResult`.

## Run

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```
