import { Test, TestingModule } from '@nestjs/testing';
import { NotificationChannel, NotificationStatus, NotificationType } from '@prisma/client';
import { SmsProcessor } from '../sms.processor';
import { SmsService } from '../sms.service';
import { NotificationsService } from '../../notifications/notifications.service';

describe('SmsProcessor', () => {
  let processor: SmsProcessor;
  let smsService: jest.Mocked<SmsService>;
  let notificationsService: jest.Mocked<NotificationsService>;

  const mockSmsService = {
    send: jest.fn(),
    isReady: jest.fn().mockReturnValue(true),
  };

  const mockNotificationsService = {
    markAsSent: jest.fn(),
    markAsFailed: jest.fn(),
    scheduleRetry: jest.fn(),
    updateProviderMessageId: jest.fn(),
    getNotification: jest.fn(),
  };

  const createMockNotification = (overrides = {}) => ({
    id: 'notification-123',
    reservationId: 'reservation-456',
    userId: 'user-789',
    channel: NotificationChannel.SMS,
    type: NotificationType.SMS_CONFIRMATION,
    status: NotificationStatus.PENDING,
    recipient: '+14155551234',
    content: {
      variables: {
        guestName: 'John Doe',
        confirmationCode: 'ABC123',
        restaurantName: 'The Italian Place',
        slotStart: '2025-12-08T19:00:00Z',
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
    ...overrides,
  });

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmsProcessor,
        {
          provide: SmsService,
          useValue: mockSmsService,
        },
        {
          provide: NotificationsService,
          useValue: mockNotificationsService,
        },
      ],
    }).compile();

    processor = module.get<SmsProcessor>(SmsProcessor);
    smsService = module.get(SmsService);
    notificationsService = module.get(NotificationsService);
  });

  describe('processSmsNotification', () => {
    it('should process SMS notification successfully', async () => {
      const notification = createMockNotification();
      mockSmsService.send.mockResolvedValue({
        success: true,
        messageSid: 'SM123456789',
        status: 'queued',
      });

      await processor.processSmsNotification(notification as any);

      expect(mockSmsService.send).toHaveBeenCalledWith({
        to: '+14155551234',
        body: expect.stringContaining('Confirmed:'),
      });
      expect(mockNotificationsService.markAsSent).toHaveBeenCalledWith('notification-123');
      expect(mockNotificationsService.updateProviderMessageId).toHaveBeenCalledWith(
        'notification-123',
        'SM123456789',
      );
    });

    it('should skip non-SMS notifications', async () => {
      const notification = createMockNotification({
        channel: NotificationChannel.EMAIL,
      });

      await processor.processSmsNotification(notification as any);

      expect(mockSmsService.send).not.toHaveBeenCalled();
    });

    it('should skip already sent notifications', async () => {
      const notification = createMockNotification({
        status: NotificationStatus.SENT,
      });

      await processor.processSmsNotification(notification as any);

      expect(mockSmsService.send).not.toHaveBeenCalled();
    });

    it('should skip delivered notifications', async () => {
      const notification = createMockNotification({
        status: NotificationStatus.DELIVERED,
      });

      await processor.processSmsNotification(notification as any);

      expect(mockSmsService.send).not.toHaveBeenCalled();
    });

    it('should fail for invalid phone number (non-retryable)', async () => {
      const notification = createMockNotification({
        recipient: 'invalid-phone',
      });

      await processor.processSmsNotification(notification as any);

      expect(mockSmsService.send).not.toHaveBeenCalled();
      expect(mockNotificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-123',
        expect.stringContaining('Invalid phone format'),
      );
      expect(mockNotificationsService.scheduleRetry).not.toHaveBeenCalled();
    });

    it('should handle retryable send failure', async () => {
      const notification = createMockNotification();
      mockSmsService.send.mockResolvedValue({
        success: false,
        error: 'Queue overflow',
        errorCode: 30001,
        isRetryable: true,
      });
      mockNotificationsService.scheduleRetry.mockResolvedValue(true);

      await processor.processSmsNotification(notification as any);

      expect(mockNotificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-123',
        'Queue overflow',
      );
      expect(mockNotificationsService.scheduleRetry).toHaveBeenCalledWith(
        'notification-123',
        'Queue overflow',
      );
    });

    it('should handle non-retryable send failure', async () => {
      const notification = createMockNotification();
      mockSmsService.send.mockResolvedValue({
        success: false,
        error: 'Message blocked',
        errorCode: 30004,
        isRetryable: false,
      });

      await processor.processSmsNotification(notification as any);

      expect(mockNotificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-123',
        'Message blocked',
      );
      expect(mockNotificationsService.scheduleRetry).not.toHaveBeenCalled();
    });

    it('should handle rate limiting with retry', async () => {
      const notification = createMockNotification();
      mockSmsService.send.mockResolvedValue({
        success: false,
        error: 'Rate limit exceeded',
        isRateLimited: true,
        isRetryable: true,
      });
      mockNotificationsService.scheduleRetry.mockResolvedValue(true);

      await processor.processSmsNotification(notification as any);

      expect(mockNotificationsService.markAsFailed).toHaveBeenCalled();
      expect(mockNotificationsService.scheduleRetry).toHaveBeenCalled();
    });

    it('should handle unexpected errors as retryable', async () => {
      const notification = createMockNotification();
      mockSmsService.send.mockRejectedValue(new Error('Network error'));
      mockNotificationsService.scheduleRetry.mockResolvedValue(true);

      await processor.processSmsNotification(notification as any);

      expect(mockNotificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-123',
        'Network error',
      );
      expect(mockNotificationsService.scheduleRetry).toHaveBeenCalled();
    });

    it('should format cancellation SMS correctly', async () => {
      const notification = createMockNotification({
        type: NotificationType.CANCELLATION,
        content: {
          variables: {
            restaurantName: 'The Italian Place',
            slotStart: '2025-12-08T19:00:00Z',
            cancelReason: 'Customer request',
          },
        },
      });
      mockSmsService.send.mockResolvedValue({
        success: true,
        messageSid: 'SM123456789',
        status: 'queued',
      });

      await processor.processSmsNotification(notification as any);

      expect(mockSmsService.send).toHaveBeenCalledWith({
        to: '+14155551234',
        body: expect.stringContaining('Cancelled:'),
      });
    });

    it('should fail for unsupported notification type', async () => {
      const notification = createMockNotification({
        type: NotificationType.EMAIL_CONFIRMATION, // Email types not supported for SMS processor
      });

      await processor.processSmsNotification(notification as any);

      expect(mockNotificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-123',
        expect.stringContaining('Unsupported SMS notification type'),
      );
      expect(mockNotificationsService.scheduleRetry).not.toHaveBeenCalled();
    });

    it('should format reminder SMS correctly', async () => {
      const notification = createMockNotification({
        type: NotificationType.SMS_REMINDER,
        content: {
          variables: {
            guestName: 'John Doe',
            confirmationCode: 'REM123',
            restaurantName: 'The Reminder Place',
            slotStart: '2025-12-09T19:00:00Z',
            partySize: 4,
          },
        },
      });
      mockSmsService.send.mockResolvedValue({
        success: true,
        messageSid: 'SM123456789',
        status: 'queued',
      });

      await processor.processSmsNotification(notification as any);

      expect(mockSmsService.send).toHaveBeenCalledWith({
        to: '+14155551234',
        body: expect.stringContaining('Reminder:'),
      });
    });

    it('should fail when missing required fields for confirmation', async () => {
      const notification = createMockNotification({
        content: {
          variables: {
            guestName: 'John Doe',
            // Missing: confirmationCode, restaurantName, slotStart
          },
        },
      });

      await processor.processSmsNotification(notification as any);

      expect(mockNotificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-123',
        expect.stringContaining('Missing required fields'),
      );
    });
  });

  describe('processPendingSms', () => {
    it('should process multiple SMS notifications', async () => {
      const notifications = [
        createMockNotification({ id: 'notif-1' }),
        createMockNotification({ id: 'notif-2' }),
        createMockNotification({
          id: 'notif-3',
          channel: NotificationChannel.EMAIL, // Should be filtered out
        }),
      ];

      mockSmsService.send.mockResolvedValue({
        success: true,
        messageSid: 'SM123',
        status: 'queued',
      });

      mockNotificationsService.getNotification.mockResolvedValue({
        status: NotificationStatus.SENT,
      });

      const result = await processor.processPendingSms(notifications as any[]);

      expect(result.processed).toBe(2);
      expect(result.succeeded).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('should count failed notifications', async () => {
      const notifications = [
        createMockNotification({ id: 'notif-1', recipient: 'invalid' }),
        createMockNotification({ id: 'notif-2' }),
      ];

      mockSmsService.send.mockResolvedValue({
        success: true,
        messageSid: 'SM123',
        status: 'queued',
      });

      mockNotificationsService.getNotification.mockImplementation(async (id: string) => {
        if (id === 'notif-1') {
          return { status: NotificationStatus.FAILED };
        }
        return { status: NotificationStatus.SENT };
      });

      const result = await processor.processPendingSms(notifications as any[]);

      expect(result.processed).toBe(2);
      expect(result.succeeded).toBe(1);
      expect(result.failed).toBe(1);
    });
  });
});
