import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TrainerClient } from './trainer.client';
import {
  CreatePersonaDto,
  AddPersonaImagesDto,
  TrainingCallbackDto,
} from './personas.dto';

const MIN_IMAGES_FOR_TRAINING = 12;

@Injectable()
export class PersonasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly trainer: TrainerClient,
  ) {}

  list(brandId: string) {
    return this.prisma.personaModel.findMany({
      where: { brandId },
      include: {
        images: { take: 3 },
        _count: { select: { images: true, scripts: true, jobs: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async get(brandId: string, id: string) {
    const persona = await this.prisma.personaModel.findUnique({
      where: { id },
      include: { images: { orderBy: { createdAt: 'asc' } } },
    });
    if (!persona) throw new NotFoundException();
    if (persona.brandId !== brandId) throw new ForbiddenException();
    return persona;
  }

  async create(brandId: string, dto: CreatePersonaDto) {
    const triggerWord = await this.uniqueTrigger(brandId, dto.name);
    return this.prisma.personaModel.create({
      data: {
        brandId,
        name: dto.name,
        bio: dto.bio,
        gender: dto.gender,
        ageRange: dto.ageRange,
        style: dto.style,
        triggerWord,
        trainingMethod: dto.trainingMethod ?? 'FLUX_LORA_LOCAL',
      },
    });
  }

  async addImages(brandId: string, personaId: string, dto: AddPersonaImagesDto) {
    await this.get(brandId, personaId);
    await this.prisma.personaImage.createMany({
      data: dto.images.map(img => ({
        personaId,
        url: img.url,
        caption: img.caption,
        role: img.role ?? 'TRAINING',
      })),
    });
    return this.get(brandId, personaId);
  }

  async train(brandId: string, personaId: string) {
    const persona = await this.get(brandId, personaId);
    const trainingImages = persona.images.filter(i => i.role === 'TRAINING');
    if (trainingImages.length < MIN_IMAGES_FOR_TRAINING) {
      throw new BadRequestException(
        `Need at least ${MIN_IMAGES_FOR_TRAINING} training images (have ${trainingImages.length}).`,
      );
    }
    if (persona.status === 'TRAINING') {
      throw new BadRequestException('Persona is already training.');
    }

    const updated = await this.prisma.personaModel.update({
      where: { id: personaId },
      data: { status: 'TRAINING', error: null },
    });

    const apiBase = process.env.API_URL ?? 'http://localhost:3001';
    const accepted = await this.trainer.startTraining({
      personaId,
      triggerWord: persona.triggerWord,
      imageUrls: trainingImages.map(i => i.url),
      captions: trainingImages.map(i => i.caption ?? ''),
      trainingMethod: persona.trainingMethod as 'FLUX_LORA_LOCAL' | 'FLUX_LORA_FAL',
      callbackUrl: `${apiBase}/api/personas/training-callback`,
    });

    if (!accepted.accepted) {
      await this.prisma.personaModel.update({
        where: { id: personaId },
        data: { status: 'FAILED', error: 'Worker unreachable or rejected.' },
      });
      throw new BadRequestException('Failed to start training: worker unavailable.');
    }
    return updated;
  }

  async trainingCallback(dto: TrainingCallbackDto) {
    return this.prisma.personaModel.update({
      where: { id: dto.personaId },
      data: dto.error
        ? { status: 'FAILED', error: dto.error }
        : {
            status: 'READY',
            loraUrl: dto.loraUrl,
            trainingMeta: dto.meta as any,
            error: null,
          },
    });
  }

  private async uniqueTrigger(brandId: string, name: string): Promise<string> {
    const base = name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'persona';
    let candidate = `ai_${brandId.slice(0, 4)}_${base}`;
    let i = 1;
    while (await this.prisma.personaModel.findUnique({ where: { triggerWord: candidate } })) {
      candidate = `ai_${brandId.slice(0, 4)}_${base}_${++i}`;
    }
    return candidate;
  }
}
