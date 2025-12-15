import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { Queue, Job } from 'bull';
import {
  ReminderQueueService,
  ReminderJobData,
  calculateReminderDelay,
  REMINDER_DELAY_MS,
  REMINDER_HOURS_BEFORE,
} from '../reminder.queue';

describe('ReminderQueueService', () => {
  let service: ReminderQueueService;
  let mockQueue: jest.Mocked<Queue<ReminderJobData>>;

  const createMockJob = (
    id: string,
    data: ReminderJobData,
    state: string = 'delayed',
  ): Partial<Job<ReminderJobData>> => ({
    id,
    data,
    getState: jest.fn().mockResolvedValue(state),
    remove: jest.fn().mockResolvedValue(undefined),
  });

  const createValidReminderData = (
    reservationId: string,
    hoursFromNow: number = 48,
  ): ReminderJobData => {
    const slotStart = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
    return {
      reservationId,
      userId: 'user-123',
      guestInfo: {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+15551234567',
      },
      reservationDetails: {
        restaurantName: 'The Italian Place',
        restaurantAddress: '123 Main St',
        restaurantPhone: '+15559876543',
        slotStart: slotStart.toISOString(),
        partySize: 4,
        confirmationCode: 'ABC123',
      },
      scheduledAt: new Date().toISOString(),
    };
  };

  beforeEach(async () => {
    mockQueue = {
      add: jest.fn(),
      getJob: jest.fn(),
      getWaitingCount: jest.fn().mockResolvedValue(0),
      getActiveCount: jest.fn().mockResolvedValue(0),
      getCompletedCount: jest.fn().mockResolvedValue(0),
      getFailedCount: jest.fn().mockResolvedValue(0),
      getDelayedCount: jest.fn().mockResolvedValue(0),
    } as unknown as jest.Mocked<Queue<ReminderJobData>>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReminderQueueService,
        {
          provide: getQueueToken('reservation-reminder'),
          useValue: mockQueue,
        },
      ],
    }).compile();

    service = module.get<ReminderQueueService>(ReminderQueueService);
  });

  describe('calculateReminderDelay', () => {
    it('should return delay for reservation more than 24 hours away', () => {
      const hoursFromNow = 48;
      const reservationTime = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
      const delay = calculateReminderDelay(reservationTime);

      expect(delay).not.toBeNull();
      // Delay should be approximately (48 - 24) * 60 * 60 * 1000 = 24 hours in ms
      // Allow 1 minute tolerance for test execution time
      const expectedDelay = (hoursFromNow - REMINDER_HOURS_BEFORE) * 60 * 60 * 1000;
      expect(delay).toBeGreaterThan(expectedDelay - 60000);
      expect(delay).toBeLessThan(expectedDelay + 60000);
    });

    it('should return null for reservation exactly 24 hours away', () => {
      // Just under 24 hours - reminder time would be in the past
      const reservationTime = new Date(Date.now() + REMINDER_DELAY_MS - 1000);
      const delay = calculateReminderDelay(reservationTime);

      expect(delay).toBeNull();
    });

    it('should return null for reservation less than 24 hours away', () => {
      const hoursFromNow = 12;
      const reservationTime = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
      const delay = calculateReminderDelay(reservationTime);

      expect(delay).toBeNull();
    });

    it('should return null for past reservation', () => {
      const reservationTime = new Date(Date.now() - 60 * 60 * 1000);
      const delay = calculateReminderDelay(reservationTime);

      expect(delay).toBeNull();
    });

    it('should handle string dates', () => {
      const hoursFromNow = 48;
      const reservationTime = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000);
      const delay = calculateReminderDelay(reservationTime.toISOString());

      expect(delay).not.toBeNull();
      const expectedDelay = (hoursFromNow - REMINDER_HOURS_BEFORE) * 60 * 60 * 1000;
      expect(delay).toBeGreaterThan(expectedDelay - 60000);
      expect(delay).toBeLessThan(expectedDelay + 60000);
    });

    it('should return small delay for reservation just over 24 hours away', () => {
      // 24 hours + 5 minutes from now
      const reservationTime = new Date(Date.now() + REMINDER_DELAY_MS + 5 * 60 * 1000);
      const delay = calculateReminderDelay(reservationTime);

      expect(delay).not.toBeNull();
      // Delay should be approximately 5 minutes
      expect(delay).toBeGreaterThan(4 * 60 * 1000);
      expect(delay).toBeLessThan(6 * 60 * 1000);
    });
  });

  describe('scheduleReminder', () => {
    it('should schedule reminder for reservation more than 24 hours away', async () => {
      const data = createValidReminderData('res-123', 48);
      const mockJob = createMockJob('reminder-res-123', data);
      mockQueue.add.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const result = await service.scheduleReminder(data);

      expect(result).not.toBeNull();
      expect(mockQueue.add).toHaveBeenCalledWith(
        'send-reminder',
        expect.objectContaining({
          reservationId: 'res-123',
          scheduledAt: expect.any(String),
        }),
        expect.objectContaining({
          delay: expect.any(Number),
          jobId: 'reminder-res-123',
          removeOnComplete: true,
          removeOnFail: false,
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 60000,
          },
        }),
      );
    });

    it('should return null for reservation less than 24 hours away (AC6)', async () => {
      const data = createValidReminderData('res-123', 12);

      const result = await service.scheduleReminder(data);

      expect(result).toBeNull();
      expect(mockQueue.add).not.toHaveBeenCalled();
    });

    it('should use reservation ID in job ID', async () => {
      const data = createValidReminderData('unique-res-456', 48);
      const mockJob = createMockJob('reminder-unique-res-456', data);
      mockQueue.add.mockResolvedValue(mockJob as Job<ReminderJobData>);

      await service.scheduleReminder(data);

      expect(mockQueue.add).toHaveBeenCalledWith(
        'send-reminder',
        expect.any(Object),
        expect.objectContaining({
          jobId: 'reminder-unique-res-456',
        }),
      );
    });

    it('should set scheduledAt timestamp', async () => {
      const data = createValidReminderData('res-123', 48);
      const mockJob = createMockJob('reminder-res-123', data);
      mockQueue.add.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const beforeSchedule = new Date().toISOString();
      await service.scheduleReminder(data);
      const afterSchedule = new Date().toISOString();

      expect(mockQueue.add).toHaveBeenCalledWith(
        'send-reminder',
        expect.objectContaining({
          scheduledAt: expect.any(String),
        }),
        expect.any(Object),
      );

      const calledData = mockQueue.add.mock.calls[0][1] as ReminderJobData;
      expect(calledData.scheduledAt >= beforeSchedule).toBe(true);
      expect(calledData.scheduledAt <= afterSchedule).toBe(true);
    });
  });

  describe('cancelReminder', () => {
    it('should cancel pending reminder job (AC5)', async () => {
      const mockJob = createMockJob('reminder-res-123', createValidReminderData('res-123'), 'delayed');
      mockQueue.getJob.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const result = await service.cancelReminder('res-123');

      expect(result).toBe(true);
      expect(mockQueue.getJob).toHaveBeenCalledWith('reminder-res-123');
      expect(mockJob.remove).toHaveBeenCalled();
    });

    it('should cancel waiting reminder job', async () => {
      const mockJob = createMockJob('reminder-res-123', createValidReminderData('res-123'), 'waiting');
      mockQueue.getJob.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const result = await service.cancelReminder('res-123');

      expect(result).toBe(true);
      expect(mockJob.remove).toHaveBeenCalled();
    });

    it('should return false if job not found', async () => {
      mockQueue.getJob.mockResolvedValue(null);

      const result = await service.cancelReminder('res-123');

      expect(result).toBe(false);
    });

    it('should return false if job is already processing', async () => {
      const mockJob = createMockJob('reminder-res-123', createValidReminderData('res-123'), 'active');
      mockQueue.getJob.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const result = await service.cancelReminder('res-123');

      expect(result).toBe(false);
      expect(mockJob.remove).not.toHaveBeenCalled();
    });

    it('should return false if job is completed', async () => {
      const mockJob = createMockJob('reminder-res-123', createValidReminderData('res-123'), 'completed');
      mockQueue.getJob.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const result = await service.cancelReminder('res-123');

      expect(result).toBe(false);
      expect(mockJob.remove).not.toHaveBeenCalled();
    });

    it('should handle errors gracefully', async () => {
      mockQueue.getJob.mockRejectedValue(new Error('Redis error'));

      const result = await service.cancelReminder('res-123');

      expect(result).toBe(false);
    });
  });

  describe('hasScheduledReminder', () => {
    it('should return true for delayed job', async () => {
      const mockJob = createMockJob('reminder-res-123', createValidReminderData('res-123'), 'delayed');
      mockQueue.getJob.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const result = await service.hasScheduledReminder('res-123');

      expect(result).toBe(true);
    });

    it('should return true for waiting job', async () => {
      const mockJob = createMockJob('reminder-res-123', createValidReminderData('res-123'), 'waiting');
      mockQueue.getJob.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const result = await service.hasScheduledReminder('res-123');

      expect(result).toBe(true);
    });

    it('should return false for active job', async () => {
      const mockJob = createMockJob('reminder-res-123', createValidReminderData('res-123'), 'active');
      mockQueue.getJob.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const result = await service.hasScheduledReminder('res-123');

      expect(result).toBe(false);
    });

    it('should return false when job not found', async () => {
      mockQueue.getJob.mockResolvedValue(null);

      const result = await service.hasScheduledReminder('res-123');

      expect(result).toBe(false);
    });

    it('should handle errors gracefully', async () => {
      mockQueue.getJob.mockRejectedValue(new Error('Redis error'));

      const result = await service.hasScheduledReminder('res-123');

      expect(result).toBe(false);
    });
  });

  describe('getQueueStats', () => {
    it('should return queue statistics', async () => {
      mockQueue.getWaitingCount.mockResolvedValue(5);
      mockQueue.getActiveCount.mockResolvedValue(2);
      mockQueue.getCompletedCount.mockResolvedValue(100);
      mockQueue.getFailedCount.mockResolvedValue(3);
      mockQueue.getDelayedCount.mockResolvedValue(10);

      const stats = await service.getQueueStats();

      expect(stats).toEqual({
        waiting: 5,
        active: 2,
        completed: 100,
        failed: 3,
        delayed: 10,
      });
    });
  });

  describe('getPendingReminder', () => {
    it('should return job if pending', async () => {
      const data = createValidReminderData('res-123');
      const mockJob = createMockJob('reminder-res-123', data, 'delayed');
      mockQueue.getJob.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const result = await service.getPendingReminder('res-123');

      expect(result).not.toBeNull();
      expect(result?.id).toBe('reminder-res-123');
    });

    it('should return null if job not pending', async () => {
      const mockJob = createMockJob('reminder-res-123', createValidReminderData('res-123'), 'completed');
      mockQueue.getJob.mockResolvedValue(mockJob as Job<ReminderJobData>);

      const result = await service.getPendingReminder('res-123');

      expect(result).toBeNull();
    });

    it('should return null if job not found', async () => {
      mockQueue.getJob.mockResolvedValue(null);

      const result = await service.getPendingReminder('res-123');

      expect(result).toBeNull();
    });
  });
});
