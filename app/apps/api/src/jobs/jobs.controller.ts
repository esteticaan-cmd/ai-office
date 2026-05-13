import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JobsService } from './jobs.service';
import { CreateJobDto, RenderCallbackDto } from './jobs.dto';
import { AuthContext, CurrentAuth, JwtAuthGuard } from '../auth/auth.guard';

@Controller('jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  list(@CurrentAuth() auth: AuthContext) {
    return this.jobs.list(auth.brandId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  get(@CurrentAuth() auth: AuthContext, @Param('id') id: string) {
    return this.jobs.get(auth.brandId, id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentAuth() auth: AuthContext, @Body() dto: CreateJobDto) {
    return this.jobs.create(auth.brandId, dto);
  }

  // Worker → API callback. Unauthenticated by JWT; protected via shared secret header.
  @Post('callback')
  callback(@Body() dto: RenderCallbackDto) {
    return this.jobs.callback(dto);
  }
}
