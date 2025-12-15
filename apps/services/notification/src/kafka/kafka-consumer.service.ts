import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Consumer, EachMessagePayload, logLevel } from 'kafkajs';

/**
 * Handler function type for Kafka messages
 */
export type MessageHandler = (
  topic: string,
  partition: number,
  message: {
    key: string | null;
    value: unknown;
    headers: Record<string, string | undefined>;
    timestamp: string;
    offset: string;
  },
) => Promise<void>;

/**
 * Kafka consumer service for receiving events from other services
 */
@Injectable()
export class KafkaConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaConsumerService.name);
  private kafka: Kafka;
  private consumer: Consumer;
  private isConnected = false;
  private handlers: Map<string, MessageHandler[]> = new Map();

  // Topic names for reservation events (consumed)
  static readonly CONSUMED_TOPICS = {
    RESERVATION_CREATED: 'reservations.reservation.created',
    RESERVATION_CANCELLED: 'reservations.reservation.cancelled',
    RESERVATION_UPDATED: 'reservations.reservation.updated', // Story 6.1
  } as const;

  constructor(private configService: ConfigService) {
    const brokers = this.configService.get<string[]>('kafka.brokers', [
      'localhost:9092',
    ]);
    const clientId = this.configService.get<string>(
      'kafka.clientId',
      'notification-service',
    );
    const groupId = this.configService.get<string>(
      'kafka.groupId',
      'notification-service-group',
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

    this.consumer = this.kafka.consumer({
      groupId,
      sessionTimeout: 30000,
      heartbeatInterval: 10000,
    });
  }

  async onModuleInit() {
    try {
      await this.consumer.connect();
      this.isConnected = true;
      this.logger.log('Kafka consumer connected');

      // Subscribe to reservation event topics
      await this.subscribeToTopics([
        KafkaConsumerService.CONSUMED_TOPICS.RESERVATION_CREATED,
        KafkaConsumerService.CONSUMED_TOPICS.RESERVATION_CANCELLED,
        KafkaConsumerService.CONSUMED_TOPICS.RESERVATION_UPDATED, // Story 6.1
      ]);

      // Start consuming messages
      await this.startConsuming();
    } catch (error) {
      this.logger.warn(
        'Failed to connect Kafka consumer - events will not be received',
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }

  async onModuleDestroy() {
    try {
      if (this.isConnected) {
        await this.consumer.disconnect();
        this.logger.log('Kafka consumer disconnected');
      }
    } catch (error) {
      this.logger.error(
        'Error disconnecting Kafka consumer',
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }

  /**
   * Check if Kafka consumer is connected
   */
  isKafkaConnected(): boolean {
    return this.isConnected;
  }

  /**
   * Register a handler for a specific topic
   * @param topic Topic name
   * @param handler Handler function
   */
  registerHandler(topic: string, handler: MessageHandler): void {
    const existingHandlers = this.handlers.get(topic) || [];
    existingHandlers.push(handler);
    this.handlers.set(topic, existingHandlers);
    this.logger.debug(`Registered handler for topic: ${topic}`);
  }

  /**
   * Subscribe to multiple topics
   * @param topics Array of topic names
   */
  private async subscribeToTopics(topics: string[]): Promise<void> {
    for (const topic of topics) {
      try {
        await this.consumer.subscribe({
          topic,
          fromBeginning: false,
        });
        this.logger.log(`Subscribed to topic: ${topic}`);
      } catch (error) {
        this.logger.error(
          `Failed to subscribe to topic ${topic}`,
          error instanceof Error ? error.message : 'Unknown error',
        );
      }
    }
  }

  /**
   * Start consuming messages
   */
  private async startConsuming(): Promise<void> {
    await this.consumer.run({
      eachMessage: async (payload: EachMessagePayload) => {
        await this.handleMessage(payload);
      },
    });
  }

  /**
   * Handle incoming message
   */
  private async handleMessage(payload: EachMessagePayload): Promise<void> {
    const { topic, partition, message } = payload;
    const correlationId =
      message.headers?.['correlation-id']?.toString() || 'unknown';

    try {
      const value = message.value ? JSON.parse(message.value.toString()) : null;
      const key = message.key?.toString() || null;
      const headers: Record<string, string | undefined> = {};

      // Convert headers to string map
      if (message.headers) {
        for (const [headerKey, headerValue] of Object.entries(message.headers)) {
          headers[headerKey] = headerValue?.toString();
        }
      }

      this.logger.debug(
        `Received message from ${topic}:${partition} [correlationId: ${correlationId}]`,
      );

      // Find and execute handlers for this topic
      const handlers = this.handlers.get(topic) || [];

      if (handlers.length === 0) {
        this.logger.warn(`No handlers registered for topic: ${topic}`);
        return;
      }

      for (const handler of handlers) {
        try {
          await handler(topic, partition, {
            key,
            value,
            headers,
            timestamp: message.timestamp,
            offset: message.offset,
          });
        } catch (handlerError) {
          this.logger.error(
            `Handler error for ${topic} [correlationId: ${correlationId}]`,
            handlerError instanceof Error ? handlerError.stack : 'Unknown error',
          );
          // Continue with other handlers even if one fails
        }
      }
    } catch (error) {
      this.logger.error(
        `Error processing message from ${topic}:${partition} [correlationId: ${correlationId}]`,
        error instanceof Error ? error.stack : 'Unknown error',
      );
      // Don't throw - acknowledge the message to prevent infinite retry
      // Failed messages should be handled by dead letter queue (DLQ) in production
    }
  }
}
