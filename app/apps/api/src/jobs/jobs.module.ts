import { Module } from '@nestjs/common';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
import { RenderClient } from './render.client';

@Module({
  controllers: [JobsController],
  providers: [JobsService, RenderClient],
})
export class JobsModule {}
