import { Injectable, Logger } from '@nestjs/common';

export interface TrainPayload {
  personaId: string;
  triggerWord: string;
  imageUrls: string[];
  captions?: string[];
  trainingMethod: 'FLUX_LORA_LOCAL' | 'FLUX_LORA_FAL';
  callbackUrl: string;
}

@Injectable()
export class TrainerClient {
  private readonly log = new Logger(TrainerClient.name);
  private readonly base = process.env.RENDER_WORKER_URL ?? 'http://localhost:8001';

  async startTraining(payload: TrainPayload): Promise<{ accepted: boolean; queuedAt?: string }> {
    try {
      const res = await fetch(`${this.base}/train`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        this.log.warn(`trainer rejected ${payload.personaId}: ${res.status}`);
        return { accepted: false };
      }
      return await res.json();
    } catch (e: any) {
      this.log.error(`trainer unreachable: ${e?.message ?? e}`);
      return { accepted: false };
    }
  }
}
