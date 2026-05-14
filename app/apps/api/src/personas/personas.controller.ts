import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { PersonasService } from './personas.service';
import { AuthContext, CurrentAuth, JwtAuthGuard } from '../auth/auth.guard';
import {
  CreatePersonaDto,
  AddPersonaImagesDto,
  TrainingCallbackDto,
} from './personas.dto';

@Controller('personas')
export class PersonasController {
  constructor(private readonly personas: PersonasService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  list(@CurrentAuth() auth: AuthContext) {
    return this.personas.list(auth.brandId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  get(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    return this.personas.get(auth.brandId, id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentAuth() auth: AuthContext, @Body() dto: CreatePersonaDto) {
    return this.personas.create(auth.brandId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/images')
  addImages(
    @CurrentAuth() auth: AuthContext,
    @Param('id') id: string,
    @Body() dto: AddPersonaImagesDto,
  ) {
    return this.personas.addImages(auth.brandId, id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/train')
  train(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    return this.personas.train(auth.brandId, id);
  }

  // Worker → API callback. Auth via shared header in a future iteration.
  @Post('training-callback')
  callback(@Body() dto: TrainingCallbackDto) {
    return this.personas.trainingCallback(dto);
  }
}
