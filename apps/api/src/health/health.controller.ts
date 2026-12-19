import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { HealthRepository } from './health.repository.js';
import { HealthResponse } from './health.response.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthRepository) {}

  @Get()
  async check(): Promise<HealthResponse> {
    const databaseUp = await this.health.isDatabaseUp();
    return { status: databaseUp ? 'ok' : 'degraded', database: databaseUp ? 'up' : 'down' };
  }
}
