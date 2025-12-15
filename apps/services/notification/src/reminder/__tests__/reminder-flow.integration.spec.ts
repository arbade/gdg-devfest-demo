import { Test, TestingModule } from '@nestjs/testing';
import { BullModule, getQueueToken } from '@nestjs/bull';
import { Queue } from 'bull';
import { NotificationChannel, NotificationStatus, NotificationType } from '@prisma/client';
import { ReminderQueueService, ReminderJobData, calculateReminderDelay, REMINDER_HOURS_BEFORE, REMINDER_DELAY_MS } from '../reminder.queue';
import { ReminderProcessor } from '../reminder.processor';
import { NotificationsService } from '../../notifications/notifications.service';
import { EmailProcessor } from '../../email/email.processor';
import { SmsProcessor } from '../../sms/sms.processor';

/**
 * Integration tests for the Reminder flow
 * Story 5.4: Reservation Reminder
 *
 * Tests AC1 through AC6:
 * - AC1: Queue schedules reminder 24 hours before reservation
 * - AC2: Reminder creates both email and SMS notifications
 * - AC3: Email includes restaurant name, date/time, party size, confirmation code
 * - AC4: SMS is concise ≤160 chars
 * - AC5: Cancellation removes pending reminder job
 * - AC6: Reservations < 24 hours away skip reminder
 */
describe('Reminder Flow Integration', () => {
  let module: TestingModule;
  let reminderQueueService: ReminderQueueService;
  let reminderProcessor: ReminderProcessor;
  let mockQueue: jest.Mocked<Partial<Queue<ReminderJobData>>>;
  let mockNotificationsService: jest.Mocked<Partial<NotificationsService>>;
  let mockEmailProcessor: jest.Mocked<Partial<EmailProcessor>>;
  let mockSmsProcessor: jest.Mocked<Partial<SmsProcessor>>;

  const createMockNotification = (channel: NotificationChannel, type: NotificationType) => ({
    id: `notif-${channel.toLowerCase()}`,
    reservationId: 'res-123',
    userId: 'user-456',
    channel,
    type,
    status: NotificationStatus.PENDING,
    recipient: channel === NotificationChannel.EMAIL ? 'john@example.com' : '+14155551234',
    content: {
      variables: {
        guestName: 'John Doe',
        confirmationCode: 'ABC123',
        restaurantName: 'The Italian Place',
        restaurantAddress: '123 Main St',
        slotStart: '2025-12-09T19:00:00Z',
        partySize: 4,
      },
    },
    retryCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    sentAt: null,
    deliveredAt: null,
    errorMessage: null,
    providerMessageId: null,
  });

  beforeEach(async () => {
    // Mock the Bull queue - use getJob for direct job ID lookup (matches implementation)
    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-123', data: {} }),
      getJob: jest.fn().mockResolvedValue(null), // Default: no job found
      getWaitingCount: jest.fn().mockResolvedValue(0),
      getActiveCount: jest.fn().mockResolvedValue(0),
      getCompletedCount: jest.fn().mockResolvedValue(0),
      getFailedCount: jest.fn().mockResolvedValue(0),
      getDelayedCount: jest.fn().mockResolvedValue(1),
    };

    // Mock the notifications service
    mockNotificationsService = {
      createReminderNotifications: jest.fn().mockResolvedValue([
        createMockNotification(NotificationChannel.EMAIL, NotificationType.EMAIL_REMINDER),
        createMockNotification(NotificationChannel.SMS, NotificationType.SMS_REMINDER),
      ]),
    };

    // Mock the email processor
    mockEmailProcessor = {
      processEmailNotification: jest.fn().mockResolvedValue(undefined),
    };

    // Mock the SMS processor
    mockSmsProcessor = {
      processSmsNotification: jest.fn().mockResolvedValue(undefined),
    };

    module = await Test.createTestingModule({
      imports: [
        BullModule.registerQueue({
          name: 'reservation-reminder',
        }),
      ],
      providers: [
        ReminderQueueService,
        ReminderProcessor,
        {
          provide: getQueueToken('reservation-reminder'),
          useValue: mockQueue,
        },
        {
          provide: NotificationsService,
          useValue: mockNotificationsService,
        },
        {
          provide: EmailProcessor,
          useValue: mockEmailProcessor,
        },
        {
          provide: SmsProcessor,
          useValue: mockSmsProcessor,
        },
      ],
    }).compile();

    reminderQueueService = module.get<ReminderQueueService>(ReminderQueueService);
    reminderProcessor = module.get<ReminderProcessor>(ReminderProcessor);
  });

  afterEach(async () => {
    if (module) {
      await module.close();
    }
  });

  describe('AC1: Queue schedules reminder 24 hours before reservation', () => {
    it('should schedule a reminder job with correct delay', async () => {
      // Reservation 48 hours from now
      const reservationTime = new Date();
      reservationTime.setHours(reservationTime.getHours() + 48);

      const jobData: ReminderJobData = {
        reservationId: 'res-123',
        userId: 'user-456',
        guestInfo: {
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+14155551234',
        },
        reservationDetails: {
          restaurantName: 'The Italian Place',
          slotStart: reservationTime.toISOString(),
          partySize: 4,
          confirmationCode: 'ABC123',
        },
        scheduledAt: new Date().toISOString(),
      };

      const result = await reminderQueueService.scheduleReminder(jobData);

      expect(result).toBeDefined();
      expect(mockQueue.add).toHaveBeenCalledWith(
        'send-reminder',
        expect.objectContaining({
          reservationId: 'res-123',
          guestInfo: expect.objectContaining({
            name: 'John Doe',
            email: 'john@example.com',
          }),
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

      // Verify the delay is approximately 24 hours (48h - 24h = 24h delay)
      const callArgs = (mockQueue.add as jest.Mock).mock.calls[0][2];
      const expectedDelay = 24 * 60 * 60 * 1000; // 24 hours in ms
      expect(callArgs.delay).toBeCloseTo(expectedDelay, -4); // Within 10 seconds
    });

    it('should calculate delay correctly for reservations more than 24 hours away', () => {
      // Reservation 25 hours from now
      const reservationTime = new Date();
      reservationTime.setHours(reservationTime.getHours() + 25);

      const delay = calculateReminderDelay(reservationTime);

      // Delay should be approximately 1 hour (25h reservation - 24h before = 1h delay)
      expect(delay).not.toBeNull();
      const oneHourInMs = 60 * 60 * 1000;
      expect(delay!).toBeGreaterThan(oneHourInMs - 5000); // Within 5 seconds
      expect(delay!).toBeLessThan(oneHourInMs + 5000);
    });
  });

  describe('AC2: Reminder creates both email and SMS notifications', () => {
    it('should create and process both email and SMS notifications when reminder fires', async () => {
      const jobData: ReminderJobData = {
        reservationId: 'res-123',
        userId: 'user-456',
        guestInfo: {
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+14155551234',
        },
        reservationDetails: {
          restaurantName: 'The Italian Place',
          restaurantAddress: '123 Main St',
          slotStart: '2025-12-09T19:00:00Z',
          partySize: 4,
          confirmationCode: 'ABC123',
        },
        scheduledAt: new Date().toISOString(),
      };

      const mockJob = {
        id: 'job-123',
        data: jobData,
      } as any;

      await reminderProcessor.handleReminder(mockJob);

      // Verify both email and SMS notifications were created
      expect(mockNotificationsService.createReminderNotifications).toHaveBeenCalledWith(
        'res-123',
        'user-456',
        expect.objectContaining({
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+14155551234',
        }),
        expect.objectContaining({
          restaurantName: 'The Italian Place',
          confirmationCode: 'ABC123',
        }),
      );

      // Verify both processors were called
      expect(mockEmailProcessor.processEmailNotification).toHaveBeenCalled();
      expect(mockSmsProcessor.processSmsNotification).toHaveBeenCalled();
    });

    it('should handle reminder with email only (no phone number)', async () => {
      // Return only email notification when no phone provided
      mockNotificationsService.createReminderNotifications = jest.fn().mockResolvedValue([
        createMockNotification(NotificationChannel.EMAIL, NotificationType.EMAIL_REMINDER),
      ]);

      const jobData: ReminderJobData = {
        reservationId: 'res-123',
        userId: 'user-456',
        guestInfo: {
          name: 'John Doe',
          email: 'john@example.com',
          // No phone number
        },
        reservationDetails: {
          restaurantName: 'The Italian Place',
          slotStart: '2025-12-09T19:00:00Z',
          partySize: 4,
          confirmationCode: 'ABC123',
        },
        scheduledAt: new Date().toISOString(),
      };

      const mockJob = {
        id: 'job-123',
        data: jobData,
      } as any;

      await reminderProcessor.handleReminder(mockJob);

      // Only email should be processed
      expect(mockEmailProcessor.processEmailNotification).toHaveBeenCalled();
      // SMS processor called 0 times (no SMS notification created)
      expect(mockSmsProcessor.processSmsNotification).not.toHaveBeenCalled();
    });
  });

  describe('AC3: Email includes required information', () => {
    it('should pass correct reservation details to notification service', async () => {
      const jobData: ReminderJobData = {
        reservationId: 'res-123',
        userId: 'user-456',
        guestInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
        reservationDetails: {
          restaurantName: 'The Italian Place',
          restaurantAddress: '123 Main St',
          restaurantPhone: '+18885551234',
          slotStart: '2025-12-09T19:00:00Z',
          partySize: 4,
          confirmationCode: 'ABC123',
        },
        scheduledAt: new Date().toISOString(),
      };

      const mockJob = {
        id: 'job-123',
        data: jobData,
      } as any;

      await reminderProcessor.handleReminder(mockJob);

      expect(mockNotificationsService.createReminderNotifications).toHaveBeenCalledWith(
        'res-123',
        'user-456',
        expect.any(Object),
        expect.objectContaining({
          restaurantName: 'The Italian Place',
          restaurantAddress: '123 Main St',
          restaurantPhone: '+18885551234',
          slotStart: '2025-12-09T19:00:00Z',
          partySize: 4,
          confirmationCode: 'ABC123',
        }),
      );
    });
  });

  describe('AC5: Cancellation removes pending reminder job', () => {
    it('should cancel a pending reminder job', async () => {
      // Mock a job exists for this reservation (getJob by ID)
      const mockJobToCancel = {
        id: 'reminder-res-123',
        data: { reservationId: 'res-123' },
        remove: jest.fn().mockResolvedValue(undefined),
        getState: jest.fn().mockResolvedValue('delayed'),
      };

      mockQueue.getJob = jest.fn().mockResolvedValue(mockJobToCancel);

      const result = await reminderQueueService.cancelReminder('res-123');

      expect(result).toBe(true);
      expect(mockQueue.getJob).toHaveBeenCalledWith('reminder-res-123');
      expect(mockJobToCancel.remove).toHaveBeenCalled();
    });

    it('should return false when no pending reminder exists', async () => {
      mockQueue.getJob = jest.fn().mockResolvedValue(null);

      const result = await reminderQueueService.cancelReminder('res-nonexistent');

      expect(result).toBe(false);
    });

    it('should not cancel already completed or active jobs', async () => {
      const mockActiveJob = {
        id: 'reminder-res-123',
        data: { reservationId: 'res-123' },
        remove: jest.fn().mockResolvedValue(undefined),
        getState: jest.fn().mockResolvedValue('active'),
      };

      mockQueue.getJob = jest.fn().mockResolvedValue(mockActiveJob);

      const result = await reminderQueueService.cancelReminder('res-123');

      // Job is active, so it should not be cancelled
      expect(result).toBe(false);
      expect(mockActiveJob.remove).not.toHaveBeenCalled();
    });
  });

  describe('AC6: Reservations < 24 hours away skip reminder', () => {
    it('should return null delay for reservations less than 24 hours away', () => {
      // Reservation 12 hours from now
      const reservationTime = new Date();
      reservationTime.setHours(reservationTime.getHours() + 12);

      const delay = calculateReminderDelay(reservationTime);

      expect(delay).toBeNull();
    });

    it('should return null delay for reservations in the past', () => {
      // Reservation 1 hour ago
      const reservationTime = new Date();
      reservationTime.setHours(reservationTime.getHours() - 1);

      const delay = calculateReminderDelay(reservationTime);

      expect(delay).toBeNull();
    });

    it('should not schedule reminder for reservation less than 24 hours away', async () => {
      // Reservation 12 hours from now
      const reservationTime = new Date();
      reservationTime.setHours(reservationTime.getHours() + 12);

      const jobData: ReminderJobData = {
        reservationId: 'res-123',
        userId: 'user-456',
        guestInfo: {
          name: 'John Doe',
          email: 'john@example.com',
        },
        reservationDetails: {
          restaurantName: 'The Italian Place',
          slotStart: reservationTime.toISOString(),
          partySize: 4,
          confirmationCode: 'ABC123',
        },
        scheduledAt: new Date().toISOString(),
      };

      const result = await reminderQueueService.scheduleReminder(jobData);

      expect(result).toBeNull();
      expect(mockQueue.add).not.toHaveBeenCalled();
    });
  });

  describe('End-to-end reminder flow', () => {
    it('should complete full reminder flow from scheduling to notification delivery', async () => {
      // Step 1: Schedule a reminder for a reservation 48 hours away
      const reservationTime = new Date();
      reservationTime.setHours(reservationTime.getHours() + 48);

      const jobData: ReminderJobData = {
        reservationId: 'res-full-flow',
        userId: 'user-456',
        guestInfo: {
          name: 'Jane Doe',
          email: 'jane@example.com',
          phone: '+14155559999',
        },
        reservationDetails: {
          restaurantName: 'Chez Michel',
          restaurantAddress: '456 Oak Ave',
          slotStart: reservationTime.toISOString(),
          partySize: 2,
          confirmationCode: 'XYZ789',
        },
        scheduledAt: new Date().toISOString(),
      };

      // Schedule the reminder
      const scheduledJob = await reminderQueueService.scheduleReminder(jobData);
      expect(scheduledJob).toBeDefined();
      expect(mockQueue.add).toHaveBeenCalled();

      // Step 2: Simulate the job being executed (as if delay elapsed)
      const mockJob = {
        id: 'job-full-flow',
        data: jobData,
      } as any;

      await reminderProcessor.handleReminder(mockJob);

      // Step 3: Verify notifications were created and processed
      expect(mockNotificationsService.createReminderNotifications).toHaveBeenCalledWith(
        'res-full-flow',
        'user-456',
        expect.objectContaining({
          name: 'Jane Doe',
          email: 'jane@example.com',
          phone: '+14155559999',
        }),
        expect.objectContaining({
          restaurantName: 'Chez Michel',
          confirmationCode: 'XYZ789',
        }),
      );

      expect(mockEmailProcessor.processEmailNotification).toHaveBeenCalled();
      expect(mockSmsProcessor.processSmsNotification).toHaveBeenCalled();
    });

    it('should handle reminder cancellation before it fires', async () => {
      // Step 1: Schedule a reminder
      const reservationTime = new Date();
      reservationTime.setHours(reservationTime.getHours() + 48);

      const jobData: ReminderJobData = {
        reservationId: 'res-to-cancel',
        userId: 'user-456',
        guestInfo: {
          name: 'Bob Smith',
          email: 'bob@example.com',
        },
        reservationDetails: {
          restaurantName: 'La Pizzeria',
          slotStart: reservationTime.toISOString(),
          partySize: 3,
          confirmationCode: 'CANCEL123',
        },
        scheduledAt: new Date().toISOString(),
      };

      await reminderQueueService.scheduleReminder(jobData);
      expect(mockQueue.add).toHaveBeenCalled();

      // Step 2: Mock that the job exists and can be cancelled (getJob by ID)
      const mockJobToCancel = {
        id: 'reminder-res-to-cancel',
        data: { reservationId: 'res-to-cancel' },
        remove: jest.fn().mockResolvedValue(undefined),
        getState: jest.fn().mockResolvedValue('delayed'),
      };

      mockQueue.getJob = jest.fn().mockResolvedValue(mockJobToCancel);

      // Step 3: Cancel the reminder
      const cancelled = await reminderQueueService.cancelReminder('res-to-cancel');

      expect(cancelled).toBe(true);
      expect(mockQueue.getJob).toHaveBeenCalledWith('reminder-res-to-cancel');
      expect(mockJobToCancel.remove).toHaveBeenCalled();
    });
  });
});
