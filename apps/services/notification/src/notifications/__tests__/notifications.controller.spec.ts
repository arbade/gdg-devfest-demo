import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationsController } from '../notifications.controller';
import { NotificationsService } from '../notifications.service';
import { UserPreferencesService } from '../../preferences/user-preferences.service';
import {
  NotificationType,
  NotificationChannel,
  NotificationStatus,
} from '@prisma/client';

/**
 * Unit tests for NotificationsController
 * Story 5.6: AC5 - Global Unsubscribe Respected
 */
describe('NotificationsController', () => {
  let controller: NotificationsController;
  let notificationsService: jest.Mocked<NotificationsService>;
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
    createdAt: new Date('2025-12-08T10:00:00Z'),
    updatedAt: new Date('2025-12-08T10:00:00Z'),
  };

  // Mock fetch globally
  const mockFetch = jest.fn();
  global.fetch = mockFetch;

  beforeEach(async () => {
    jest.clearAllMocks();

    const mockNotificationsService = {
      getNotification: jest.fn(),
      getNotificationsForReservation: jest.fn(),
      updateStatus: jest.fn(),
    };

    const mockUserPreferencesService = {
      invalidateCache: jest.fn().mockResolvedValue(undefined),
    };

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: unknown) => {
        if (key === 'auth.serviceUrl') return 'http://localhost:3001';
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [
        { provide: NotificationsService, useValue: mockNotificationsService },
        { provide: UserPreferencesService, useValue: mockUserPreferencesService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    controller = module.get<NotificationsController>(NotificationsController);
    notificationsService = module.get(NotificationsService);
    userPreferencesService = module.get(UserPreferencesService);
  });

  describe('getNotification', () => {
    it('should return notification by ID', async () => {
      notificationsService.getNotification.mockResolvedValue(mockNotification);

      const result = await controller.getNotification('notification-uuid');

      expect(result.id).toBe('notification-uuid');
      expect(result.type).toBe(NotificationType.EMAIL_CONFIRMATION);
      expect(notificationsService.getNotification).toHaveBeenCalledWith('notification-uuid');
    });

    it('should propagate NotFoundException', async () => {
      notificationsService.getNotification.mockRejectedValue(new NotFoundException());

      await expect(controller.getNotification('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getNotificationsForReservation', () => {
    it('should return all notifications for a reservation', async () => {
      const notifications = [mockNotification, { ...mockNotification, id: 'notif-2' }];
      notificationsService.getNotificationsForReservation.mockResolvedValue(notifications);

      const result = await controller.getNotificationsForReservation('reservation-uuid');

      expect(result).toHaveLength(2);
      expect(notificationsService.getNotificationsForReservation).toHaveBeenCalledWith(
        'reservation-uuid',
      );
    });
  });

  describe('updateStatus', () => {
    it('should update notification status', async () => {
      const updatedNotification = { ...mockNotification, status: NotificationStatus.SENT };
      notificationsService.updateStatus.mockResolvedValue(updatedNotification);

      const result = await controller.updateStatus('notification-uuid', {
        status: NotificationStatus.SENT,
      });

      expect(result.status).toBe(NotificationStatus.SENT);
      expect(notificationsService.updateStatus).toHaveBeenCalledWith(
        'notification-uuid',
        NotificationStatus.SENT,
        undefined,
      );
    });

    it('should pass error message when status is FAILED', async () => {
      const failedNotification = {
        ...mockNotification,
        status: NotificationStatus.FAILED,
        errorMessage: 'SMTP error',
      };
      notificationsService.updateStatus.mockResolvedValue(failedNotification);

      const result = await controller.updateStatus('notification-uuid', {
        status: NotificationStatus.FAILED,
        errorMessage: 'SMTP error',
      });

      expect(result.status).toBe(NotificationStatus.FAILED);
      expect(result.errorMessage).toBe('SMTP error');
      expect(notificationsService.updateStatus).toHaveBeenCalledWith(
        'notification-uuid',
        NotificationStatus.FAILED,
        'SMTP error',
      );
    });
  });

  describe('emailWebhook', () => {
    it('should process email webhook and return received: true', async () => {
      const result = await controller.emailWebhook({
        messageId: 'provider-msg-id',
        status: 'delivered',
      });

      expect(result).toEqual({ received: true });
    });

    it('should handle failed status with error message', async () => {
      const result = await controller.emailWebhook({
        messageId: 'provider-msg-id',
        status: 'failed',
        errorMessage: 'Invalid recipient',
        errorCode: 'INVALID_EMAIL',
      });

      expect(result).toEqual({ received: true });
    });
  });

  describe('smsWebhook', () => {
    it('should process SMS webhook and return received: true', async () => {
      const result = await controller.smsWebhook({
        messageId: 'twilio-msg-id',
        status: 'sent',
      });

      expect(result).toEqual({ received: true });
    });

    it('should handle bounced status', async () => {
      const result = await controller.smsWebhook({
        messageId: 'twilio-msg-id',
        status: 'bounced',
        errorMessage: 'Phone number unreachable',
      });

      expect(result).toEqual({ received: true });
    });
  });

  describe('unsubscribeWebhook - Story 5.6 AC5', () => {
    const mockUserId = '123e4567-e89b-12d3-a456-426614174000';

    beforeEach(() => {
      // Reset fetch mock for each test
      mockFetch.mockReset();
    });

    it('should update preferences and invalidate cache on successful unsubscribe', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
      });

      const result = await controller.unsubscribeWebhook({
        userId: mockUserId,
        email: 'test@example.com',
      });

      expect(result).toEqual({ received: true, updated: true });
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining(`/api/internal/users/${mockUserId}/preferences`),
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ notifications: { email: false } }),
        }),
      );
      expect(userPreferencesService.invalidateCache).toHaveBeenCalledWith(mockUserId);
    });

    it('should return updated: false if Auth Service returns error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
      });

      const result = await controller.unsubscribeWebhook({
        userId: mockUserId,
      });

      expect(result).toEqual({ received: true, updated: false });
      expect(userPreferencesService.invalidateCache).not.toHaveBeenCalled();
    });

    it('should return updated: false if Auth Service is unavailable', async () => {
      mockFetch.mockRejectedValue(new Error('Connection refused'));

      const result = await controller.unsubscribeWebhook({
        userId: mockUserId,
      });

      expect(result).toEqual({ received: true, updated: false });
    });

    it('should handle optional fields (timestamp, reason, signature)', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
      });

      const result = await controller.unsubscribeWebhook({
        userId: mockUserId,
        email: 'test@example.com',
        timestamp: '2025-12-08T10:00:00Z',
        reason: 'Too many emails',
        signature: 'webhook-signature-hash',
      });

      expect(result).toEqual({ received: true, updated: true });
    });

    it('should always return received: true even on errors (prevent webhook retries)', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await controller.unsubscribeWebhook({
        userId: mockUserId,
      });

      // Should return received: true to prevent provider from retrying
      expect(result.received).toBe(true);
    });
  });
});
