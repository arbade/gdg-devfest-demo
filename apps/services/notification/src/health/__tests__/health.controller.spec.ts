import { Test, TestingModule } from '@nestjs/testing';
import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from '../health.controller';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { KafkaConsumerService } from '../../kafka/kafka-consumer.service';

describe('HealthController', () => {
  let controller: HealthController;
  let prismaService: jest.Mocked<PrismaService>;
  let redisService: jest.Mocked<RedisService>;
  let kafkaConsumerService: jest.Mocked<KafkaConsumerService>;

  beforeEach(async () => {
    const mockPrismaService = {
      $queryRaw: jest.fn(),
    };

    const mockRedisService = {
      getClient: jest.fn().mockReturnValue({
        ping: jest.fn(),
      }),
    };

    const mockKafkaConsumerService = {
      isKafkaConnected: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: RedisService, useValue: mockRedisService },
        { provide: KafkaConsumerService, useValue: mockKafkaConsumerService },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
    prismaService = module.get(PrismaService);
    redisService = module.get(RedisService);
    kafkaConsumerService = module.get(KafkaConsumerService);
  });

  describe('check', () => {
    it('should return healthy status', () => {
      const result = controller.check();

      expect(result.status).toBe('ok');
      expect(result.service).toBe('notification-service');
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('live', () => {
    it('should return alive status', () => {
      const result = controller.live();

      expect(result.status).toBe('alive');
      expect(result.service).toBe('notification-service');
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('ready', () => {
    it('should return ready when database, redis, and kafka are healthy', async () => {
      (prismaService.$queryRaw as jest.Mock).mockResolvedValue([{ '?column?': 1 }]);
      (redisService.getClient().ping as jest.Mock).mockResolvedValue('PONG');
      (kafkaConsumerService.isKafkaConnected as jest.Mock).mockReturnValue(true);

      const result = await controller.ready();

      expect(result.status).toBe('ready');
      expect(result.checks.database).toBe('healthy');
      expect(result.checks.redis).toBe('healthy');
      expect(result.checks.kafka).toBe('healthy');
    });

    it('should throw ServiceUnavailableException when database is unhealthy', async () => {
      (prismaService.$queryRaw as jest.Mock).mockRejectedValue(new Error('DB error'));
      (redisService.getClient().ping as jest.Mock).mockResolvedValue('PONG');
      (kafkaConsumerService.isKafkaConnected as jest.Mock).mockReturnValue(true);

      await expect(controller.ready()).rejects.toThrow(ServiceUnavailableException);
    });

    it('should throw ServiceUnavailableException when redis is unhealthy', async () => {
      (prismaService.$queryRaw as jest.Mock).mockResolvedValue([{ '?column?': 1 }]);
      (redisService.getClient().ping as jest.Mock).mockRejectedValue(new Error('Redis error'));
      (kafkaConsumerService.isKafkaConnected as jest.Mock).mockReturnValue(true);

      await expect(controller.ready()).rejects.toThrow(ServiceUnavailableException);
    });

    it('should throw ServiceUnavailableException when kafka is unhealthy', async () => {
      (prismaService.$queryRaw as jest.Mock).mockResolvedValue([{ '?column?': 1 }]);
      (redisService.getClient().ping as jest.Mock).mockResolvedValue('PONG');
      (kafkaConsumerService.isKafkaConnected as jest.Mock).mockReturnValue(false);

      await expect(controller.ready()).rejects.toThrow(ServiceUnavailableException);
    });

    it('should throw ServiceUnavailableException when all are unhealthy', async () => {
      (prismaService.$queryRaw as jest.Mock).mockRejectedValue(new Error('DB error'));
      (redisService.getClient().ping as jest.Mock).mockRejectedValue(new Error('Redis error'));
      (kafkaConsumerService.isKafkaConnected as jest.Mock).mockReturnValue(false);

      await expect(controller.ready()).rejects.toThrow(ServiceUnavailableException);
    });
  });
});
