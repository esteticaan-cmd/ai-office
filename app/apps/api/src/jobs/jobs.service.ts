import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RenderClient } from './render.client';
import { CreateJobDto, RenderCallbackDto } from './jobs.dto';

@Injectable()
export class JobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly render: RenderClient,
  ) {}

  async list(brandId: string) {
    return this.prisma.job.findMany({
      where: { brandId },
      orderBy: { createdAt: 'desc' },
      include: { product: { select: { id: true, title: true } } },
    });
  }

  async get(brandId: string, id: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: {
        product: true,
        personaModel: true,
        variants: { include: { script: true }, orderBy: { createdAt: 'asc' } },
      },
    });
    if (!job) throw new NotFoundException();
    if (job.brandId !== brandId) throw new ForbiddenException();
    return job;
  }

  async create(brandId: string, dto: CreateJobDto) {
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
      include: { assets: true },
    });
    if (!product || product.brandId !== brandId) throw new ForbiddenException();

    const scripts = await this.prisma.script.findMany({
      where: { id: { in: dto.scriptIds }, productId: dto.productId },
    });
    if (scripts.length === 0) throw new BadRequestException('no scripts selected');

    let persona = null as Awaited<ReturnType<typeof this.loadPersona>>;
    if (dto.personaModelId) {
      persona = await this.loadPersona(brandId, dto.personaModelId);
      if (persona.status !== 'READY') {
        throw new BadRequestException(
          `Persona "${persona.name}" is not ready (status: ${persona.status}). Train it first.`,
        );
      }
    }

    const job = await this.prisma.job.create({
      data: {
        brandId,
        productId: dto.productId,
        personaModelId: dto.personaModelId,
        status: 'RENDERING',
        totalCount: scripts.length,
        variants: {
          create: scripts.map(s => ({
            scriptId: s.id,
            status: 'QUEUED' as const,
          })),
        },
      },
      include: { variants: true },
    });

    const photo = product.assets.find(a => a.kind === 'PRODUCT_PHOTO');
    const apiBase = process.env.API_URL ?? 'http://localhost:3001';

    const personaPayload = persona && {
      id: persona.id,
      name: persona.name,
      triggerWord: persona.triggerWord,
      loraUrl: persona.loraUrl ?? undefined,
      referenceImageUrls: persona.images
        .filter(i => i.role === 'TRAINING' || i.role === 'REFERENCE')
        .slice(0, 6)
        .map(i => i.url),
      style: persona.style ?? undefined,
      gender: persona.gender ?? undefined,
      ageRange: persona.ageRange ?? undefined,
      trainingMethod: persona.trainingMethod,
    };

    await Promise.all(
      job.variants.map(async v => {
        const script = scripts.find(s => s.id === v.scriptId)!;
        const result = await this.render.submit({
          variantId: v.id,
          productTitle: product.title,
          productImageUrl: photo?.url,
          hook: script.hook,
          body: script.body,
          cta: script.cta ?? undefined,
          format: script.format,
          duration: script.duration,
          voiceTag: script.voiceTag ?? undefined,
          callbackUrl: `${apiBase}/api/jobs/callback`,
          persona: personaPayload ?? undefined,
          preservation: { strategy: 'auto' },
        });
        if (result.accepted) {
          await this.prisma.variant.update({
            where: { id: v.id },
            data: { status: 'RENDERING', provider: result.provider },
          });
        }
      }),
    );

    return this.get(brandId, job.id);
  }

  private async loadPersona(brandId: string, personaId: string) {
    const persona = await this.prisma.personaModel.findUnique({
      where: { id: personaId },
      include: { images: true },
    });
    if (!persona || persona.brandId !== brandId) {
      throw new ForbiddenException('Persona not found.');
    }
    return persona;
  }

  async callback(dto: RenderCallbackDto) {
    const variant = await this.prisma.variant.update({
      where: { id: dto.variantId },
      data: {
        status: dto.error ? 'FAILED' : 'READY',
        videoUrl: dto.videoUrl,
        thumbUrl: dto.thumbUrl,
        durationMs: dto.durationMs,
        error: dto.error,
        meta: dto.meta as any,
      },
    });

    const stats = await this.prisma.variant.groupBy({
      by: ['status'],
      where: { jobId: variant.jobId },
      _count: true,
    });
    const done = stats.find(s => s.status === 'READY')?._count ?? 0;
    const failed = stats.find(s => s.status === 'FAILED')?._count ?? 0;
    const job = await this.prisma.job.findUnique({ where: { id: variant.jobId } });
    if (!job) return { ok: true };

    const allFinished = done + failed >= job.totalCount;
    await this.prisma.job.update({
      where: { id: variant.jobId },
      data: {
        doneCount: done,
        failedCount: failed,
        status: allFinished ? (failed === job.totalCount ? 'FAILED' : 'DONE') : 'RENDERING',
      },
    });

    return { ok: true };
  }
}
