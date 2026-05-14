import { Module } from '@nestjs/common';
import { PersonasController } from './personas.controller';
import { PersonasService } from './personas.service';
import { TrainerClient } from './trainer.client';

@Module({
  controllers: [PersonasController],
  providers: [PersonasService, TrainerClient],
  exports: [PersonasService],
})
export class PersonasModule {}
