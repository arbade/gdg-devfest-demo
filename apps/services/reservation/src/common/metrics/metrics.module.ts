import { Module, Global } from '@nestjs/common';

import { MetricsService } from './metrics.service';

/**
 * Story 4.12: Metrics Module
 * Provides reservation conflict metrics for monitoring
 */
@Global()
@Module({
  providers: [MetricsService],
  exports: [MetricsService],
})
export class MetricsModule {}
