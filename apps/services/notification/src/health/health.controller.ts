import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { KafkaConsumerService } from '../kafka/kafka-consumer.service';

/**
 * Health check endpoints for the notification service
 * Used by Kubernetes probes and load balancers
 */
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly kafkaConsumer: KafkaConsumerService,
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
      service: 'notification-service',
    };
  }

  /**
   * Readiness probe
   * Returns 200 if the service is ready to accept traffic
   * Checks database, Redis, and Kafka connectivity
   */
  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe endpoint' })
  @ApiResponse({ status: 200, description: 'Service is ready' })
  @ApiResponse({ status: 503, description: 'Service is not ready' })
  async ready(): Promise<{
    status: string;
    timestamp: string;
    service: string;
    checks: { database: string; redis: string; kafka: string };
  }> {
    const checks = {
      database: 'unknown',
      redis: 'unknown',
      kafka: 'unknown',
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

    // Check Kafka consumer connectivity
    checks.kafka = this.kafkaConsumer.isKafkaConnected() ? 'healthy' : 'unhealthy';

    const isReady =
      checks.database === 'healthy' &&
      checks.redis === 'healthy' &&
      checks.kafka === 'healthy';

    if (!isReady) {
      throw new ServiceUnavailableException({
        status: 'not_ready',
        timestamp: new Date().toISOString(),
        service: 'notification-service',
        checks,
      });
    }

    return {
      status: 'ready',
      timestamp: new Date().toISOString(),
      service: 'notification-service',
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
      service: 'notification-service',
    };
  }
}
