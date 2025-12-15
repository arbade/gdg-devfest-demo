import { Module } from '@nestjs/common';
import { DashboardWebSocketGateway } from './websocket.gateway';
import { WebSocketService } from './websocket.service';
import { WebSocketController } from './websocket.controller';

@Module({
  controllers: [WebSocketController],
  providers: [DashboardWebSocketGateway, WebSocketService],
  exports: [WebSocketService],
})
export class WebSocketModule {}
