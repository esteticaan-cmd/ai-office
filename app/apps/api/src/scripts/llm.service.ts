import { Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import type { Product, PersonaModel } from '@prisma/client';
import { Hook, FormatSpec, HookLibrary } from './hook-library.service';

export interface GeneratedScript {
  format: string;
  hookType: string;
  hook: string;
  body: string;
  cta?: string;
  duration: number;
  voiceTag?: string;
}

@Injectable()
export class LlmService {
  private readonly log = new Logger(LlmService.name);
  private readonly client: OpenAI | null;
  private readonly model: string;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    this.model = process.env.LLM_MODEL ?? 'gpt-4o-mini';
    this.client = apiKey ? new OpenAI({ apiKey }) : null;
    if (!this.client) {
      this.log.warn('OPENAI_API_KEY not set — using stub generator (deterministic placeholder output).');
    }
  }

  async generateScripts(args: {
    product: Product;
    brandVoice?: string | null;
    persona?: PersonaModel | null;
    hooks: Hook[];
    formats: FormatSpec[];
    library: HookLibrary;
    count: number;
  }): Promise<GeneratedScript[]> {
    if (!this.client) return this.stub(args);

    const sys = this.systemPrompt(args.library);
    const user = this.userPrompt(args);

    const completion = await this.client.chat.completions.create({
      model: this.model,
      response_format: { type: 'json_object' },
      temperature: 0.9,
      messages: [
        { role: 'system', content: sys },
        { role: 'user', content: user },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? '{}';
    let parsed: { scripts?: GeneratedScript[] };
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      this.log.error(`LLM returned invalid JSON: ${raw.slice(0, 200)}`);
      throw new Error('LLM returned invalid JSON');
    }
    return (parsed.scripts ?? []).slice(0, args.count);
  }

  private systemPrompt(lib: HookLibrary): string {
    return [
      'Ты — senior creative strategist UGC-рекламы для российских маркетплейсов (Wildberries, Ozon).',
      'Контекст рынка:',
      lib.marketplace_context,
      '',
      'Твоя задача: на вход получаешь товар, бренд-голос и список хук-шаблонов и форматов.',
      'Возвращаешь JSON со списком сценариев. Каждый сценарий — для отдельного 15-30 сек ролика.',
      '',
      'Требования к сценарию:',
      '- hook: первая фраза (≤ 12 слов), останавливает скролл, разговорный язык, без канцелярита.',
      '- body: 3-6 коротких предложений или маркеров, описывают действие в кадре + закадровый текст.',
      '- cta: финальное действие зрителя, ≤ 10 слов.',
      '- duration: целое число секунд в диапазоне формата.',
      '- voiceTag: короткая характеристика голоса (female_young_warm | male_30_confident | female_mom_caring | …).',
      '',
      'Стиль: естественный, как будто пишет инфлюенсер. Никаких «уважаемые покупатели». Используй «ты», эмодзи изредка, без них тоже можно.',
      'Выводи строго JSON формата: {"scripts": [{format, hookType, hook, body, cta, duration, voiceTag}, ...]}.',
    ].join('\n');
  }

  private userPrompt(args: {
    product: Product;
    brandVoice?: string | null;
    persona?: PersonaModel | null;
    hooks: Hook[];
    formats: FormatSpec[];
    count: number;
  }): string {
    const { product, brandVoice, persona, hooks, formats, count } = args;
    return JSON.stringify({
      task: `Сгенерируй ${count} различных сценариев для этого товара. Каждый сценарий должен использовать ОДИН хук из списка и ОДИН формат из списка. Разнообразь форматы и типы хуков. ${
        persona
          ? `Все сценарии — для одной и той же AI-актрисы/актёра: ${persona.name}. В каждом сценарии говорит и действует именно этот персонаж, его манера и стиль сохраняются от ролика к ролику.`
          : ''
      }`,
      product: {
        title: product.title,
        description: product.description,
        category: product.category,
        priceRub: product.priceRub,
        audience: product.audience,
        keyBenefits: product.keyBenefits,
      },
      brandVoice: brandVoice || 'нейтральный, дружелюбный',
      persona: persona
        ? {
            name: persona.name,
            bio: persona.bio,
            gender: persona.gender,
            ageRange: persona.ageRange,
            style: persona.style,
          }
        : null,
      hooks,
      formats,
    });
  }

  private stub(args: { product: Product; hooks: Hook[]; formats: FormatSpec[]; count: number }): GeneratedScript[] {
    const out: GeneratedScript[] = [];
    for (let i = 0; i < args.count; i++) {
      const hook = args.hooks[i % args.hooks.length];
      const format = args.formats[i % args.formats.length];
      out.push({
        format: format.id,
        hookType: hook.type,
        hook: `[STUB] ${hook.template.replace(/\{[^}]+\}/g, args.product.title)}`,
        body: `[STUB] Покажи ${args.product.title}. ${args.product.description.slice(0, 120)}…`,
        cta: 'Артикул в шапке профиля.',
        duration: format.duration,
        voiceTag: 'female_young_warm',
      });
    }
    return out;
  }
}
