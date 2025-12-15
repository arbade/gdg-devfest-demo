import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Kafka, Consumer, Producer } from 'kafkajs';

@Injectable()
export class KafkaService implements OnModuleInit {
  private readonly logger = new Logger(KafkaService.name);
  private kafka: Kafka;
  private consumer: Consumer;
  private producer: Producer;

  constructor(
    private configService: ConfigService,
    private eventEmitter: EventEmitter2,
  ) {}

  async onModuleInit() {
    const kafkaConfig = this.configService.get('kafka');
    this.kafka = new Kafka({
      clientId: kafkaConfig.clientId,
      brokers: kafkaConfig.brokers,
    });
    this.consumer = this.kafka.consumer({ groupId: kafkaConfig.groupId });
    this.producer = this.kafka.producer();

    await this.connect();
    await this.subscribeToTopics();
  }

  private async connect() {
    try {
      await this.consumer.connect();
      await this.producer.connect();
      this.logger.log('Connected to Kafka');
    } catch (error) {
      this.logger.error('Failed to connect to Kafka:', error);
      throw error;
    }
  }

  private async subscribeToTopics() {
    try {
      await this.consumer.subscribe({ topic: 'reservations', fromBeginning: false });
      this.logger.log('Subscribed to reservations topic');

      await this.consumer.run({
        eachMessage: async ({ topic, partition, message }) => {
          await this.handleMessage(topic, message);
        },
      });
    } catch (error) {
      this.logger.error('Failed to subscribe to topics:', error);
      throw error;
    }
  }

  private async handleMessage(topic: string, message: any) {
    try {
      const messageValue = JSON.parse(message.value.toString());
      this.logger.debug(`Received message from topic ${topic}:`, messageValue);

      // Emit event based on message type
      switch (messageValue.eventType) {
        case 'RESERVATION_CREATED':
          this.eventEmitter.emit('reservation.created', messageValue.data);
          break;
        case 'RESERVATION_UPDATED':
          this.eventEmitter.emit('reservation.updated', messageValue.data);
          break;
        case 'RESERVATION_CANCELLED':
          this.eventEmitter.emit('reservation.cancelled', messageValue.data);
          break;
        default:
          this.logger.warn(`Unknown event type: ${messageValue.eventType}`);
      }
    } catch (error) {
      this.logger.error('Error handling Kafka message:', error);
    }
  }

  async publish(topic: string, message: any) {
    try {
      await this.producer.send({
        topic,
        messages: [{ value: JSON.stringify(message) }],
      });
      this.logger.debug(`Published message to topic ${topic}`);
    } catch (error) {
      this.logger.error(`Failed to publish message to topic ${topic}:`, error);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.consumer.disconnect();
    await this.producer.disconnect();
  }
}
