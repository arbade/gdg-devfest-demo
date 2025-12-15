import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

/**
 * Health check endpoints for the availability service
 * Used by Kubernetes probes and load balancers
 */
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /**
   * Basic liveness probe
   * Returns 200 if the service is running
   */
  @Get()
  @ApiOperation({ summary: 'Health check endpoint' })
  @ApiResponse({ status: 200, description: 'Service is healthy' })
  check(): { status: string; timestamp: string; service: string } {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'availability-service',
    };
  }

  /**
   * Readiness probe
   * Returns 200 if the service is ready to accept traffic
   * Checks database and Redis connectivity
   */
  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe endpoint' })
  @ApiResponse({ status: 200, description: 'Service is ready' })
  @ApiResponse({ status: 503, description: 'Service is not ready' })
  async ready(): Promise<{
    status: string;
    timestamp: string;
    service: string;
    checks: { database: string; redis: string };
  }> {
    const checks = {
      database: 'unknown',
      redis: 'unknown',
    };

    try {
      // Check database connectivity
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = 'healthy';
    } catch {
      checks.database = 'unhealthy';
    }

    try {
      // Check Redis connectivity
      await this.redis.getClient().ping();
      checks.redis = 'healthy';
    } catch {
      checks.redis = 'unhealthy';
    }

    const isReady = checks.database === 'healthy' && checks.redis === 'healthy';

    if (!isReady) {
      throw new ServiceUnavailableException({
        status: 'not_ready',
        timestamp: new Date().toISOString(),
        service: 'availability-service',
        checks,
      });
    }

    return {
      status: 'ready',
      timestamp: new Date().toISOString(),
      service: 'availability-service',
      checks,
    };
  }

  /**
   * Liveness probe
   * Returns 200 if the service is alive
   */
  @Get('live')
  @ApiOperation({ summary: 'Liveness probe endpoint' })
  @ApiResponse({ status: 200, description: 'Service is alive' })
  live(): { status: string; timestamp: string; service: string } {
    return {
      status: 'alive',
      timestamp: new Date().toISOString(),
      service: 'availability-service',
    };
  }
}
