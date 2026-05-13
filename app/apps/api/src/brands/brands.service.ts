import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BrandsService {
  constructor(private readonly prisma: PrismaService) {}

  async me(brandId: string) {
    const brand = await this.prisma.brand.findUnique({ where: { id: brandId } });
    if (!brand) throw new NotFoundException('Brand not found');
    return brand;
  }

  async updateVoice(brandId: string, brandVoice: string) {
    return this.prisma.brand.update({
      where: { id: brandId },
      data: { brandVoice },
    });
  }
}
