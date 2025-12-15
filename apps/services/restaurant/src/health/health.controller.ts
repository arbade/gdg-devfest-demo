import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

/**
 * Health check endpoints for the restaurant service
 * Used by Kubernetes probes and load balancers
 */
@ApiTags('Health')
@Controller('health')
export class HealthController {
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
      service: 'restaurant-service',
    };
  }

  /**
   * Readiness probe
   * Returns 200 if the service is ready to accept traffic
   */
  @Get('ready')
  @ApiOperation({ summary: 'Readiness probe endpoint' })
  @ApiResponse({ status: 200, description: 'Service is ready' })
  ready(): { status: string; timestamp: string; service: string } {
    return {
      status: 'ready',
      timestamp: new Date().toISOString(),
      service: 'restaurant-service',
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
      service: 'restaurant-service',
    };
  }
}
