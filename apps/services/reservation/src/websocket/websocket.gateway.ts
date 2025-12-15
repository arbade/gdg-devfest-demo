import {
  WebSocketGateway as NestWebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Logger, UseGuards, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { Server, Socket } from 'socket.io';

type StaffJwtPayload = {
  userId: string;
  email?: string;
  restaurantIds?: string[];
  role?: string;
};

/**
 * WebSocket Gateway for real-time restaurant dashboard updates
 * Story 7.12: Real-time WebSocket Updates
 *
 * Handles:
 * - Reservation events (created, updated, confirmed, seated, cancelled)
 * - Table status changes
 * - Waitlist updates
 * - Dashboard metrics updates
 */
@NestWebSocketGateway({
  namespace: '/restaurant',
  cors: {
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true,
  },
})
// Zod schemas for event validation
const ReservationEventSchema = z.object({
  reservationId: z.string().uuid(),
  restaurantId: z.string().uuid(),
  reservation: z.object({
    id: z.string().uuid(),
    guestName: z.string().min(1),
    partySize: z.number().int().positive(),
    slotStart: z.string().datetime(),
    status: z.enum(['pending', 'confirmed', 'seated', 'cancelled', 'completed', 'no-show']),
  }).optional(),
  changes: z.record(z.any()).optional(),
  previousStatus: z.string().optional(),
  newStatus: z.string().optional(),
});

const TableEventSchema = z.object({
  tableId: z.string().uuid(),
  restaurantId: z.string().uuid(),
  oldStatus: z.enum(['available', 'occupied', 'reserved', 'out_of_service']),
  newStatus: z.enum(['available', 'occupied', 'reserved', 'out_of_service']),
  changedBy: z.string().uuid(),
  reservationId: z.string().uuid().optional(),
});

const WaitlistEventSchema = z.object({
  id: z.string().uuid(),
  restaurantId: z.string().uuid(),
  guestName: z.string().min(1),
  partySize: z.number().int().positive(),
  position: z.number().int().positive().optional(),
  estimatedWaitMinutes: z.number().int().nonnegative().optional(),
  status: z.enum(['waiting', 'notified', 'seated', 'cancelled']).optional(),
  seatedAt: z.string().datetime().optional(),
});

export class ReservationWebSocketGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ReservationWebSocketGateway.name);

  constructor(
    @Inject(ConfigService) private readonly configService: ConfigService,
  ) {
    // Initialize configurable rate limits from environment
    this.EVENT_RATE_LIMIT = this.configService.get<number>('websocket.eventRateLimit', 100);
    this.CONNECTION_RATE_LIMIT = this.configService.get<number>('websocket.connectionRateLimit', 10);
  }

  // Track connected clients by restaurant
  private restaurantRooms = new Map<string, Set<string>>();

  // Rate limiting for event emissions (per client) - configurable
  private clientEventCounts = new Map<string, { count: number; resetTime: number }>();
  private readonly EVENT_RATE_LIMIT: number;
  private readonly EVENT_RATE_WINDOW = 60 * 1000; // 1 minute

  // Connection rate limiting - configurable
  private connectionAttempts = new Map<string, { count: number; resetTime: number }>();
  private readonly CONNECTION_RATE_LIMIT: number;
  private readonly CONNECTION_RATE_WINDOW = 60 * 1000; // 1 minute

  afterInit(server: Server) {
    this.logger.log('WebSocket Gateway initialized');

    // Set up heartbeat monitoring
    setInterval(() => {
      const totalConnections = Array.from(this.restaurantRooms.values())
        .reduce((sum, clients) => sum + clients.size, 0);
      this.logger.debug(`Active WebSocket connections: ${totalConnections}`);
    }, 30000); // Log every 30 seconds

    // Clean up rate limiting data periodically
    setInterval(() => {
      this.cleanupRateLimits();
    }, 5 * 60 * 1000); // Clean up every 5 minutes
  }

  async handleConnection(client: Socket) {
    try {
      // Connection rate limiting
      const clientIP = client.handshake.address;
      if (this.isConnectionRateLimited(clientIP)) {
        this.logger.warn(`Connection rate limit exceeded for IP: ${clientIP}`);
        client.disconnect();
        return;
      }

      const user = client.data.user as StaffJwtPayload;
      if (!user || !user.restaurantIds?.length) {
        this.logger.warn(`Connection rejected: Invalid user data for socket ${client.id}`);
        client.disconnect();
        return;
      }

      // Join restaurant-specific rooms (Socket.IO automatic room management)
      for (const restaurantId of user.restaurantIds) {
        const roomName = `restaurant_${restaurantId}`;
        await client.join(roomName);

        // Track connections for monitoring
        if (!this.restaurantRooms.has(restaurantId)) {
          this.restaurantRooms.set(restaurantId, new Set());
        }
        this.restaurantRooms.get(restaurantId)!.add(client.id);

        this.logger.log(`Client ${client.id} joined room: ${roomName}`);
      }

      // Validate room membership - ensure client can only join authorized rooms
      const clientRooms = Array.from(client.rooms).filter(room => room.startsWith('restaurant_'));
      const authorizedRooms = user.restaurantIds.map(id => `restaurant_${id}`);

      for (const room of clientRooms) {
        if (!authorizedRooms.includes(room)) {
          await client.leave(room);
          this.logger.warn(`Client ${client.id} attempted to join unauthorized room: ${room}`);
        }
      }

      // Send welcome message
      client.emit('connected', {
        message: 'Connected to restaurant dashboard',
        timestamp: new Date().toISOString(),
        restaurantIds: user.restaurantIds,
      });

    } catch (error) {
      this.logger.error(`Connection handling failed for ${client.id}:`, error);
      client.disconnect();
    }
  }

  async handleDisconnect(client: Socket) {
    try {
      const user = client.data.user as StaffJwtPayload;

      // Remove from tracking
      if (user?.restaurantIds) {
        for (const restaurantId of user.restaurantIds) {
          const roomClients = this.restaurantRooms.get(restaurantId);
          if (roomClients) {
            roomClients.delete(client.id);
            if (roomClients.size === 0) {
              this.restaurantRooms.delete(restaurantId);
            }
          }
        }
      }

      this.logger.log(`Client ${client.id} disconnected`);
    } catch (error) {
      this.logger.error(`Disconnect handling failed for ${client.id}:`, error);
    }
  }

  /**
   * Handle reservation created events
   */
  @SubscribeMessage('reservation_created')
  handleReservationCreated(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    // Rate limiting check
    if (this.isRateLimited(client.id)) {
      this.logger.warn(`Rate limit exceeded for client ${client.id} on reservation_created`);
      return;
    }

    this.logger.debug(`Reservation created event received: ${data.reservationId}`);

    // Validate event data with Zod schema
    const validationResult = ReservationEventSchema.safeParse(data);
    if (!validationResult.success) {
      this.logger.warn(`Invalid reservation_created event data: ${validationResult.error.message}`);
      return;
    }

    // Audit logging for security monitoring
    this.logger.log(`AUDIT: Reservation created - ID: ${data.reservationId}, Restaurant: ${data.restaurantId}, Client: ${client.id}`);

    // Broadcast to relevant restaurant rooms
    const roomName = `restaurant_${data.restaurantId}`;
    this.server.to(roomName).emit('reservation_created', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Handle reservation updated events
   */
  @SubscribeMessage('reservation_updated')
  handleReservationUpdated(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    this.logger.debug(`Reservation updated event received: ${data.reservationId}`);

    if (data.restaurantId) {
      const roomName = `restaurant_${data.restaurantId}`;
      this.server.to(roomName).emit('reservation_updated', {
        ...data,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Handle reservation confirmed events
   */
  @SubscribeMessage('reservation_confirmed')
  handleReservationConfirmed(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    this.logger.debug(`Reservation confirmed event received: ${data.reservationId}`);

    if (data.restaurantId) {
      const roomName = `restaurant_${data.restaurantId}`;
      this.server.to(roomName).emit('reservation_confirmed', {
        ...data,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Handle reservation seated events
   */
  @SubscribeMessage('reservation_seated')
  handleReservationSeated(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    this.logger.debug(`Reservation seated event received: ${data.reservationId}`);

    if (data.restaurantId) {
      const roomName = `restaurant_${data.restaurantId}`;
      this.server.to(roomName).emit('reservation_seated', {
        ...data,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Handle reservation cancelled events
   */
  @SubscribeMessage('reservation_cancelled')
  handleReservationCancelled(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    this.logger.debug(`Reservation cancelled event received: ${data.reservationId}`);

    if (data.restaurantId) {
      const roomName = `restaurant_${data.restaurantId}`;
      this.server.to(roomName).emit('reservation_cancelled', {
        ...data,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Handle table status changed events
   */
  @SubscribeMessage('table_status_changed')
  handleTableStatusChanged(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    // Rate limiting check
    if (this.isRateLimited(client.id)) {
      this.logger.warn(`Rate limit exceeded for client ${client.id} on table_status_changed`);
      return;
    }

    this.logger.debug(`Table status changed event received: ${data.tableId}`);

    // Validate event data with Zod schema
    const validationResult = TableEventSchema.safeParse(data);
    if (!validationResult.success) {
      this.logger.warn(`Invalid table_status_changed event data: ${validationResult.error.message}`);
      return;
    }

    const roomName = `restaurant_${data.restaurantId}`;
    this.server.to(roomName).emit('table_status_changed', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Handle waitlist entry added events
   */
  @SubscribeMessage('waitlist_entry_added')
  handleWaitlistEntryAdded(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    // Rate limiting check
    if (this.isRateLimited(client.id)) {
      this.logger.warn(`Rate limit exceeded for client ${client.id} on waitlist_entry_added`);
      return;
    }

    this.logger.debug(`Waitlist entry added event received: ${data.id}`);

    // Validate event data with Zod schema
    const validationResult = WaitlistEventSchema.safeParse(data);
    if (!validationResult.success) {
      this.logger.warn(`Invalid waitlist_entry_added event data: ${validationResult.error.message}`);
      return;
    }

    // Audit logging for security monitoring
    this.logger.log(`AUDIT: Waitlist entry added - ID: ${data.id}, Restaurant: ${data.restaurantId}, Client: ${client.id}`);

    const roomName = `restaurant_${data.restaurantId}`;
    this.server.to(roomName).emit('waitlist_entry_added', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Handle waitlist entry updated events
   */
  @SubscribeMessage('waitlist_entry_updated')
  handleWaitlistEntryUpdated(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    // Rate limiting check
    if (this.isRateLimited(client.id)) {
      this.logger.warn(`Rate limit exceeded for client ${client.id} on waitlist_entry_updated`);
      return;
    }

    this.logger.debug(`Waitlist entry updated event received: ${data.id}`);

    // Validate event data with Zod schema
    const validationResult = WaitlistEventSchema.safeParse(data);
    if (!validationResult.success) {
      this.logger.warn(`Invalid waitlist_entry_updated event data: ${validationResult.error.message}`);
      return;
    }

    // Audit logging for security monitoring
    this.logger.log(`AUDIT: Waitlist entry updated - ID: ${data.id}, Restaurant: ${data.restaurantId}, Client: ${client.id}`);

    const roomName = `restaurant_${data.restaurantId}`;
    this.server.to(roomName).emit('waitlist_entry_updated', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Handle waitlist entry removed events
   */
  @SubscribeMessage('waitlist_entry_removed')
  handleWaitlistEntryRemoved(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    // Rate limiting check
    if (this.isRateLimited(client.id)) {
      this.logger.warn(`Rate limit exceeded for client ${client.id} on waitlist_entry_removed`);
      return;
    }

    this.logger.debug(`Waitlist entry removed event received: ${data.id}`);

    // Validate event data - simplified schema for removal (just ID and restaurant)
    if (!data.id || !data.restaurantId) {
      this.logger.warn(`Invalid waitlist_entry_removed event data: missing required fields`);
      return;
    }

    // Audit logging for security monitoring
    this.logger.log(`AUDIT: Waitlist entry removed - ID: ${data.id}, Restaurant: ${data.restaurantId}, Client: ${client.id}`);

    const roomName = `restaurant_${data.restaurantId}`;
    this.server.to(roomName).emit('waitlist_entry_removed', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Handle waitlist entry seated events
   */
  @SubscribeMessage('waitlist_entry_seated')
  handleWaitlistEntrySeated(
    @MessageBody() data: any,
    @ConnectedSocket() client: Socket,
  ) {
    // Rate limiting check
    if (this.isRateLimited(client.id)) {
      this.logger.warn(`Rate limit exceeded for client ${client.id} on waitlist_entry_seated`);
      return;
    }

    this.logger.debug(`Waitlist entry seated event received: ${data.id}`);

    // Validate event data with Zod schema
    const validationResult = WaitlistEventSchema.safeParse(data);
    if (!validationResult.success) {
      this.logger.warn(`Invalid waitlist_entry_seated event data: ${validationResult.error.message}`);
      return;
    }

    // Audit logging for security monitoring
    this.logger.log(`AUDIT: Waitlist entry seated - ID: ${data.id}, Restaurant: ${data.restaurantId}, Client: ${client.id}`);

    const roomName = `restaurant_${data.restaurantId}`;
    this.server.to(roomName).emit('waitlist_entry_seated', {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Get connection statistics for monitoring
   */
  getConnectionStats() {
    const stats = {
      totalRestaurants: this.restaurantRooms.size,
      totalConnections: Array.from(this.restaurantRooms.values())
        .reduce((sum, clients) => sum + clients.size, 0),
      restaurants: {} as Record<string, number>,
    };

    for (const [restaurantId, clients] of this.restaurantRooms.entries()) {
      stats.restaurants[restaurantId] = clients.size;
    }

    return stats;
  }

  /**
   * Check if client has exceeded event rate limit
   */
  private isRateLimited(clientId: string): boolean {
    const now = Date.now();
    const clientLimit = this.clientEventCounts.get(clientId);

    if (!clientLimit) {
      this.clientEventCounts.set(clientId, { count: 1, resetTime: now + this.EVENT_RATE_WINDOW });
      return false;
    }

    if (now > clientLimit.resetTime) {
      // Reset window
      this.clientEventCounts.set(clientId, { count: 1, resetTime: now + this.EVENT_RATE_WINDOW });
      return false;
    }

    if (clientLimit.count >= this.EVENT_RATE_LIMIT) {
      return true;
    }

    clientLimit.count++;
    return false;
  }

  /**
   * Check if IP has exceeded connection rate limit
   */
  private isConnectionRateLimited(clientIP: string): boolean {
    const now = Date.now();
    const connectionLimit = this.connectionAttempts.get(clientIP);

    if (!connectionLimit) {
      this.connectionAttempts.set(clientIP, { count: 1, resetTime: now + this.CONNECTION_RATE_WINDOW });
      return false;
    }

    if (now > connectionLimit.resetTime) {
      // Reset window
      this.connectionAttempts.set(clientIP, { count: 1, resetTime: now + this.CONNECTION_RATE_WINDOW });
      return false;
    }

    if (connectionLimit.count >= this.CONNECTION_RATE_LIMIT) {
      return true;
    }

    connectionLimit.count++;
    return false;
  }

  /**
   * Clean up old rate limit entries periodically
   */
  private cleanupRateLimits(): void {
    const now = Date.now();
    // Clean up event rate limits
    for (const [clientId, limit] of this.clientEventCounts.entries()) {
      if (now > limit.resetTime) {
        this.clientEventCounts.delete(clientId);
      }
    }
    // Clean up connection rate limits
    for (const [clientIP, limit] of this.connectionAttempts.entries()) {
      if (now > limit.resetTime) {
        this.connectionAttempts.delete(clientIP);
      }
    }
  }
}
