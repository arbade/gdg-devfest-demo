import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { RetryQueueService, RetryJobData } from '../retry.queue';
import { Queue, Job } from 'bull';

describe('RetryQueueService', () => {
  let service: RetryQueueService;
  let mockQueue: jest.Mocked<Queue<RetryJobData>>;

  beforeEach(async () => {
    mockQueue = {
      add: jest.fn(),
      getJobs: jest.fn(),
      getWaitingCount: jest.fn(),
      getActiveCount: jest.fn(),
      getCompletedCount: jest.fn(),
      getFailedCount: jest.fn(),
      getDelayedCount: jest.fn(),
      clean: jest.fn(),
    } as unknown as jest.Mocked<Queue<RetryJobData>>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RetryQueueService,
        {
          provide: getQueueToken('notification-retry'),
          useValue: mockQueue,
        },
      ],
    }).compile();

    service = module.get<RetryQueueService>(RetryQueueService);
  });

  describe('scheduleRetry', () => {
    it('should schedule a retry with correct delay for attempt 0', async () => {
      const mockJob = { id: 'job-1', data: {} } as Job<RetryJobData>;
      mockQueue.add.mockResolvedValue(mockJob);

      const result = await service.scheduleRetry('notification-1', 0, 'SMTP error');

      expect(mockQueue.add).toHaveBeenCalledWith(
        'retry-notification',
        {
          notificationId: 'notification-1',
          attemptNumber: 1,
          previousError: 'SMTP error',
        },
        expect.objectContaining({
          delay: 60000, // 1 minute
          jobId: 'retry-notification-1-1',
        }),
      );
      expect(result).toBe(mockJob);
    });

    it('should schedule with 5 minute delay for attempt 1', async () => {
      const mockJob = { id: 'job-2', data: {} } as Job<RetryJobData>;
      mockQueue.add.mockResolvedValue(mockJob);

      await service.scheduleRetry('notification-1', 1);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'retry-notification',
        expect.objectContaining({ attemptNumber: 2 }),
        expect.objectContaining({
          delay: 300000, // 5 minutes
        }),
      );
    });

    it('should schedule with 30 minute delay for attempt 2', async () => {
      const mockJob = { id: 'job-3', data: {} } as Job<RetryJobData>;
      mockQueue.add.mockResolvedValue(mockJob);

      await service.scheduleRetry('notification-1', 2);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'retry-notification',
        expect.objectContaining({ attemptNumber: 3 }),
        expect.objectContaining({
          delay: 1800000, // 30 minutes
        }),
      );
    });

    it('should return null if max retries exceeded', async () => {
      const result = await service.scheduleRetry('notification-1', 3);

      expect(result).toBeNull();
      expect(mockQueue.add).not.toHaveBeenCalled();
    });
  });

  describe('cancelRetry', () => {
    it('should cancel pending retry jobs', async () => {
      const mockJobs = [
        {
          id: 'job-1',
          data: { notificationId: 'notification-1' },
          remove: jest.fn().mockResolvedValue(undefined),
        },
        {
          id: 'job-2',
          data: { notificationId: 'notification-2' },
          remove: jest.fn().mockResolvedValue(undefined),
        },
      ] as unknown as Job<RetryJobData>[];

      mockQueue.getJobs.mockResolvedValue(mockJobs);

      const result = await service.cancelRetry('notification-1');

      expect(result).toBe(true);
      expect(mockJobs[0].remove).toHaveBeenCalled();
      expect(mockJobs[1].remove).not.toHaveBeenCalled();
    });

    it('should return false if no jobs found', async () => {
      mockQueue.getJobs.mockResolvedValue([]);

      const result = await service.cancelRetry('notification-1');

      expect(result).toBe(false);
    });
  });

  describe('getQueueStats', () => {
    it('should return queue statistics', async () => {
      mockQueue.getWaitingCount.mockResolvedValue(5);
      mockQueue.getActiveCount.mockResolvedValue(2);
      mockQueue.getCompletedCount.mockResolvedValue(100);
      mockQueue.getFailedCount.mockResolvedValue(10);
      mockQueue.getDelayedCount.mockResolvedValue(3);

      const stats = await service.getQueueStats();

      expect(stats).toEqual({
        waiting: 5,
        active: 2,
        completed: 100,
        failed: 10,
        delayed: 3,
      });
    });
  });

  describe('getPendingRetries', () => {
    it('should return pending retries for a notification', async () => {
      const mockJobs = [
        { id: 'job-1', data: { notificationId: 'notification-1' } },
        { id: 'job-2', data: { notificationId: 'notification-2' } },
        { id: 'job-3', data: { notificationId: 'notification-1' } },
      ] as Job<RetryJobData>[];

      mockQueue.getJobs.mockResolvedValue(mockJobs);

      const result = await service.getPendingRetries('notification-1');

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('job-1');
      expect(result[1].id).toBe('job-3');
    });
  });

  describe('cleanOldJobs', () => {
    it('should clean old completed and failed jobs', async () => {
      mockQueue.clean.mockResolvedValue([]);

      await service.cleanOldJobs(24 * 60 * 60 * 1000);

      expect(mockQueue.clean).toHaveBeenCalledTimes(2);
      expect(mockQueue.clean).toHaveBeenCalledWith(expect.any(Number), 'completed');
      expect(mockQueue.clean).toHaveBeenCalledWith(expect.any(Number), 'failed');
    });
  });
});
