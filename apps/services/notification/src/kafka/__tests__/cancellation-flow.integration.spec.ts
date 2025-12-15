import { Test, TestingModule } from '@nestjs/testing';
import { NotificationChannel, NotificationStatus, NotificationType } from '@prisma/client';
import { ReservationEventsConsumer } from '../reservation-events.consumer';
import { KafkaConsumerService } from '../kafka-consumer.service';
import { KafkaProducerService } from '../kafka-producer.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { NotificationsRepository } from '../../notifications/notifications.repository';
import { EmailProcessor } from '../../email/email.processor';
import { SmsProcessor } from '../../sms/sms.processor';
import { ReminderQueueService } from '../../reminder/reminder.queue';
import { RetryQueueService } from '../../queue/retry.queue';
import {
  formatCancellationSms,
  MAX_SMS_LENGTH,
} from '../../sms/formatters/sms-message.formatter';

/**
 * Integration tests for Cancellation Notification Flow
 * Story 5.5: Cancellation Notification
 *
 * Tests all acceptance criteria:
 * - AC1: Email cancellation notification with all required content
 * - AC2: SMS cancellation notification under 160 characters
 * - AC3: Both email AND SMS sent when phone provided
 * - AC4: cancelReason in email but NOT in SMS
 * - AC5: Analytics event published on status change
 */
describe('Cancellation Flow Integration', () => {
  let module: TestingModule;
  let consumer: ReservationEventsConsumer;
  let notificationsService: NotificationsService;
  let mockRepository: {
    create: jest.Mock;
    findById: jest.Mock;
    updateStatus: jest.Mock;
    incrementRetryCount: jest.Mock;
    updateProviderMessageId: jest.Mock;
    findByProviderMessageId: jest.Mock;
    findPendingRetries: jest.Mock;
    findByReservationId: jest.Mock;
  };
  let mockKafkaProducer: {
    publishNotificationStatusChanged: jest.Mock;
  };
  let mockEmailProcessor: {
    processEmailNotification: jest.Mock;
  };
  let mockSmsProcessor: {
    processSmsNotification: jest.Mock;
  };
  let mockReminderQueue: {
    scheduleReminder: jest.Mock;
    cancelReminder: jest.Mock;
  };
  let kafkaConsumerService: {
    registerHandler: jest.Mock;
  };

  // Counter for deterministic test IDs
  let notificationIdCounter = 0;

  const createMockNotification = (
    channel: NotificationChannel,
    type: NotificationType,
    content: Record<string, unknown>,
  ) => ({
    id: `notif-${channel.toLowerCase()}-${++notificationIdCounter}`,
    reservationId: 'res-cancelled-123',
    userId: 'user-456',
    channel,
    type,
    status: NotificationStatus.PENDING,
    recipient:
      channel === NotificationChannel.EMAIL
        ? 'guest@example.com'
        : '+14155551234',
    content,
    retryCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    sentAt: null,
    deliveredAt: null,
    errorMessage: null,
    providerMessageId: null,
  });

  beforeEach(async () => {
    // Reset notification ID counter for deterministic tests
    notificationIdCounter = 0;

    // Mock repository
    mockRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      updateStatus: jest.fn(),
      incrementRetryCount: jest.fn(),
      updateProviderMessageId: jest.fn(),
      findByProviderMessageId: jest.fn(),
      findPendingRetries: jest.fn(),
      findByReservationId: jest.fn(),
    };

    // Mock Kafka producer for analytics events (AC5)
    mockKafkaProducer = {
      publishNotificationStatusChanged: jest.fn().mockResolvedValue(undefined),
    };

    // Mock email processor
    mockEmailProcessor = {
      processEmailNotification: jest.fn().mockResolvedValue(undefined),
    };

    // Mock SMS processor
    mockSmsProcessor = {
      processSmsNotification: jest.fn().mockResolvedValue(undefined),
    };

    // Mock reminder queue (for cancellation of pending reminders)
    mockReminderQueue = {
      scheduleReminder: jest.fn().mockResolvedValue({ id: 'job-123' }),
      cancelReminder: jest.fn().mockResolvedValue(true),
    };

    // Mock retry queue
    const mockRetryQueue = {
      scheduleRetry: jest.fn().mockResolvedValue({ id: 'retry-job' }),
    };

    // Mock Kafka consumer
    kafkaConsumerService = {
      registerHandler: jest.fn(),
    };

    module = await Test.createTestingModule({
      providers: [
        ReservationEventsConsumer,
        NotificationsService,
        { provide: NotificationsRepository, useValue: mockRepository },
        { provide: KafkaConsumerService, useValue: kafkaConsumerService },
        { provide: KafkaProducerService, useValue: mockKafkaProducer },
        { provide: EmailProcessor, useValue: mockEmailProcessor },
        { provide: SmsProcessor, useValue: mockSmsProcessor },
        { provide: ReminderQueueService, useValue: mockReminderQueue },
        { provide: RetryQueueService, useValue: mockRetryQueue },
      ],
    }).compile();

    consumer = module.get<ReservationEventsConsumer>(ReservationEventsConsumer);
    notificationsService = module.get<NotificationsService>(NotificationsService);
  });

  afterEach(async () => {
    if (module) {
      await module.close();
    }
  });

  describe('AC1: Email Cancellation Notification', () => {
    it('should create email notification with all required content', async () => {
      const emailNotification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        {
          subject: 'Reservation Cancelled',
          templateId: 'reservation-cancellation',
          variables: {
            guestName: 'Jane Smith',
            restaurantName: 'The Italian Place',
            slotStart: '2025-12-08T19:00:00Z',
            cancelReason: 'Change of plans',
            reservationId: 'res-cancelled-123',
          },
        },
      );

      mockRepository.create.mockResolvedValue(emailNotification);

      const result = await notificationsService.createCancellationNotifications(
        'res-cancelled-123',
        'user-456',
        { name: 'Jane Smith', email: 'guest@example.com' },
        {
          restaurantName: 'The Italian Place',
          slotStart: '2025-12-08T19:00:00Z',
          cancelReason: 'Change of plans',
        },
      );

      expect(result).toHaveLength(1);
      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.CANCELLATION,
          channel: NotificationChannel.EMAIL,
          recipient: 'guest@example.com',
          content: expect.objectContaining({
            subject: 'Reservation Cancelled',
            templateId: 'reservation-cancellation',
            variables: expect.objectContaining({
              guestName: 'Jane Smith',
              restaurantName: 'The Italian Place',
              slotStart: '2025-12-08T19:00:00Z',
              cancelReason: 'Change of plans',
              reservationId: 'res-cancelled-123', // Required for URL generation
            }),
          }),
        }),
      );
    });
  });

  describe('AC2: SMS Cancellation Notification', () => {
    it('should format SMS under 160 characters', () => {
      const sms = formatCancellationSms({
        restaurantName: 'The Italian Place',
        date: new Date('2025-12-08T19:00:00Z'),
      });

      expect(sms).toContain('Cancelled:');
      expect(sms).toContain('The Italian Place');
      expect(sms).toContain('has been cancelled');
      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });

    it('should truncate long restaurant names to stay under 160 chars', () => {
      const longName =
        'The Absolutely Incredibly Super Long Restaurant Name That Goes On Forever And Ever';
      const sms = formatCancellationSms({
        restaurantName: longName,
        date: new Date('2025-12-08T19:00:00Z'),
      });

      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
      expect(sms).toContain('Cancelled:');
      expect(sms).toContain('has been cancelled');
    });
  });

  describe('AC3: Both Email AND SMS Sent', () => {
    it('should create both email and SMS notifications when phone provided', async () => {
      const emailNotification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        {
          subject: 'Reservation Cancelled',
          templateId: 'reservation-cancellation',
          variables: {
            guestName: 'Jane Smith',
            restaurantName: 'The Italian Place',
            slotStart: '2025-12-08T19:00:00Z',
          },
        },
      );

      const smsNotification = createMockNotification(
        NotificationChannel.SMS,
        NotificationType.CANCELLATION,
        {
          templateId: 'reservation-cancellation-sms',
          variables: {
            restaurantName: 'The Italian Place',
            slotStart: '2025-12-08T19:00:00Z',
          },
        },
      );

      mockRepository.create
        .mockResolvedValueOnce(emailNotification)
        .mockResolvedValueOnce(smsNotification);

      const result = await notificationsService.createCancellationNotifications(
        'res-cancelled-123',
        'user-456',
        {
          name: 'Jane Smith',
          email: 'guest@example.com',
          phone: '+14155551234',
        },
        {
          restaurantName: 'The Italian Place',
          slotStart: '2025-12-08T19:00:00Z',
        },
      );

      expect(result).toHaveLength(2);
      expect(mockRepository.create).toHaveBeenCalledTimes(2);

      // Verify email notification
      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: NotificationChannel.EMAIL,
          type: NotificationType.CANCELLATION,
        }),
      );

      // Verify SMS notification
      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: NotificationChannel.SMS,
          type: NotificationType.CANCELLATION,
          recipient: '+14155551234',
        }),
      );
    });

    it('should only create email when no phone provided', async () => {
      const emailNotification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        {
          subject: 'Reservation Cancelled',
          templateId: 'reservation-cancellation',
          variables: {},
        },
      );

      mockRepository.create.mockResolvedValue(emailNotification);

      const result = await notificationsService.createCancellationNotifications(
        'res-cancelled-123',
        'user-456',
        { name: 'Jane Smith', email: 'guest@example.com' }, // No phone
        {
          restaurantName: 'The Italian Place',
          slotStart: '2025-12-08T19:00:00Z',
        },
      );

      expect(result).toHaveLength(1);
      expect(mockRepository.create).toHaveBeenCalledTimes(1);
      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: NotificationChannel.EMAIL,
        }),
      );
    });
  });

  describe('AC4: cancelReason Handling', () => {
    it('should include cancelReason in email notification variables', async () => {
      const emailNotification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        {
          variables: { cancelReason: 'Customer changed plans' },
        },
      );

      mockRepository.create.mockResolvedValue(emailNotification);

      await notificationsService.createCancellationNotifications(
        'res-cancelled-123',
        'user-456',
        { name: 'Jane Smith', email: 'guest@example.com' },
        {
          restaurantName: 'The Italian Place',
          slotStart: '2025-12-08T19:00:00Z',
          cancelReason: 'Customer changed plans',
        },
      );

      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: NotificationChannel.EMAIL,
          content: expect.objectContaining({
            variables: expect.objectContaining({
              cancelReason: 'Customer changed plans',
            }),
          }),
        }),
      );
    });

    it('should NOT include cancelReason in SMS variables', async () => {
      const emailNotification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        { variables: {} },
      );
      const smsNotification = createMockNotification(
        NotificationChannel.SMS,
        NotificationType.CANCELLATION,
        { variables: {} },
      );

      mockRepository.create
        .mockResolvedValueOnce(emailNotification)
        .mockResolvedValueOnce(smsNotification);

      await notificationsService.createCancellationNotifications(
        'res-cancelled-123',
        'user-456',
        {
          name: 'Jane Smith',
          email: 'guest@example.com',
          phone: '+14155551234',
        },
        {
          restaurantName: 'The Italian Place',
          slotStart: '2025-12-08T19:00:00Z',
          cancelReason: 'Customer changed plans', // Provided but should not be in SMS
        },
      );

      // Get the SMS call (second call)
      const smsCall = mockRepository.create.mock.calls.find(
        (call: [{ channel: NotificationChannel }]) =>
          call[0].channel === NotificationChannel.SMS,
      );

      expect(smsCall).toBeDefined();
      expect((smsCall![0] as { content: { variables: Record<string, unknown> } }).content.variables).not.toHaveProperty('cancelReason');
    });

    it('should NOT include cancelReason in formatted SMS message', () => {
      const sms = formatCancellationSms({
        restaurantName: 'The Italian Place',
        date: new Date('2025-12-08T19:00:00Z'),
        cancelReason: 'Customer changed their mind about the booking',
      });

      expect(sms).not.toContain('Customer changed');
      expect(sms).not.toContain('changed their mind');
      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });
  });

  describe('AC5: Analytics Event Published', () => {
    it('should publish status change event when notification marked as sent', async () => {
      const notification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        { variables: {} },
      );
      const sentNotification = {
        ...notification,
        status: NotificationStatus.SENT,
      };

      mockRepository.findById.mockResolvedValue(notification);
      mockRepository.updateStatus.mockResolvedValue(sentNotification);

      await notificationsService.markAsSent(notification.id);

      expect(mockKafkaProducer.publishNotificationStatusChanged).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'NotificationStatusChanged',
          payload: expect.objectContaining({
            notificationId: notification.id,
            reservationId: 'res-cancelled-123',
            type: NotificationType.CANCELLATION,
            previousStatus: NotificationStatus.PENDING,
            newStatus: NotificationStatus.SENT,
          }),
        }),
      );
    });

    it('should include notification type CANCELLATION in analytics event', async () => {
      const notification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        { variables: {} },
      );
      const sentNotification = {
        ...notification,
        status: NotificationStatus.SENT,
      };

      mockRepository.findById.mockResolvedValue(notification);
      mockRepository.updateStatus.mockResolvedValue(sentNotification);

      await notificationsService.markAsSent(notification.id);

      const publishCall =
        mockKafkaProducer.publishNotificationStatusChanged.mock.calls[0][0];
      expect(publishCall.payload.type).toBe(NotificationType.CANCELLATION);
    });
  });

  describe('Full Cancellation Flow via Kafka Consumer', () => {
    it('should process ReservationCancelled event end-to-end', async () => {
      consumer.onModuleInit();

      // Get the registered handler
      const handler = kafkaConsumerService.registerHandler.mock.calls.find(
        (call: [string, unknown]) => call[0] === 'reservations.reservation.cancelled',
      )?.[1] as Function;

      expect(handler).toBeDefined();

      // Setup mocks for notification creation
      const emailNotification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        { variables: {} },
      );
      const smsNotification = createMockNotification(
        NotificationChannel.SMS,
        NotificationType.CANCELLATION,
        { variables: {} },
      );

      mockRepository.create
        .mockResolvedValueOnce(emailNotification)
        .mockResolvedValueOnce(smsNotification);

      const cancellationMessage = {
        key: 'res-cancelled-123',
        value: {
          type: 'ReservationCancelled',
          timestamp: new Date().toISOString(),
          payload: {
            reservationId: 'res-cancelled-123',
            restaurantId: 'restaurant-uuid',
            userId: 'user-456',
            confirmationCode: 'CANCEL123',
            restaurantName: 'The Italian Place',
            guestInfo: {
              name: 'Jane Smith',
              email: 'guest@example.com',
              phone: '+14155551234',
            },
            slotStart: '2025-12-08T19:00:00Z',
            slotEnd: '2025-12-08T20:30:00Z',
            partySize: 4,
            cancelledAt: new Date().toISOString(),
            cancelReason: 'Change of plans',
            cancelledBy: 'guest',
          },
        },
        headers: { 'correlation-id': 'test-correlation-123' },
        timestamp: Date.now().toString(),
        offset: '0',
      };

      // Process the event
      await expect(
        handler('reservations.reservation.cancelled', 0, cancellationMessage),
      ).resolves.not.toThrow();

      // Verify notifications were created
      expect(mockRepository.create).toHaveBeenCalledTimes(2);

      // Verify email and SMS processors were called
      expect(mockEmailProcessor.processEmailNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: NotificationChannel.EMAIL,
          type: NotificationType.CANCELLATION,
        }),
      );

      expect(mockSmsProcessor.processSmsNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: NotificationChannel.SMS,
          type: NotificationType.CANCELLATION,
        }),
      );

      // Verify reminder was cancelled (AC5 from Story 5.4)
      expect(mockReminderQueue.cancelReminder).toHaveBeenCalledWith(
        'res-cancelled-123',
      );
    });

    it('should handle cancellation without phone number (email only)', async () => {
      consumer.onModuleInit();

      const handler = kafkaConsumerService.registerHandler.mock.calls.find(
        (call: [string, unknown]) => call[0] === 'reservations.reservation.cancelled',
      )?.[1] as Function;

      const emailNotification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        { variables: {} },
      );

      mockRepository.create.mockResolvedValue(emailNotification);

      const cancellationMessage = {
        key: 'res-cancelled-124',
        value: {
          type: 'ReservationCancelled',
          timestamp: new Date().toISOString(),
          payload: {
            reservationId: 'res-cancelled-124',
            restaurantId: 'restaurant-uuid',
            userId: 'user-456',
            confirmationCode: 'CANCEL124',
            restaurantName: 'The Italian Place',
            guestInfo: {
              name: 'Jane Smith',
              email: 'guest@example.com',
              // No phone number
            },
            slotStart: '2025-12-08T19:00:00Z',
            slotEnd: '2025-12-08T20:30:00Z',
            partySize: 4,
            cancelledAt: new Date().toISOString(),
            cancelledBy: 'guest',
          },
        },
        headers: { 'correlation-id': 'test-correlation-124' },
        timestamp: Date.now().toString(),
        offset: '0',
      };

      await handler('reservations.reservation.cancelled', 0, cancellationMessage);

      // Only email notification created
      expect(mockRepository.create).toHaveBeenCalledTimes(1);
      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: NotificationChannel.EMAIL,
        }),
      );

      // Only email processor called
      expect(mockEmailProcessor.processEmailNotification).toHaveBeenCalledTimes(1);
      expect(mockSmsProcessor.processSmsNotification).not.toHaveBeenCalled();
    });

    it('should handle cancellation without cancelReason', async () => {
      consumer.onModuleInit();

      const handler = kafkaConsumerService.registerHandler.mock.calls.find(
        (call: [string, unknown]) => call[0] === 'reservations.reservation.cancelled',
      )?.[1] as Function;

      const emailNotification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        { variables: {} },
      );

      mockRepository.create.mockResolvedValue(emailNotification);

      const cancellationMessage = {
        key: 'res-cancelled-125',
        value: {
          type: 'ReservationCancelled',
          timestamp: new Date().toISOString(),
          payload: {
            reservationId: 'res-cancelled-125',
            restaurantId: 'restaurant-uuid',
            confirmationCode: 'CANCEL125',
            restaurantName: 'The Italian Place',
            guestInfo: {
              name: 'Jane Smith',
              email: 'guest@example.com',
            },
            slotStart: '2025-12-08T19:00:00Z',
            slotEnd: '2025-12-08T20:30:00Z',
            partySize: 4,
            cancelledAt: new Date().toISOString(),
            cancelledBy: 'system', // No cancelReason
          },
        },
        headers: { 'correlation-id': 'test-correlation-125' },
        timestamp: Date.now().toString(),
        offset: '0',
      };

      await expect(
        handler('reservations.reservation.cancelled', 0, cancellationMessage),
      ).resolves.not.toThrow();

      // Notification should still be created without cancelReason
      expect(mockRepository.create).toHaveBeenCalled();
    });

    it('should handle invalid ReservationCancelled event gracefully', async () => {
      consumer.onModuleInit();

      const handler = kafkaConsumerService.registerHandler.mock.calls.find(
        (call: [string, unknown]) => call[0] === 'reservations.reservation.cancelled',
      )?.[1] as Function;

      const invalidMessage = {
        key: null,
        value: { type: 'InvalidType' }, // Invalid event type
        headers: {},
        timestamp: Date.now().toString(),
        offset: '0',
      };

      // Should not throw, just log warning
      await expect(
        handler('reservations.reservation.cancelled', 0, invalidMessage),
      ).resolves.not.toThrow();

      // No notifications should be created
      expect(mockRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('Delivery Status Tracking', () => {
    it('should track delivery status for both email and SMS', async () => {
      const emailNotification = createMockNotification(
        NotificationChannel.EMAIL,
        NotificationType.CANCELLATION,
        { variables: {} },
      );
      const smsNotification = createMockNotification(
        NotificationChannel.SMS,
        NotificationType.CANCELLATION,
        { variables: {} },
      );

      // Mark both as sent
      mockRepository.findById
        .mockResolvedValueOnce(emailNotification)
        .mockResolvedValueOnce(smsNotification);

      mockRepository.updateStatus
        .mockResolvedValueOnce({
          ...emailNotification,
          status: NotificationStatus.SENT,
        })
        .mockResolvedValueOnce({
          ...smsNotification,
          status: NotificationStatus.SENT,
        });

      await notificationsService.markAsSent(emailNotification.id);
      await notificationsService.markAsSent(smsNotification.id);

      // Both should trigger analytics events
      expect(
        mockKafkaProducer.publishNotificationStatusChanged,
      ).toHaveBeenCalledTimes(2);
    });
  });
});
