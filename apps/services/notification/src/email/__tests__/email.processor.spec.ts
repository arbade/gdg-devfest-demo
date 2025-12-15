import { Test, TestingModule } from '@nestjs/testing';
import { EmailProcessor } from '../email.processor';
import { EmailService, SendEmailResponse } from '../email.service';
import { TemplateService } from '../../templates/template.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { NotificationChannel, NotificationStatus, NotificationType } from '@prisma/client';

describe('EmailProcessor', () => {
  let processor: EmailProcessor;
  let emailService: jest.Mocked<EmailService>;
  let templateService: jest.Mocked<TemplateService>;
  let notificationsService: jest.Mocked<NotificationsService>;

  const mockNotification = {
    id: 'notification-uuid',
    userId: 'user-uuid',
    reservationId: 'reservation-uuid',
    type: NotificationType.EMAIL_CONFIRMATION,
    channel: NotificationChannel.EMAIL,
    status: NotificationStatus.PENDING,
    recipient: 'test@example.com',
    content: {
      subject: 'Test Subject',
      templateId: 'reservation-confirmation',
      variables: {
        guestName: 'John',
        confirmationCode: 'ABC123',
        restaurantName: 'Test Restaurant',
        slotStart: '2025-12-15T18:00:00Z',
        partySize: 4,
      },
    },
    providerMessageId: null,
    sentAt: null,
    deliveredAt: null,
    errorMessage: null,
    retryCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockEmailService = {
      send: jest.fn(),
    };

    const mockTemplateService = {
      render: jest.fn(),
    };

    const mockNotificationsService = {
      markAsSent: jest.fn(),
      markAsFailed: jest.fn(),
      updateProviderMessageId: jest.fn(),
      scheduleRetry: jest.fn(),
      getNotification: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailProcessor,
        { provide: EmailService, useValue: mockEmailService },
        { provide: TemplateService, useValue: mockTemplateService },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    processor = module.get<EmailProcessor>(EmailProcessor);
    emailService = module.get(EmailService);
    templateService = module.get(TemplateService);
    notificationsService = module.get(NotificationsService);
  });

  describe('processEmailNotification', () => {
    it('should send email successfully and update status', async () => {
      const renderedHtml = '<html>Rendered content</html>';
      const sendResponse: SendEmailResponse = {
        success: true,
        messageId: 'sendgrid-msg-123',
        statusCode: 202,
      };

      templateService.render.mockResolvedValue(renderedHtml);
      emailService.send.mockResolvedValue(sendResponse);
      notificationsService.markAsSent.mockResolvedValue({
        ...mockNotification,
        status: NotificationStatus.SENT,
      });

      await processor.processEmailNotification(mockNotification);

      // Verify template rendering
      expect(templateService.render).toHaveBeenCalledWith(
        'reservation-confirmation',
        expect.objectContaining({
          guestName: 'John',
          confirmationCode: 'ABC123',
          reservationId: 'reservation-uuid',
        }),
      );

      // Verify email sending
      expect(emailService.send).toHaveBeenCalledWith({
        to: 'test@example.com',
        subject: 'Test Subject',
        html: renderedHtml,
      });

      // Verify status update
      expect(notificationsService.markAsSent).toHaveBeenCalledWith('notification-uuid');

      // Verify provider message ID update
      expect(notificationsService.updateProviderMessageId).toHaveBeenCalledWith(
        'notification-uuid',
        'sendgrid-msg-123',
      );
    });

    it('should skip non-email notifications', async () => {
      const smsNotification = {
        ...mockNotification,
        channel: NotificationChannel.SMS,
      };

      await processor.processEmailNotification(smsNotification);

      expect(templateService.render).not.toHaveBeenCalled();
      expect(emailService.send).not.toHaveBeenCalled();
    });

    it('should skip already sent notifications', async () => {
      const sentNotification = {
        ...mockNotification,
        status: NotificationStatus.SENT,
      };

      await processor.processEmailNotification(sentNotification);

      expect(templateService.render).not.toHaveBeenCalled();
      expect(emailService.send).not.toHaveBeenCalled();
    });

    it('should handle rate limiting and schedule retry', async () => {
      const sendResponse: SendEmailResponse = {
        success: false,
        statusCode: 429,
        error: 'Rate limit exceeded',
        errorCode: 'RATE_LIMITED',
        isRateLimited: true,
        isRetryable: true,
      };

      templateService.render.mockResolvedValue('<html>Content</html>');
      emailService.send.mockResolvedValue(sendResponse);
      notificationsService.scheduleRetry.mockResolvedValue(true);

      await processor.processEmailNotification(mockNotification);

      expect(notificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-uuid',
        'Rate limit exceeded',
      );
      expect(notificationsService.scheduleRetry).toHaveBeenCalledWith(
        'notification-uuid',
        'Rate limit exceeded',
      );
    });

    it('should handle server error and schedule retry', async () => {
      const sendResponse: SendEmailResponse = {
        success: false,
        statusCode: 500,
        error: 'Internal server error',
        errorCode: 'SERVER_ERROR',
        isRetryable: true,
      };

      templateService.render.mockResolvedValue('<html>Content</html>');
      emailService.send.mockResolvedValue(sendResponse);
      notificationsService.scheduleRetry.mockResolvedValue(true);

      await processor.processEmailNotification(mockNotification);

      expect(notificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-uuid',
        'Internal server error',
      );
      expect(notificationsService.scheduleRetry).toHaveBeenCalled();
    });

    it('should handle client error without retry', async () => {
      const sendResponse: SendEmailResponse = {
        success: false,
        statusCode: 400,
        error: 'Bad request',
        errorCode: 'CLIENT_ERROR',
        isRetryable: false,
      };

      templateService.render.mockResolvedValue('<html>Content</html>');
      emailService.send.mockResolvedValue(sendResponse);

      await processor.processEmailNotification(mockNotification);

      expect(notificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-uuid',
        'Bad request',
      );
      expect(notificationsService.scheduleRetry).not.toHaveBeenCalled();
    });

    it('should handle template rendering errors as non-retryable', async () => {
      // Template errors are NOT retryable - the data/template won't fix itself
      templateService.render.mockRejectedValue(new Error('Template not found'));
      notificationsService.scheduleRetry.mockResolvedValue(true);

      await processor.processEmailNotification(mockNotification);

      expect(notificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-uuid',
        'Template not found',
      );
      // Template errors should NOT trigger retry
      expect(notificationsService.scheduleRetry).not.toHaveBeenCalled();
    });

    it('should use default template ID if not specified', async () => {
      const notificationWithoutTemplate = {
        ...mockNotification,
        content: {
          subject: 'Test',
          variables: { guestName: 'John' },
        },
      };

      const sendResponse: SendEmailResponse = {
        success: true,
        messageId: 'msg-123',
        statusCode: 202,
      };

      templateService.render.mockResolvedValue('<html>Content</html>');
      emailService.send.mockResolvedValue(sendResponse);

      await processor.processEmailNotification(notificationWithoutTemplate);

      expect(templateService.render).toHaveBeenCalledWith(
        'reservation-confirmation',
        expect.any(Object),
      );
    });

    it('should use default subject if not specified', async () => {
      const notificationWithoutSubject = {
        ...mockNotification,
        content: {
          templateId: 'reservation-confirmation',
          variables: { guestName: 'John' },
        },
      };

      const sendResponse: SendEmailResponse = {
        success: true,
        messageId: 'msg-123',
        statusCode: 202,
      };

      templateService.render.mockResolvedValue('<html>Content</html>');
      emailService.send.mockResolvedValue(sendResponse);

      await processor.processEmailNotification(notificationWithoutSubject);

      expect(emailService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Reservation Confirmation',
        }),
      );
    });
  });

  describe('processPendingEmails', () => {
    it('should process multiple email notifications', async () => {
      const notifications = [
        mockNotification,
        { ...mockNotification, id: 'notification-2' },
      ];

      templateService.render.mockResolvedValue('<html>Content</html>');
      emailService.send.mockResolvedValue({
        success: true,
        messageId: 'msg-123',
        statusCode: 202,
      });
      notificationsService.getNotification.mockResolvedValue({
        ...mockNotification,
        status: NotificationStatus.SENT,
      });

      const result = await processor.processPendingEmails(notifications);

      expect(result.processed).toBe(2);
      expect(result.succeeded).toBe(2);
      expect(result.failed).toBe(0);
    });

    it('should filter out non-email notifications', async () => {
      const notifications = [
        mockNotification,
        { ...mockNotification, id: 'sms-1', channel: NotificationChannel.SMS },
      ];

      templateService.render.mockResolvedValue('<html>Content</html>');
      emailService.send.mockResolvedValue({
        success: true,
        messageId: 'msg-123',
        statusCode: 202,
      });
      notificationsService.getNotification.mockResolvedValue({
        ...mockNotification,
        status: NotificationStatus.SENT,
      });

      const result = await processor.processPendingEmails(notifications);

      expect(result.processed).toBe(1); // Only email notification
    });

    it('should count failed notifications', async () => {
      const notifications = [mockNotification];

      templateService.render.mockResolvedValue('<html>Content</html>');
      emailService.send.mockResolvedValue({
        success: false,
        statusCode: 500,
        error: 'Server error',
        isRetryable: true,
      });
      notificationsService.getNotification.mockResolvedValue({
        ...mockNotification,
        status: NotificationStatus.FAILED,
      });

      const result = await processor.processPendingEmails(notifications);

      expect(result.processed).toBe(1);
      expect(result.succeeded).toBe(0);
      expect(result.failed).toBe(1);
    });
  });
});
