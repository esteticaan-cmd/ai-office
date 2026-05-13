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
2. UI calls `POST /products/:id/scripts/generate` → API picks N hooks × M formats from `prompts/viral-hooks.ru.json`, calls LLM, persists `Script` rows.
3. User selects scripts → `POST /jobs` creates a **Job** with N **Variant**s in `QUEUED`.
4. For each variant API posts a `RenderRequest` to the Python worker.
5. Worker picks a provider (Kling/ComfyUI/stub) based on format and env config.
6. When done, worker calls `POST /api/jobs/callback` with the video URL. Variant flips to `READY`. When all variants finish, Job → `DONE`.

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
- `ComfyUIProvider` raises `NotImplementedError` — the workflow JSON is project-specific and lives on the office GPU box.
- No queue (BullMQ) yet — render fan-out is direct from API to worker. Move to BullMQ when concurrency > 10 jobs.
- No object upload from web yet — `Asset.url` is provided as a string (drop-in S3 presign endpoint is the next step).
