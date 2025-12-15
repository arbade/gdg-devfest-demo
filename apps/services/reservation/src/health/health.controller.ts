import { Controller, Get, ServiceUnavailableException, Inject } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { ReservationWebSocketGateway } from '../websocket/websocket.gateway';

/**
 * Health check endpoints for the reservation service
 * Used by Kubernetes probes and load balancers
 */
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Inject(ReservationWebSocketGateway)
    private readonly webSocketGateway: ReservationWebSocketGateway,
    private readonly configService: ConfigService,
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
      service: 'reservation-service',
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
        service: 'reservation-service',
        checks,
      });
    }

    return {
      status: 'ready',
      timestamp: new Date().toISOString(),
      service: 'reservation-service',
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
      service: 'reservation-service',
    };
  }

  /**
   * WebSocket health check
   * Returns 200 if WebSocket server is operational
   */
  @Get('websocket')
  @ApiOperation({ summary: 'WebSocket health check endpoint' })
  @ApiResponse({ status: 200, description: 'WebSocket server is healthy' })
  @ApiResponse({ status: 503, description: 'WebSocket server is not healthy' })
  websocket(): {
    status: string;
    timestamp: string;
    service: string;
    websocket: {
      status: string;
      connections: number;
      restaurants: number;
      rateLimits: { eventLimit: number; connectionLimit: number };
    };
  } {
    const stats = this.webSocketGateway.getConnectionStats();
    const eventRateLimit = this.configService.get<number>('websocket.eventRateLimit', 100);
    const connectionRateLimit = this.configService.get<number>('websocket.connectionRateLimit', 10);

    // WebSocket is considered healthy if the server is initialized
    // We don't check individual connections as they may legitimately be zero
    const isHealthy = this.webSocketGateway.server !== undefined;

    if (!isHealthy) {
      throw new ServiceUnavailableException({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        service: 'reservation-service-websocket',
        websocket: {
          status: 'unhealthy',
          connections: 0,
          restaurants: 0,
          rateLimits: { eventLimit: eventRateLimit, connectionLimit: connectionRateLimit },
        },
      });
    }

    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'reservation-service-websocket',
      websocket: {
        status: 'healthy',
        connections: stats.totalConnections,
        restaurants: stats.totalRestaurants,
        rateLimits: { eventLimit: eventRateLimit, connectionLimit: connectionRateLimit },
      },
    };
  }
}
