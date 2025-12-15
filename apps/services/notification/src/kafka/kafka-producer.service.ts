import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Producer, logLevel } from 'kafkajs';
import { randomUUID } from 'crypto';
import { NotificationStatusChangedEvent } from './events';

/**
 * Kafka producer service for publishing notification events
 */
@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private kafka: Kafka;
  private producer: Producer;
  private isConnected = false;

  // Topic names for notification events (published)
  static readonly PUBLISHED_TOPICS = {
    NOTIFICATION_STATUS_CHANGED: 'notifications.notification.status-changed',
  } as const;

  constructor(private configService: ConfigService) {
    const brokers = this.configService.get<string[]>('kafka.brokers', [
      'localhost:9092',
    ]);
    const clientId = this.configService.get<string>(
      'kafka.clientId',
      'notification-service',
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
        'Failed to connect Kafka producer - events will not be published',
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
   * Check if Kafka producer is connected
   */
  isKafkaConnected(): boolean {
    return this.isConnected;
  }

  /**
   * Publish notification status changed event
   */
  async publishNotificationStatusChanged(
    event: NotificationStatusChangedEvent,
  ): Promise<void> {
    await this.publish(
      KafkaProducerService.PUBLISHED_TOPICS.NOTIFICATION_STATUS_CHANGED,
      event,
    );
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
    const existingMetadata =
      'metadata' in event &&
      event.metadata &&
      typeof event.metadata === 'object'
        ? (event.metadata as Record<string, unknown>)
        : {};

    const enrichedEvent = {
      ...event,
      metadata: {
        ...existingMetadata,
        correlationId,
        source: 'notification-service',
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
      this.logger.debug(
        `Published event ${event.type} to ${topic} [correlationId: ${correlationId}]`,
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Failed to publish event ${event.type} to ${topic}: ${errorMessage}`,
      );
      // Don't throw - notification processing should succeed even if event publishing fails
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
      if (typeof payload.notificationId === 'string') {
        return payload.notificationId;
      }
      if (typeof payload.reservationId === 'string') {
        return payload.reservationId;
      }
    }
    return randomUUID();
  }
}
