import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Liveness probe' })
  liveness() {
    return {
      status: 'ok',
      service: 'career-assistant-backend',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('deps')
  @ApiOperation({ summary: 'Readiness probe for PostgreSQL and MinIO' })
  async dependencies() {
    const [dbHealthy, storageHealthy] = await Promise.all([
      this.prisma.isHealthy(),
      this.storage.isHealthy(),
    ]);
    return {
      status: dbHealthy && storageHealthy ? 'ok' : 'degraded',
      dependencies: {
        database: dbHealthy ? 'up' : 'down',
        storage: storageHealthy ? 'up' : 'down',
      },
      timestamp: new Date().toISOString(),
    };
  }
}
