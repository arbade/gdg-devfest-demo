import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';
import { WebSocketModule } from '../websocket/websocket.module';

import { HealthController } from './health.controller';

@Module({
  imports: [PrismaModule, RedisModule, WebSocketModule],
  controllers: [HealthController],
})
export class HealthModule {}
