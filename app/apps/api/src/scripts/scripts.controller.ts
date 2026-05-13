import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ScriptsService } from './scripts.service';
import { GenerateScriptsDto } from './scripts.dto';
import { AuthContext, CurrentAuth, JwtAuthGuard } from '../auth/auth.guard';

@Controller('products/:productId/scripts')
@UseGuards(JwtAuthGuard)
export class ScriptsController {
  constructor(private readonly scripts: ScriptsService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext, @Param('productId') productId: string) {
    return this.scripts.listForProduct(auth.brandId, productId);
  }

  @Post('generate')
  generate(
    @CurrentAuth() auth: AuthContext,
    @Param('productId') productId: string,
    @Body() dto: GenerateScriptsDto,
  ) {
    return this.scripts.generate(auth.brandId, productId, dto);
  }
}
