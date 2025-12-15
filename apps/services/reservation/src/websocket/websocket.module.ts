import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { ReservationWebSocketGateway } from './websocket.gateway';

/**
 * WebSocket module for real-time dashboard updates
 * Story 7.12: Real-time WebSocket Updates
 */
@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: configService.get<string>('JWT_EXPIRES_IN', '1h'),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  providers: [ReservationWebSocketGateway],
  exports: [ReservationWebSocketGateway],
})
export class WebSocketModule {}
