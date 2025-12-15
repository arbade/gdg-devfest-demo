import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bull';
import { ReminderProcessor } from '../reminder.processor';
import { ReminderJobData } from '../reminder.queue';
import { NotificationsService } from '../../notifications/notifications.service';
import { EmailProcessor } from '../../email/email.processor';
import { SmsProcessor } from '../../sms/sms.processor';
import { NotificationChannel, NotificationType, NotificationStatus } from '@prisma/client';

describe('ReminderProcessor', () => {
  let processor: ReminderProcessor;
  let mockNotificationsService: jest.Mocked<NotificationsService>;
  let mockEmailProcessor: jest.Mocked<EmailProcessor>;
  let mockSmsProcessor: jest.Mocked<SmsProcessor>;

  const createMockNotification = (
    id: string,
    channel: NotificationChannel,
    type: NotificationType,
  ) => ({
    id,
    reservationId: 'res-123',
    userId: 'user-123',
    type,
    channel,
    status: NotificationStatus.PENDING,
    recipient: channel === NotificationChannel.EMAIL ? 'john@example.com' : '+15551234567',
    content: {},
    retryCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    sentAt: null,
    deliveredAt: null,
    errorMessage: null,
    providerMessageId: null,
  });

  const createMockJob = (data: ReminderJobData): Partial<Job<ReminderJobData>> => ({
    id: 'job-123',
    data,
    opts: {},
    queue: {} as any,
    timestamp: Date.now(),
    attemptsMade: 0,
    stacktrace: [],
    returnvalue: undefined,
    finishedOn: undefined,
    processedOn: undefined,
  });

  const createValidJobData = (): ReminderJobData => ({
    reservationId: 'res-123',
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
      slotStart: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      partySize: 4,
      confirmationCode: 'ABC123',
    },
    scheduledAt: new Date().toISOString(),
  });

  beforeEach(async () => {
    mockNotificationsService = {
      createReminderNotifications: jest.fn(),
      getNotification: jest.fn(),
      markAsSent: jest.fn(),
      markAsFailed: jest.fn(),
    } as unknown as jest.Mocked<NotificationsService>;

    mockEmailProcessor = {
      processEmailNotification: jest.fn(),
    } as unknown as jest.Mocked<EmailProcessor>;

    mockSmsProcessor = {
      processSmsNotification: jest.fn(),
    } as unknown as jest.Mocked<SmsProcessor>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReminderProcessor,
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

    processor = module.get<ReminderProcessor>(ReminderProcessor);
  });

  describe('handleReminder', () => {
    it('should create and send reminder notifications (AC2)', async () => {
      const jobData = createValidJobData();
      const job = createMockJob(jobData) as Job<ReminderJobData>;

      const emailNotification = createMockNotification(
        'notif-email',
        NotificationChannel.EMAIL,
        NotificationType.EMAIL_REMINDER,
      );
      const smsNotification = createMockNotification(
        'notif-sms',
        NotificationChannel.SMS,
        NotificationType.SMS_REMINDER,
      );

      mockNotificationsService.createReminderNotifications.mockResolvedValue([
        emailNotification,
        smsNotification,
      ]);

      await processor.handleReminder(job);

      expect(mockNotificationsService.createReminderNotifications).toHaveBeenCalledWith(
        jobData.reservationId,
        jobData.userId,
        jobData.guestInfo,
        jobData.reservationDetails,
      );
      expect(mockEmailProcessor.processEmailNotification).toHaveBeenCalledWith(emailNotification);
      expect(mockSmsProcessor.processSmsNotification).toHaveBeenCalledWith(smsNotification);
    });

    it('should only send email reminder when no phone provided', async () => {
      const jobData = createValidJobData();
      jobData.guestInfo.phone = undefined;
      const job = createMockJob(jobData) as Job<ReminderJobData>;

      const emailNotification = createMockNotification(
        'notif-email',
        NotificationChannel.EMAIL,
        NotificationType.EMAIL_REMINDER,
      );

      mockNotificationsService.createReminderNotifications.mockResolvedValue([emailNotification]);

      await processor.handleReminder(job);

      expect(mockEmailProcessor.processEmailNotification).toHaveBeenCalledWith(emailNotification);
      expect(mockSmsProcessor.processSmsNotification).not.toHaveBeenCalled();
    });

    it('should continue processing when email send fails (AC2.5)', async () => {
      const jobData = createValidJobData();
      const job = createMockJob(jobData) as Job<ReminderJobData>;

      const emailNotification = createMockNotification(
        'notif-email',
        NotificationChannel.EMAIL,
        NotificationType.EMAIL_REMINDER,
      );
      const smsNotification = createMockNotification(
        'notif-sms',
        NotificationChannel.SMS,
        NotificationType.SMS_REMINDER,
      );

      mockNotificationsService.createReminderNotifications.mockResolvedValue([
        emailNotification,
        smsNotification,
      ]);

      // Email fails but SMS should still be processed
      mockEmailProcessor.processEmailNotification.mockRejectedValue(new Error('Email send failed'));

      await processor.handleReminder(job);

      expect(mockEmailProcessor.processEmailNotification).toHaveBeenCalled();
      expect(mockSmsProcessor.processSmsNotification).toHaveBeenCalledWith(smsNotification);
    });

    it('should continue processing when SMS send fails (AC2.5)', async () => {
      const jobData = createValidJobData();
      const job = createMockJob(jobData) as Job<ReminderJobData>;

      const emailNotification = createMockNotification(
        'notif-email',
        NotificationChannel.EMAIL,
        NotificationType.EMAIL_REMINDER,
      );
      const smsNotification = createMockNotification(
        'notif-sms',
        NotificationChannel.SMS,
        NotificationType.SMS_REMINDER,
      );

      mockNotificationsService.createReminderNotifications.mockResolvedValue([
        emailNotification,
        smsNotification,
      ]);

      // Email succeeds, SMS fails - should not affect email
      mockSmsProcessor.processSmsNotification.mockRejectedValue(new Error('SMS send failed'));

      await processor.handleReminder(job);

      expect(mockEmailProcessor.processEmailNotification).toHaveBeenCalledWith(emailNotification);
      expect(mockSmsProcessor.processSmsNotification).toHaveBeenCalledWith(smsNotification);
    });

    it('should throw error when notification creation fails with retryable error', async () => {
      const jobData = createValidJobData();
      const job = createMockJob(jobData) as Job<ReminderJobData>;

      mockNotificationsService.createReminderNotifications.mockRejectedValue(
        new Error('Database connection error'),
      );

      // Retryable errors should be re-thrown
      await expect(processor.handleReminder(job)).rejects.toThrow('Database connection error');
    });

    it('should NOT throw error when notification creation fails with non-retryable error', async () => {
      const jobData = createValidJobData();
      const job = createMockJob(jobData) as Job<ReminderJobData>;

      mockNotificationsService.createReminderNotifications.mockRejectedValue(
        new Error('Template not found: invalid-template'),
      );

      // Non-retryable errors should NOT be re-thrown
      await expect(processor.handleReminder(job)).resolves.not.toThrow();
    });

    it('should handle empty notifications array', async () => {
      const jobData = createValidJobData();
      const job = createMockJob(jobData) as Job<ReminderJobData>;

      // No notifications created (e.g., user opted out)
      mockNotificationsService.createReminderNotifications.mockResolvedValue([]);

      await processor.handleReminder(job);

      expect(mockEmailProcessor.processEmailNotification).not.toHaveBeenCalled();
      expect(mockSmsProcessor.processSmsNotification).not.toHaveBeenCalled();
    });

    it('should pass correct data to NotificationsService', async () => {
      const jobData = createValidJobData();
      const job = createMockJob(jobData) as Job<ReminderJobData>;

      mockNotificationsService.createReminderNotifications.mockResolvedValue([]);

      await processor.handleReminder(job);

      expect(mockNotificationsService.createReminderNotifications).toHaveBeenCalledWith(
        'res-123',
        'user-123',
        {
          name: 'John Doe',
          email: 'john@example.com',
          phone: '+15551234567',
        },
        {
          restaurantName: 'The Italian Place',
          restaurantAddress: '123 Main St',
          restaurantPhone: '+15559876543',
          slotStart: expect.any(String),
          partySize: 4,
          confirmationCode: 'ABC123',
        },
      );
    });
  });

  describe('onFailed', () => {
    it('should log error when job fails', async () => {
      const jobData = createValidJobData();
      const job = createMockJob(jobData) as Job<ReminderJobData>;
      const error = new Error('Processing failed');

      // Should not throw
      await expect(processor.onFailed(job, error)).resolves.not.toThrow();
    });
  });

  describe('onCompleted', () => {
    it('should log success when job completes', async () => {
      const jobData = createValidJobData();
      const job = createMockJob(jobData) as Job<ReminderJobData>;

      // Should not throw
      await expect(processor.onCompleted(job)).resolves.not.toThrow();
    });
  });
});
