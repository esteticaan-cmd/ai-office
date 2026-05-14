import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { BrandsModule } from './brands/brands.module';
import { ProductsModule } from './products/products.module';
import { ScriptsModule } from './scripts/scripts.module';
import { JobsModule } from './jobs/jobs.module';
import { PersonasModule } from './personas/personas.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    BrandsModule,
    ProductsModule,
    ScriptsModule,
    JobsModule,
    PersonasModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
