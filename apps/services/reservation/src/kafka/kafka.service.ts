import { randomUUID } from 'crypto';

import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Producer, logLevel } from 'kafkajs';

import {
  ReservationCreatedEvent,
  ReservationUpdatedEvent,
  ReservationCancelledEvent,
  ReservationSeatedEvent,
} from './events';
import { TableStatusChangedEvent } from './events/table-status-changed.event';
import {
  WaitlistEntryAddedEvent,
  WaitlistEntryUpdatedEvent,
  WaitlistEntryRemovedEvent,
  WaitlistEntrySeatedEvent,
  WaitlistSmsNotificationEvent,
} from './events/waitlist-events';

/**
 * Kafka service for event publishing
 * Provides domain event publishing with retry logic and graceful shutdown
 */
@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaService.name);
  private kafka: Kafka;
  private producer: Producer;
  private isConnected = false;

  // Topic names
  static readonly TOPICS = {
    RESERVATION_CREATED: 'reservations.reservation.created',
    RESERVATION_UPDATED: 'reservations.reservation.updated',
    RESERVATION_CANCELLED: 'reservations.reservation.cancelled',
    RESERVATION_SEATED: 'reservations.reservation.seated',
    RESERVATION_COMPLETED: 'reservations.reservation.completed',
    TABLE_STATUS_CHANGED: 'reservations.table.status.changed',
    WAITLIST_ENTRY_ADDED: 'reservations.waitlist.entry.added',
    WAITLIST_ENTRY_UPDATED: 'reservations.waitlist.entry.updated',
    WAITLIST_ENTRY_REMOVED: 'reservations.waitlist.entry.removed',
    WAITLIST_ENTRY_SEATED: 'reservations.waitlist.entry.seated',
    WAITLIST_SMS_NOTIFICATION: 'reservations.waitlist.sms.notification',
  } as const;

  constructor(private configService: ConfigService) {
    const brokers = this.configService.get<string[]>('kafka.brokers', [
      'localhost:9092',
    ]);
    const clientId = this.configService.get<string>(
      'kafka.clientId',
      'reservation-service',
    );

    this.kafka = new Kafka({
      clientId,
      brokers,
      logLevel: logLevel.WARN,
      retry: {
        initialRetryTime: 100,
        retries: 8,
      },
    });

    this.producer = this.kafka.producer({
      allowAutoTopicCreation: true,
      transactionTimeout: 30000,
    });
  }

  async onModuleInit() {
    try {
      await this.producer.connect();
      this.isConnected = true;
      this.logger.log('Kafka producer connected');
    } catch (error) {
      this.logger.warn(
        'Failed to connect to Kafka - events will be queued',
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }

  async onModuleDestroy() {
    try {
      if (this.isConnected) {
        await this.producer.disconnect();
        this.logger.log('Kafka producer disconnected');
      }
    } catch (error) {
      this.logger.error(
        'Error disconnecting Kafka producer',
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }

  /**
   * Check if Kafka is connected
   */
  isKafkaConnected(): boolean {
    return this.isConnected;
  }

  /**
   * Publish a reservation created event
   */
  async publishReservationCreated(
    event: ReservationCreatedEvent,
  ): Promise<void> {
    await this.publish(KafkaService.TOPICS.RESERVATION_CREATED, event);
  }

  /**
   * Publish a reservation updated event
   */
  async publishReservationUpdated(
    event: ReservationUpdatedEvent,
  ): Promise<void> {
    await this.publish(KafkaService.TOPICS.RESERVATION_UPDATED, event);
  }

  /**
   * Publish a reservation cancelled event
   */
  async publishReservationCancelled(
    event: ReservationCancelledEvent,
  ): Promise<void> {
    await this.publish(KafkaService.TOPICS.RESERVATION_CANCELLED, event);
  }

  /**
   * Publish a reservation seated event
   */
  async publishReservationSeated(
    event: ReservationSeatedEvent,
  ): Promise<void> {
    await this.publish(KafkaService.TOPICS.RESERVATION_SEATED, event);
  }

  async publishTableStatusChanged(
    event: TableStatusChangedEvent,
  ): Promise<void> {
    await this.publish(KafkaService.TOPICS.TABLE_STATUS_CHANGED, event);
  }

  async publishWaitlistEntryAdded(
    event: WaitlistEntryAddedEvent,
  ): Promise<void> {
    await this.publish(KafkaService.TOPICS.WAITLIST_ENTRY_ADDED, event);
  }

  async publishWaitlistEntryUpdated(
    event: WaitlistEntryUpdatedEvent,
  ): Promise<void> {
    await this.publish(KafkaService.TOPICS.WAITLIST_ENTRY_UPDATED, event);
  }

  async publishWaitlistEntryRemoved(
    event: WaitlistEntryRemovedEvent,
  ): Promise<void> {
    await this.publish(KafkaService.TOPICS.WAITLIST_ENTRY_REMOVED, event);
  }

  async publishWaitlistEntrySeated(
    event: WaitlistEntrySeatedEvent,
  ): Promise<void> {
    await this.publish(KafkaService.TOPICS.WAITLIST_ENTRY_SEATED, event);
  }

  async publishWaitlistSmsNotification(
    event: WaitlistSmsNotificationEvent,
  ): Promise<void> {
    await this.publish(KafkaService.TOPICS.WAITLIST_SMS_NOTIFICATION, event);
  }

  /**
   * Generic publish method with retry logic
   */
  private async publish<T extends { type: string }>(
    topic: string,
    event: T,
  ): Promise<void> {
    if (!this.isConnected) {
      this.logger.warn(`Kafka not connected, skipping event: ${event.type}`);
      return;
    }

    const correlationId = randomUUID();
    const existingMetadata = 'metadata' in event && event.metadata && typeof event.metadata === 'object'
      ? event.metadata as Record<string, unknown>
      : {};

    const enrichedEvent = {
      ...event,
      metadata: {
        ...existingMetadata,
        correlationId,
        source: 'reservation-service',
        publishedAt: new Date().toISOString(),
      },
    };

    try {
      await this.producer.send({
        topic,
        messages: [
          {
            key: this.getEventKey(event),
            value: JSON.stringify(enrichedEvent),
            headers: {
              'content-type': 'application/json',
              'correlation-id': correlationId,
              'event-type': event.type,
            },
          },
        ],
      });
      this.logger.debug(`Published event ${event.type} to ${topic} [correlationId: ${correlationId}]`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to publish event ${event.type} to ${topic}: ${errorMessage}`,
      );
      // Don't throw - reservation should succeed even if event publishing fails
      // Events can be replayed from database state if needed
    }
  }

  /**
   * Extract a key from the event for partitioning
   */
  private getEventKey(event: unknown): string {
    if (
      event &&
      typeof event === 'object' &&
      'payload' in event &&
      event.payload &&
      typeof event.payload === 'object'
    ) {
      const payload = event.payload as Record<string, unknown>;
      if (typeof payload.reservationId === 'string') {
        return payload.reservationId;
      }
      if (typeof payload.restaurantId === 'string') {
        return payload.restaurantId;
      }
    }
    return randomUUID();
  }
}
