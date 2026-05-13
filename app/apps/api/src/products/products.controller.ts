import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto, AddAssetDto } from './products.dto';
import { AuthContext, CurrentAuth, JwtAuthGuard } from '../auth/auth.guard';

@Controller('products')
@UseGuards(JwtAuthGuard)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext) {
    return this.products.list(auth.brandId);
  }

  @Get(':id')
  get(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    return this.products.get(auth.brandId, id);
  }

  @Post()
  create(@CurrentAuth() auth: AuthContext, @Body() dto: CreateProductDto) {
    return this.products.create(auth.brandId, dto);
  }

  @Post(':id/assets')
  addAsset(
    @CurrentAuth() auth: AuthContext,
    @Param('id') id: string,
    @Body() dto: AddAssetDto,
  ) {
    return this.products.addAsset(auth.brandId, id, dto);
  }
}
