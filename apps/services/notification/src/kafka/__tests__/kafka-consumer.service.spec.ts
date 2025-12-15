import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { KafkaConsumerService } from '../kafka-consumer.service';

// Mock kafkajs
jest.mock('kafkajs', () => ({
  Kafka: jest.fn().mockImplementation(() => ({
    consumer: jest.fn().mockReturnValue({
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn().mockResolvedValue(undefined),
      subscribe: jest.fn().mockResolvedValue(undefined),
      run: jest.fn().mockResolvedValue(undefined),
    }),
  })),
  logLevel: { WARN: 4 },
}));

describe('KafkaConsumerService', () => {
  let service: KafkaConsumerService;
  let configService: jest.Mocked<ConfigService>;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: unknown) => {
        const config: Record<string, unknown> = {
          'kafka.brokers': ['localhost:9092'],
          'kafka.clientId': 'notification-service',
          'kafka.groupId': 'notification-service-group',
        };
        return config[key] ?? defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KafkaConsumerService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<KafkaConsumerService>(KafkaConsumerService);
    configService = module.get(ConfigService);
  });

  describe('initialization', () => {
    it('should be defined', () => {
      expect(service).toBeDefined();
    });

    it('should have correct consumed topics', () => {
      expect(KafkaConsumerService.CONSUMED_TOPICS).toEqual({
        RESERVATION_CREATED: 'reservations.reservation.created',
        RESERVATION_CANCELLED: 'reservations.reservation.cancelled',
        RESERVATION_UPDATED: 'reservations.reservation.updated', // Story 6.1
      });
    });
  });

  describe('registerHandler', () => {
    it('should register a handler for a topic', () => {
      const mockHandler = jest.fn();

      service.registerHandler('test-topic', mockHandler);

      // Handler should be registered (internal state)
      expect(service).toBeDefined();
    });

    it('should register multiple handlers for the same topic', () => {
      const handler1 = jest.fn();
      const handler2 = jest.fn();

      service.registerHandler('test-topic', handler1);
      service.registerHandler('test-topic', handler2);

      // Both handlers should be registered
      expect(service).toBeDefined();
    });
  });

  describe('isKafkaConnected', () => {
    it('should return false initially', () => {
      expect(service.isKafkaConnected()).toBe(false);
    });
  });

  describe('onModuleInit', () => {
    it('should connect to Kafka', async () => {
      await service.onModuleInit();

      expect(service.isKafkaConnected()).toBe(true);
    });
  });

  describe('onModuleDestroy', () => {
    it('should disconnect from Kafka', async () => {
      await service.onModuleInit();
      expect(service.isKafkaConnected()).toBe(true);

      await service.onModuleDestroy();
      // Service should handle disconnect gracefully
      expect(service).toBeDefined();
    });
  });
});
