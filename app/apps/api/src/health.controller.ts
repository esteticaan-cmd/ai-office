import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { ok: true, service: 'ai-office-api', ts: new Date().toISOString() };
  }
}
