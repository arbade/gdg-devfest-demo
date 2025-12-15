import { Controller, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { WebSocketService } from './websocket.service';

@ApiTags('WebSocket')
@Controller('websocket')
export class WebSocketController {
  constructor(private readonly webSocketService: WebSocketService) {}

  @Post('notify')
  @ApiOperation({ summary: 'Notify WebSocket service of reservation changes' })
  async notifyReservationChange(
    @Body() body: { event: string; restaurantId: string; reservation: any },
  ) {
    const { event, restaurantId, reservation } = body;
    await this.webSocketService.handleReservationNotification(event, restaurantId, reservation);
    return { success: true };
  }
}
