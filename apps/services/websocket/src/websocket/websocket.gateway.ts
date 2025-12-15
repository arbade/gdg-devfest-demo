import {
  WebSocketGateway as NestWebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Logger, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { WSMessage, WSMessageType, WSSubscribeRequest } from '@repo/shared-types';

interface AuthenticatedSocket extends Socket {
  user?: {
    id: string;
    restaurantId?: string;
    role?: string;
  };
}

@NestWebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/dashboard',
})
export class DashboardWebSocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(DashboardWebSocketGateway.name);
  private readonly connectedClients = new Map<string, AuthenticatedSocket>();

  constructor(private readonly jwtService: JwtService) {}

  async handleConnection(client: AuthenticatedSocket) {
    try {
      // Extract token from handshake
      const token = this.extractTokenFromHandshake(client);

      if (!token) {
        this.logger.warn(`Connection rejected: No token provided from ${client.id}`);
        client.disconnect();
        return;
      }

      // Verify JWT token
      const payload = await this.jwtService.verifyAsync(token);
      client.user = {
        id: payload.sub,
        restaurantId: payload.restaurantId,
        role: payload.role,
      };

      // Store connected client
      this.connectedClients.set(client.id, client);

      this.logger.log(`Client connected: ${client.id} (User: ${payload.sub}, Restaurant: ${payload.restaurantId})`);

      // Send welcome message
      const welcomeMessage: WSMessage = {
        type: WSMessageType.CONNECTED,
        payload: {
          message: 'Connected to dashboard real-time updates',
          user: payload.sub,
          restaurantId: payload.restaurantId,
        },
        timestamp: new Date().toISOString(),
      };

      client.emit('message', welcomeMessage);
    } catch (error) {
      this.logger.error(`Connection failed for ${client.id}:`, error.message);
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.connectedClients.delete(client.id);
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('subscribe')
  handleSubscribe(
    @MessageBody() data: WSSubscribeRequest,
    @ConnectedSocket() client: AuthenticatedSocket,
  ) {
    this.logger.log(`Client ${client.id} subscribed to events:`, data.events);
    // Store subscription preferences for the client
    // In a real implementation, you might want to store this in Redis
    (client as any).subscriptions = data.events;
  }

  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: AuthenticatedSocket) {
    const pongMessage: WSMessage = {
      type: WSMessageType.PONG,
      payload: { timestamp: new Date().toISOString() },
      timestamp: new Date().toISOString(),
    };
    client.emit('message', pongMessage);
  }

  /**
   * Broadcast message to all clients subscribed to a restaurant
   */
  broadcastToRestaurant(restaurantId: string, message: WSMessage) {
    this.connectedClients.forEach((client) => {
      if (client.user?.restaurantId === restaurantId) {
        // Check if client is subscribed to this message type
        const subscriptions = (client as any).subscriptions;
        if (!subscriptions || subscriptions.includes(message.type)) {
          client.emit('message', message);
        }
      }
    });
  }

  /**
   * Broadcast reservation created event
   */
  broadcastReservationCreated(restaurantId: string, reservation: any) {
    const message: WSMessage = {
      type: WSMessageType.RESERVATION_CREATED,
      payload: {
        event: 'reservation_created',
        reservation: {
          id: reservation.id,
          guestName: reservation.guestName,
          partySize: reservation.partySize,
          slotStart: reservation.slotStart,
          status: reservation.status,
        },
      },
      timestamp: new Date().toISOString(),
      restaurantId,
    };
    this.broadcastToRestaurant(restaurantId, message);
  }

  /**
   * Broadcast reservation updated event
   */
  broadcastReservationUpdated(restaurantId: string, reservation: any) {
    const message: WSMessage = {
      type: WSMessageType.RESERVATION_UPDATED,
      payload: {
        event: 'reservation_updated',
        reservation: {
          id: reservation.id,
          guestName: reservation.guestName,
          partySize: reservation.partySize,
          slotStart: reservation.slotStart,
          status: reservation.status,
        },
      },
      timestamp: new Date().toISOString(),
      restaurantId,
    };
    this.broadcastToRestaurant(restaurantId, message);
  }

  /**
   * Broadcast reservation cancelled event
   */
  broadcastReservationCancelled(restaurantId: string, reservation: any) {
    const message: WSMessage = {
      type: WSMessageType.RESERVATION_CANCELLED,
      payload: {
        event: 'reservation_cancelled',
        reservation: {
          id: reservation.id,
          guestName: reservation.guestName,
          partySize: reservation.partySize,
          slotStart: reservation.slotStart,
          status: reservation.status,
        },
      },
      timestamp: new Date().toISOString(),
      restaurantId,
    };
    this.broadcastToRestaurant(restaurantId, message);
  }

  /**
   * Send message to specific client
   */
  sendToClient(clientId: string, message: WSMessage) {
    const client = this.connectedClients.get(clientId);
    if (client) {
      client.emit('message', message);
    }
  }

  /**
   * Broadcast dashboard update to restaurant staff
   */
  broadcastDashboardUpdate(restaurantId: string, update: any) {
    const message: WSMessage = {
      type: WSMessageType.RESERVATION_UPDATED,
      payload: update,
      timestamp: new Date().toISOString(),
      restaurantId,
    };
    this.broadcastToRestaurant(restaurantId, message);
  }

  private extractTokenFromHandshake(client: Socket): string | null {
    // Try to get token from query parameters
    const token = client.handshake.query.token as string;
    if (token) return token;

    // Try to get token from authorization header
    const authHeader = client.handshake.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }

    return null;
  }
}
