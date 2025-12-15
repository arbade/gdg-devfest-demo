import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { HealthController } from '../health.controller';

describe('HealthController', () => {
  let controller: HealthController;
  let prismaService: jest.Mocked<PrismaService>;
  let redisService: jest.Mocked<RedisService>;

  beforeEach(async () => {
    const mockPrismaService = {
      $queryRaw: jest.fn(),
    };

    const mockRedisService = {
      getClient: jest.fn().mockReturnValue({
        ping: jest.fn(),
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
    prismaService = module.get(PrismaService);
    redisService = module.get(RedisService);
  });

  describe('check', () => {
    it('should return healthy status', () => {
      const result = controller.check();

      expect(result.status).toBe('ok');
      expect(result.service).toBe('reservation-service');
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('live', () => {
    it('should return alive status', () => {
      const result = controller.live();

      expect(result.status).toBe('alive');
      expect(result.service).toBe('reservation-service');
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('ready', () => {
    it('should return ready when database and redis are healthy', async () => {
      (prismaService.$queryRaw as jest.Mock).mockResolvedValue([{ '?column?': 1 }]);
      (redisService.getClient().ping as jest.Mock).mockResolvedValue('PONG');

      const result = await controller.ready();

      expect(result.status).toBe('ready');
      expect(result.checks.database).toBe('healthy');
      expect(result.checks.redis).toBe('healthy');
    });

    it('should throw ServiceUnavailableException when database is unhealthy', async () => {
      (prismaService.$queryRaw as jest.Mock).mockRejectedValue(new Error('DB error'));
      (redisService.getClient().ping as jest.Mock).mockResolvedValue('PONG');

      await expect(controller.ready()).rejects.toThrow(ServiceUnavailableException);
    });

    it('should throw ServiceUnavailableException when redis is unhealthy', async () => {
      (prismaService.$queryRaw as jest.Mock).mockResolvedValue([{ '?column?': 1 }]);
      (redisService.getClient().ping as jest.Mock).mockRejectedValue(new Error('Redis error'));

      await expect(controller.ready()).rejects.toThrow(ServiceUnavailableException);
    });

    it('should throw ServiceUnavailableException when both are unhealthy', async () => {
      (prismaService.$queryRaw as jest.Mock).mockRejectedValue(new Error('DB error'));
      (redisService.getClient().ping as jest.Mock).mockRejectedValue(new Error('Redis error'));

      await expect(controller.ready()).rejects.toThrow(ServiceUnavailableException);
    });
  });
});
