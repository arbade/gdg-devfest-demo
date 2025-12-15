import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { NotificationsService } from '../notifications.service';
import { NotificationsRepository } from '../notifications.repository';
import { KafkaProducerService } from '../../kafka/kafka-producer.service';
import { RetryQueueService } from '../../queue/retry.queue';
import {
  UserPreferencesService,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '../../preferences/user-preferences.service';
import {
  NotificationType,
  NotificationChannel,
  NotificationStatus,
} from '@prisma/client';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let repository: jest.Mocked<NotificationsRepository>;
  let kafkaProducer: jest.Mocked<KafkaProducerService>;
  let retryQueue: jest.Mocked<RetryQueueService>;
  let userPreferencesService: jest.Mocked<UserPreferencesService>;

  const mockNotification = {
    id: 'notification-uuid',
    userId: 'user-uuid',
    reservationId: 'reservation-uuid',
    type: NotificationType.EMAIL_CONFIRMATION,
    channel: NotificationChannel.EMAIL,
    status: NotificationStatus.PENDING,
    recipient: 'test@example.com',
    content: { subject: 'Test', variables: {} },
    providerMessageId: null,
    sentAt: null,
    deliveredAt: null,
    errorMessage: null,
    retryCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByReservationId: jest.fn(),
      updateStatus: jest.fn(),
      incrementRetryCount: jest.fn(),
      findPendingRetries: jest.fn(),
    };

    const mockKafkaProducer = {
      publishNotificationStatusChanged: jest.fn().mockResolvedValue(undefined),
    };

    const mockRetryQueue = {
      scheduleRetry: jest.fn(),
      cancelRetry: jest.fn(),
    };

    // Story 5.6: Mock UserPreferencesService
    const mockUserPreferencesService = {
      getNotificationPreferences: jest.fn().mockResolvedValue(null), // Default: guest (bypass preferences)
      isEmailEnabled: jest.fn().mockResolvedValue(true),
      isSmsEnabled: jest.fn().mockResolvedValue(true),
      invalidateCache: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: NotificationsRepository, useValue: mockRepository },
        { provide: KafkaProducerService, useValue: mockKafkaProducer },
        { provide: RetryQueueService, useValue: mockRetryQueue },
        { provide: UserPreferencesService, useValue: mockUserPreferencesService },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
    repository = module.get(NotificationsRepository);
    kafkaProducer = module.get(KafkaProducerService);
    retryQueue = module.get(RetryQueueService);
    userPreferencesService = module.get(UserPreferencesService);
  });

  describe('createNotification', () => {
    it('should create a notification', async () => {
      repository.create.mockResolvedValue(mockNotification);

      const result = await service.createNotification({
        userId: 'user-uuid',
        reservationId: 'reservation-uuid',
        type: NotificationType.EMAIL_CONFIRMATION,
        channel: NotificationChannel.EMAIL,
        recipient: 'test@example.com',
        content: { subject: 'Test', variables: {} },
      });

      expect(repository.create).toHaveBeenCalledWith({
        userId: 'user-uuid',
        reservationId: 'reservation-uuid',
        type: NotificationType.EMAIL_CONFIRMATION,
        channel: NotificationChannel.EMAIL,
        recipient: 'test@example.com',
        content: { subject: 'Test', variables: {} },
      });
      expect(result).toEqual(mockNotification);
    });
  });

  describe('createConfirmationNotifications', () => {
    it('should create email and SMS confirmation notifications for guest users - AC4', async () => {
      const emailNotification = { ...mockNotification };
      const smsNotification = {
        ...mockNotification,
        id: 'sms-notification-uuid',
        type: NotificationType.SMS_CONFIRMATION,
        channel: NotificationChannel.SMS,
        recipient: '+1234567890',
      };

      // Guest user - preferences check returns null (bypass)
      userPreferencesService.getNotificationPreferences.mockResolvedValue(null);
      repository.create
        .mockResolvedValueOnce(emailNotification)
        .mockResolvedValueOnce(smsNotification);

      const result = await service.createConfirmationNotifications(
        'reservation-uuid',
        undefined, // Guest user
        { name: 'John', email: 'john@example.com', phone: '+1234567890' },
        {
          confirmationCode: 'ABC123',
          restaurantName: 'Test Restaurant',
          slotStart: '2025-12-15T18:00:00Z',
          partySize: 4,
        },
      );

      expect(result).toHaveLength(2);
      expect(repository.create).toHaveBeenCalledTimes(2);
    });

    it('should only create email notification if no phone provided', async () => {
      userPreferencesService.getNotificationPreferences.mockResolvedValue(null);
      repository.create.mockResolvedValue(mockNotification);

      const result = await service.createConfirmationNotifications(
        'reservation-uuid',
        'user-uuid',
        { name: 'John', email: 'john@example.com' },
        {
          confirmationCode: 'ABC123',
          slotStart: '2025-12-15T18:00:00Z',
          partySize: 4,
        },
      );

      expect(result).toHaveLength(1);
      expect(repository.create).toHaveBeenCalledTimes(1);
    });

    it('should skip email if user has email disabled - AC2', async () => {
      // User with email disabled
      userPreferencesService.getNotificationPreferences.mockResolvedValue({
        email: false,
        sms: true,
        push: true,
      });

      const smsNotification = {
        ...mockNotification,
        type: NotificationType.SMS_CONFIRMATION,
        channel: NotificationChannel.SMS,
        recipient: '+1234567890',
      };
      repository.create.mockResolvedValue(smsNotification);

      const result = await service.createConfirmationNotifications(
        'reservation-uuid',
        'user-uuid',
        { name: 'John', email: 'john@example.com', phone: '+1234567890' },
        {
          confirmationCode: 'ABC123',
          restaurantName: 'Test Restaurant',
          slotStart: '2025-12-15T18:00:00Z',
          partySize: 4,
        },
      );

      // Only SMS should be created
      expect(result).toHaveLength(1);
      expect(repository.create).toHaveBeenCalledTimes(1);
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: NotificationChannel.SMS,
        }),
      );
    });

    it('should skip SMS if user has SMS disabled - AC2', async () => {
      // User with SMS disabled (default behavior)
      userPreferencesService.getNotificationPreferences.mockResolvedValue({
        email: true,
        sms: false,
        push: true,
      });

      repository.create.mockResolvedValue(mockNotification);

      const result = await service.createConfirmationNotifications(
        'reservation-uuid',
        'user-uuid',
        { name: 'John', email: 'john@example.com', phone: '+1234567890' },
        {
          confirmationCode: 'ABC123',
          restaurantName: 'Test Restaurant',
          slotStart: '2025-12-15T18:00:00Z',
          partySize: 4,
        },
      );

      // Only email should be created
      expect(result).toHaveLength(1);
      expect(repository.create).toHaveBeenCalledTimes(1);
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          channel: NotificationChannel.EMAIL,
        }),
      );
    });
  });

  describe('createCancellationNotifications', () => {
    it('should create cancellation notifications', async () => {
      const cancellationNotification = {
        ...mockNotification,
        type: NotificationType.CANCELLATION,
      };

      repository.create.mockResolvedValue(cancellationNotification);

      const result = await service.createCancellationNotifications(
        'reservation-uuid',
        'user-uuid',
        { name: 'John', email: 'john@example.com' },
        {
          restaurantName: 'Test Restaurant',
          slotStart: '2025-12-15T18:00:00Z',
          cancelReason: 'Change of plans',
        },
      );

      expect(result).toHaveLength(1);
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: NotificationType.CANCELLATION,
        }),
      );
    });
  });

  describe('getNotification', () => {
    it('should return notification if found', async () => {
      repository.findById.mockResolvedValue(mockNotification);

      const result = await service.getNotification('notification-uuid');

      expect(result).toEqual(mockNotification);
    });

    it('should throw NotFoundException if not found', async () => {
      repository.findById.mockResolvedValue(null);

      await expect(service.getNotification('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getNotificationsForReservation', () => {
    it('should return notifications for a reservation', async () => {
      repository.findByReservationId.mockResolvedValue([mockNotification]);

      const result = await service.getNotificationsForReservation('reservation-uuid');

      expect(result).toEqual([mockNotification]);
      expect(repository.findByReservationId).toHaveBeenCalledWith('reservation-uuid');
    });
  });

  describe('updateStatus', () => {
    it('should update status and publish event', async () => {
      const updatedNotification = {
        ...mockNotification,
        status: NotificationStatus.SENT,
        sentAt: new Date(),
      };

      repository.findById.mockResolvedValue(mockNotification);
      repository.updateStatus.mockResolvedValue(updatedNotification);

      const result = await service.updateStatus(
        'notification-uuid',
        NotificationStatus.SENT,
      );

      expect(result.status).toBe(NotificationStatus.SENT);
      expect(kafkaProducer.publishNotificationStatusChanged).toHaveBeenCalled();
    });

    it('should not update if status unchanged', async () => {
      repository.findById.mockResolvedValue(mockNotification);

      const result = await service.updateStatus(
        'notification-uuid',
        NotificationStatus.PENDING,
      );

      expect(repository.updateStatus).not.toHaveBeenCalled();
      expect(result).toEqual(mockNotification);
    });
  });

  describe('markAsSent', () => {
    it('should mark notification as sent', async () => {
      const sentNotification = {
        ...mockNotification,
        status: NotificationStatus.SENT,
      };

      repository.findById.mockResolvedValue(mockNotification);
      repository.updateStatus.mockResolvedValue(sentNotification);

      const result = await service.markAsSent('notification-uuid');

      expect(result.status).toBe(NotificationStatus.SENT);
    });
  });

  describe('markAsDelivered', () => {
    it('should mark notification as delivered', async () => {
      const deliveredNotification = {
        ...mockNotification,
        status: NotificationStatus.DELIVERED,
      };

      repository.findById.mockResolvedValue({
        ...mockNotification,
        status: NotificationStatus.SENT,
      });
      repository.updateStatus.mockResolvedValue(deliveredNotification);

      const result = await service.markAsDelivered('notification-uuid');

      expect(result.status).toBe(NotificationStatus.DELIVERED);
    });
  });

  describe('markAsFailed', () => {
    it('should mark notification as failed and increment retry count', async () => {
      const failedNotification = {
        ...mockNotification,
        status: NotificationStatus.FAILED,
        errorMessage: 'SMTP error',
        retryCount: 1,
      };

      repository.findById.mockResolvedValue(mockNotification);
      repository.incrementRetryCount.mockResolvedValue({
        ...mockNotification,
        retryCount: 1,
      });
      repository.updateStatus.mockResolvedValue(failedNotification);

      const result = await service.markAsFailed('notification-uuid', 'SMTP error');

      expect(result.status).toBe(NotificationStatus.FAILED);
      expect(repository.incrementRetryCount).toHaveBeenCalled();
    });
  });

  describe('scheduleRetry', () => {
    it('should schedule retry if under max retries', async () => {
      repository.findById.mockResolvedValue(mockNotification);
      retryQueue.scheduleRetry.mockResolvedValue({ id: 'job-1' } as any);

      const result = await service.scheduleRetry('notification-uuid', 'Previous error');

      expect(result).toBe(true);
      expect(retryQueue.scheduleRetry).toHaveBeenCalledWith(
        'notification-uuid',
        0,
        'Previous error',
      );
    });

    it('should not schedule retry if max retries exceeded', async () => {
      const maxRetriedNotification = {
        ...mockNotification,
        retryCount: 3,
      };

      repository.findById.mockResolvedValue(maxRetriedNotification);

      const result = await service.scheduleRetry('notification-uuid');

      expect(result).toBe(false);
      expect(retryQueue.scheduleRetry).not.toHaveBeenCalled();
    });

    it('should return false if queue returns null', async () => {
      repository.findById.mockResolvedValue(mockNotification);
      retryQueue.scheduleRetry.mockResolvedValue(null);

      const result = await service.scheduleRetry('notification-uuid');

      expect(result).toBe(false);
    });
  });

  describe('getPendingRetries', () => {
    it('should return failed notifications eligible for retry', async () => {
      const failedNotifications = [
        { ...mockNotification, status: NotificationStatus.FAILED, retryCount: 1 },
      ];

      repository.findPendingRetries.mockResolvedValue(failedNotifications);

      const result = await service.getPendingRetries();

      expect(result).toEqual(failedNotifications);
      expect(repository.findPendingRetries).toHaveBeenCalledWith(3);
    });
  });
});
