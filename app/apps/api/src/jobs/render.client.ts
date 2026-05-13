import { Injectable, Logger } from '@nestjs/common';

export interface RenderRequest {
  variantId: string;
  productTitle: string;
  productImageUrl?: string;
  hook: string;
  body: string;
  cta?: string;
  format: string;
  duration: number;
  voiceTag?: string;
  callbackUrl: string;
}

@Injectable()
export class RenderClient {
  private readonly log = new Logger(RenderClient.name);
  private readonly base = process.env.RENDER_WORKER_URL ?? 'http://localhost:8001';

  async submit(req: RenderRequest): Promise<{ accepted: boolean; provider?: string }> {
    try {
      const res = await fetch(`${this.base}/render`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(req),
      });
      if (!res.ok) {
        this.log.warn(`worker rejected variant ${req.variantId}: ${res.status}`);
        return { accepted: false };
      }
      return await res.json();
    } catch (e: any) {
      this.log.error(`worker unreachable: ${e?.message ?? e}`);
      return { accepted: false };
    }
  }
}
