# Architecture

## Pipeline (1 product → N UGC videos)

```
                      ┌─────────────────────────────────────────────┐
                      │             Web (Next.js 15)                │
                      │  /signup  /dashboard  /products/:id  /jobs  │
                      └──────────────────┬──────────────────────────┘
                                         │ JWT
                                         ▼
                      ┌─────────────────────────────────────────────┐
                      │              API (NestJS + Prisma)          │
                      │                                             │
                      │  auth ─ brands ─ products ─ scripts ─ jobs  │
                      │                          │                  │
                      │                          ▼                  │
                      │             LlmService (OpenAI/Claude)      │
                      │             HookLibraryService (RU, 30+)    │
                      │                                             │
                      │     RenderClient ────────────────┐          │
                      └─────────────────────────────│────┘          │
                                                    ▼               │
                      ┌─────────────────────────────────────────────┐
                      │           Render worker (Python + FastAPI)  │
                      │   providers: stub │ kling │ comfyui │ veo   │
                      │   → uploads to S3/MinIO → POST callback     │
                      └─────────────────────────────────────────────┘
                                         │
                                         ▼
                      ┌─────────────────────────────────────────────┐
                      │     Storage (MinIO dev / S3 prod)           │
                      └─────────────────────────────────────────────┘
```

## Data flow for one job

1. Brand creates a **Product** (title, description, photo).
2. Brand creates one or more **PersonaModel**s (AI actors). Each persona is trained once via Flux LoRA on the office GPU; the resulting `.safetensors` lives in MinIO and is reused in every future video.
3. UI calls `POST /products/:id/scripts/generate` (optionally with `personaModelId`) → API picks N hooks × M formats from `prompts/viral-hooks.ru.json`, calls LLM, persists `Script` rows tagged with the persona.
4. User selects scripts → `POST /jobs` (optionally with `personaModelId`) creates a **Job** with N **Variant**s in `QUEUED`.
5. For each variant API posts a `RenderRequest` to the Python worker. The request includes the product photo URL **and** the persona's `loraUrl` + `triggerWord` + a handful of reference images.
6. Worker per variant:
   a. **Compose reference frame** — `preserve.compose_reference_frame()` picks Nano Banana / Flux Kontext / local IP-Adapter based on env keys. The output is a single 9:16 image where the product is pixel-locked and the persona is present.
   b. Uploads the frame to MinIO.
   c. Image-to-video provider (Kling / Veo / Higgsfield Soul) takes that frame as the first frame and produces a 5–10s clip.
   d. POSTs `videoUrl` + `meta` back to `/api/jobs/callback`. Variant flips to `READY`. When all finish, Job → `DONE`.

## Consistency model

**Product (pixel-locked):** the user-supplied product photo is never re-generated. It enters the reference-frame composer as a *do-not-modify* layer. Three backends, picked automatically:

| Backend | Where | Pick when |
|---|---|---|
| `nano_banana` | Gemini 2.5 Flash Image API | `GEMINI_API_KEY` set, format wants editorial polish |
| `flux_kontext` | fal.ai Flux Pro Kontext | `FAL_API_KEY` set, general fallback |
| `ip_adapter` | local ComfyUI on office GPU | always available when COMFYUI_URL is set |

**Persona (consistent face):** every brand has a library of AI actors. Each actor is trained once via `POST /personas/:id/train`, which fans out to the worker's `/train` endpoint. The trainer:

1. Downloads the 15–30 training images from MinIO/URLs.
2. Writes an ai-toolkit YAML config tied to the persona's unique `triggerWord`.
3. Spawns `python run.py config.yaml` in `AI_TOOLKIT_DIR`.
4. Uploads the produced `.safetensors` LoRA to MinIO and calls back the API with the URL.
5. Persona status flips `TRAINING` → `READY`. From that moment any product × any script × this persona produces a video with the same face.

Cloud fallback (`FLUX_LORA_FAL`) is available if the office GPU is busy.

## Why this stack

- **NestJS + Prisma** — same shape as `atome-studio` (familiar to the team), strong DTO validation, easy to add WebSocket later.
- **Next.js 15** — App Router gives both marketing-quality public pages and fast dashboard. Single deploy target.
- **Python worker** — ML/Comfy ecosystem lives in Python. Keeping it isolated means we can run it on the office GPU box via a Cloudflare/tailscale tunnel.
- **MinIO** in dev → S3 in prod, same SDK.
- **Hybrid providers** by design: open-source ComfyUI/LivePortrait for cheap drafts; Kling/Veo APIs for finals.

## Multi-tenancy

Tenant = `Brand`. Every protected endpoint resolves `brandId` from the JWT and scopes queries. No cross-tenant leakage by construction.

## What's stubbed today

- `StubProvider` returns public sample MP4s so the full UI loop is testable without paid API keys.
- `ComfyUIProvider` (legacy) and `preserve/ip_adapter.py` raise `NotImplementedError` — the ComfyUI workflow JSON is project-specific and lives on the office GPU box. The selector automatically falls back to flux_kontext / nano_banana when their keys are set.
- No queue (BullMQ) yet — render fan-out is direct from API to worker. Move to BullMQ when concurrency > 10 jobs.
- No object upload from web yet — `Asset.url` and `PersonaImage.url` are provided as URL strings (drop-in S3 presign endpoint is the next step).
- LoRA training requires the worker to run on the actual GPU box with `ostris/ai-toolkit` installed and `AI_TOOLKIT_DIR` set. In dev without a GPU, set `FAL_API_KEY` and create personas with `trainingMethod=FLUX_LORA_FAL` to fully exercise the flow.
