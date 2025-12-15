import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DashboardWebSocketGateway } from './websocket.gateway';
import { KafkaService } from '../kafka/kafka.service';
import { WSMessageType } from '@repo/shared-types';

@Injectable()
export class WebSocketService implements OnModuleInit {
  private readonly logger = new Logger(WebSocketService.name);

  constructor(
    private readonly webSocketGateway: DashboardWebSocketGateway,
    private readonly kafkaService: KafkaService,
  ) {}

  async onModuleInit() {
    // Set up Kafka event listeners
    this.setupKafkaEventListeners();
  }

  private setupKafkaEventListeners() {
    this.logger.log('WebSocket service initialized with Kafka integration');
  }

  /**
   * Handle reservation created event from Kafka
   */
  @OnEvent('reservation.created')
  async handleReservationCreated(reservation: any) {
    this.logger.log(`Broadcasting reservation created: ${reservation.id}`);
    this.webSocketGateway.broadcastReservationCreated(reservation.restaurantId, reservation);
  }

  /**
   * Handle reservation updated event from Kafka
   */
  @OnEvent('reservation.updated')
  async handleReservationUpdated(reservation: any) {
    this.logger.log(`Broadcasting reservation updated: ${reservation.id}`);
    this.webSocketGateway.broadcastReservationUpdated(reservation.restaurantId, reservation);
  }

  /**
   * Handle reservation cancelled event from Kafka
   */
  @OnEvent('reservation.cancelled')
  async handleReservationCancelled(reservation: any) {
    this.logger.log(`Broadcasting reservation cancelled: ${reservation.id}`);
    this.webSocketGateway.broadcastReservationCancelled(reservation.restaurantId, reservation);
  }

  /**
   * Handle HTTP notification from reservation service (for immediate broadcasting)
   */
  async handleReservationNotification(event: string, restaurantId: string, reservation: any) {
    this.logger.log(`Handling ${event} notification for reservation ${reservation.id}`);

    switch (event) {
      case 'reservation_created':
        this.webSocketGateway.broadcastReservationCreated(restaurantId, reservation);
        break;
      case 'reservation_updated':
        this.webSocketGateway.broadcastReservationUpdated(restaurantId, reservation);
        break;
      case 'reservation_cancelled':
        this.webSocketGateway.broadcastReservationCancelled(restaurantId, reservation);
        break;
      default:
        this.logger.warn(`Unknown reservation event: ${event}`);
    }
  }

  /**
   * Broadcast reservation created event
   */
  broadcastReservationCreated(restaurantId: string, reservation: any) {
    this.logger.log(`Broadcasting reservation created: ${reservation.id} for restaurant ${restaurantId}`);
    this.webSocketGateway.broadcastDashboardUpdate(restaurantId, {
      event: 'reservation_created',
      reservation: {
        id: reservation.id,
        guestName: reservation.guestName,
        partySize: reservation.partySize,
        slotStart: reservation.slotStart,
        status: reservation.status,
      },
    });
  }

  /**
   * Broadcast reservation updated event
   */
  broadcastReservationUpdated(restaurantId: string, reservation: any) {
    this.logger.log(`Broadcasting reservation updated: ${reservation.id} for restaurant ${restaurantId}`);
    this.webSocketGateway.broadcastDashboardUpdate(restaurantId, {
      event: 'reservation_updated',
      reservation: {
        id: reservation.id,
        guestName: reservation.guestName,
        partySize: reservation.partySize,
        slotStart: reservation.slotStart,
        status: reservation.status,
      },
    });
  }

  /**
   * Broadcast reservation cancelled event
   */
  broadcastReservationCancelled(restaurantId: string, reservation: any) {
    this.logger.log(`Broadcasting reservation cancelled: ${reservation.id} for restaurant ${restaurantId}`);
    this.webSocketGateway.broadcastDashboardUpdate(restaurantId, {
      event: 'reservation_cancelled',
      reservation: {
        id: reservation.id,
        guestName: reservation.guestName,
        partySize: reservation.partySize,
        slotStart: reservation.slotStart,
        status: reservation.status,
      },
    });
  }

  /**
   * Broadcast table status update
   */
  broadcastTableUpdated(restaurantId: string, table: any) {
    this.logger.log(`Broadcasting table updated: ${table.id} for restaurant ${restaurantId}`);
    this.webSocketGateway.broadcastDashboardUpdate(restaurantId, {
      event: 'table_updated',
      table: {
        id: table.id,
        number: table.number,
        capacity: table.capacity,
        status: table.status,
      },
    });
  }

  /**
   * Broadcast waitlist update
   */
  broadcastWaitlistChanged(restaurantId: string, waitlist: any) {
    this.logger.log(`Broadcasting waitlist changed for restaurant ${restaurantId}`);
    this.webSocketGateway.broadcastDashboardUpdate(restaurantId, {
      event: 'waitlist_changed',
      waitlist: {
        count: waitlist.length,
        nextParty: waitlist[0] ? {
          name: waitlist[0].name,
          partySize: waitlist[0].partySize,
          estimatedWaitTime: waitlist[0].estimatedWaitTime,
        } : null,
      },
    });
  }

  /**
   * Get connection count for a restaurant
   */
  getConnectionCount(restaurantId: string): number {
    // This would need to be implemented in the gateway to track connections per restaurant
    // For now, return a placeholder
    return 0;
  }
}
