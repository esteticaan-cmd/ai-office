import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from '../products/products.service';
import { HookLibraryService } from './hook-library.service';
import { LlmService } from './llm.service';
import { GenerateScriptsDto } from './scripts.dto';
import { Format } from '@prisma/client';

@Injectable()
export class ScriptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly hooks: HookLibraryService,
    private readonly llm: LlmService,
  ) {}

  async listForProduct(brandId: string, productId: string) {
    await this.products.get(brandId, productId);
    return this.prisma.script.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async generate(brandId: string, productId: string, dto: GenerateScriptsDto) {
    const product = await this.products.get(brandId, productId);
    const brand = await this.prisma.brand.findUnique({ where: { id: brandId } });
    const count = dto.count ?? 12;

    let persona = null;
    if (dto.personaModelId) {
      persona = await this.prisma.personaModel.findFirst({
        where: { id: dto.personaModelId, brandId },
      });
    }

    const library = this.hooks.all();
    const hookPool = this.hooks.sample(count, dto.formats);
    const formatPool = dto.formats?.length
      ? library.formats.filter(f => dto.formats!.includes(f.id))
      : library.formats;

    const generated = await this.llm.generateScripts({
      product,
      brandVoice: brand?.brandVoice ?? null,
      persona,
      hooks: hookPool,
      formats: formatPool,
      library,
      count,
    });

    return this.prisma.$transaction(
      generated.map(g =>
        this.prisma.script.create({
          data: {
            productId,
            personaModelId: dto.personaModelId,
            format: this.coerceFormat(g.format),
            hookType: g.hookType,
            hook: g.hook,
            body: g.body,
            cta: g.cta,
            duration: g.duration,
            voiceTag: g.voiceTag,
          },
        }),
      ),
    );
  }

  private coerceFormat(s: string): Format {
    const known = Object.values(Format);
    return (known as string[]).includes(s) ? (s as Format) : Format.UGC_SELFIE;
  }
}
