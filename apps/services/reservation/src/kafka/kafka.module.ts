import { Global, Module } from '@nestjs/common';

import { KafkaService } from './kafka.service';

/**
 * Kafka module - provides event publishing globally
 */
@Global()
@Module({
  providers: [KafkaService],
  exports: [KafkaService],
})
export class KafkaModule {}
