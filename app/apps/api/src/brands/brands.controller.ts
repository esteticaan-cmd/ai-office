import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import { BrandsService } from './brands.service';
import { AuthContext, CurrentAuth, JwtAuthGuard } from '../auth/auth.guard';

class UpdateVoiceDto {
  @IsString()
  @MaxLength(4000)
  brandVoice!: string;
}

@Controller('brands')
@UseGuards(JwtAuthGuard)
export class BrandsController {
  constructor(private readonly brands: BrandsService) {}

  @Get('me')
  me(@CurrentAuth() auth: AuthContext) {
    return this.brands.me(auth.brandId);
  }

  @Put('me/voice')
  updateVoice(@CurrentAuth() auth: AuthContext, @Body() dto: UpdateVoiceDto) {
    return this.brands.updateVoice(auth.brandId, dto.brandVoice);
  }
}
