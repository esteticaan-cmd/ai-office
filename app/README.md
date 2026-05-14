# AI-Office · UGC Factory

UGC content factory for marketplace sellers (Wildberries, Ozon). One product photo → dozens of viral-hook UGC videos for brand pages and ads.

## Architecture

```
app/
├── apps/
│   ├── web/        Next.js 15 dashboard (brand owner UI)
│   └── api/        NestJS + Prisma (REST + WebSocket)
├── workers/
│   └── render/     Python FastAPI worker → ComfyUI + Kling/Veo APIs
├── packages/
│   └── shared/     Shared TypeScript types and DTOs
├── prompts/        Viral hook library (RU, WB/Ozon-tuned)
└── infra/
    ├── prisma/     Schema + migrations
    └── docker/     docker-compose for dev (Postgres, Redis, MinIO)
```

## Pipeline

```
Product photo + description         AI-actor (one face for the brand)
    ↓                                       ↓
                                  Flux LoRA training (ai-toolkit, 15-30 min)
                                            ↓
LLM script generator                  persona.lora ready
(hook library × formats)
    ↓
        ╭─────────────────────────────────────────────╮
        │  Reference-frame composer                   │
        │  - product pixel-locked (Nano Banana /      │
        │    Flux Kontext / IP-Adapter)               │
        │  - persona face via LoRA trigger            │
        ╰────────────────────┬────────────────────────╯
                             ↓
                Image-to-video (Kling / Veo / Higgsfield)
                             ↓
                  Variant gallery → publish
```

## Quick start

```bash
# 1. Bring up infra
pnpm infra:up

# 2. Install deps
pnpm install
(cd workers/render && pip install -r requirements.txt)

# 3. Run migrations
cp .env.example .env
pnpm db:migrate

# 4. Run all services
pnpm dev
```

Web: http://localhost:3000 · API: http://localhost:3001 · Worker: http://localhost:8001

## Status

MVP scaffold. Working slice: product upload → LLM script generation.
Next: ComfyUI image variants, Kling image-to-video, brand gallery, Postiz publish.
