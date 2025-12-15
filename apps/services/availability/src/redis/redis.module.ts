import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';

/**
 * Redis module - provides caching functionality globally
 */
@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
