import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto, AddAssetDto } from './products.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  list(brandId: string) {
    return this.prisma.product.findMany({
      where: { brandId },
      orderBy: { createdAt: 'desc' },
      include: { assets: true, _count: { select: { scripts: true, jobs: true } } },
    });
  }

  async get(brandId: string, id: string) {
    const p = await this.prisma.product.findUnique({
      where: { id },
      include: { assets: true, scripts: { orderBy: { createdAt: 'desc' } } },
    });
    if (!p) throw new NotFoundException('Product not found');
    if (p.brandId !== brandId) throw new ForbiddenException();
    return p;
  }

  create(brandId: string, dto: CreateProductDto) {
    return this.prisma.product.create({
      data: { brandId, ...dto },
      include: { assets: true },
    });
  }

  async addAsset(brandId: string, productId: string, dto: AddAssetDto) {
    await this.get(brandId, productId);
    return this.prisma.asset.create({
      data: { productId, ...dto },
    });
  }
}
