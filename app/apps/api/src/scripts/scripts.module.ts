import { Module } from '@nestjs/common';
import { ScriptsController } from './scripts.controller';
import { ScriptsService } from './scripts.service';
import { LlmService } from './llm.service';
import { HookLibraryService } from './hook-library.service';
import { ProductsModule } from '../products/products.module';

@Module({
  imports: [ProductsModule],
  controllers: [ScriptsController],
  providers: [ScriptsService, LlmService, HookLibraryService],
  exports: [ScriptsService],
})
export class ScriptsModule {}
