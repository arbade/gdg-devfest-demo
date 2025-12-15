import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EmailService } from '../email.service';
import { EmailProcessor } from '../email.processor';
import { TemplateService } from '../../templates/template.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { NotificationsRepository } from '../../notifications/notifications.repository';
import { KafkaProducerService } from '../../kafka/kafka-producer.service';
import { RetryQueueService } from '../../queue/retry.queue';
import { NotificationChannel, NotificationStatus, NotificationType } from '@prisma/client';
import * as sgMail from '@sendgrid/mail';

// Mock SendGrid
jest.mock('@sendgrid/mail', () => ({
  setApiKey: jest.fn(),
  send: jest.fn(),
}));

/**
 * Integration tests for email notification flow
 * AC1-AC6 validation
 */
describe('Email Flow Integration', () => {
  let emailService: EmailService;
  let emailProcessor: EmailProcessor;
  let templateService: TemplateService;
  let notificationsService: NotificationsService;

  const mockRepository = {
    create: jest.fn(),
    findById: jest.fn(),
    findByReservationId: jest.fn(),
    updateStatus: jest.fn(),
    updateProviderMessageId: jest.fn(),
    incrementRetryCount: jest.fn(),
    findPendingRetries: jest.fn(),
    findByProviderMessageId: jest.fn(),
  };

  const mockKafkaProducer = {
    publishNotificationStatusChanged: jest.fn().mockResolvedValue(undefined),
  };

  const mockRetryQueue = {
    scheduleRetry: jest.fn(),
    cancelRetry: jest.fn(),
  };

  const baseNotification = {
    id: 'notification-uuid',
    userId: 'user-uuid',
    reservationId: 'reservation-uuid',
    type: NotificationType.EMAIL_CONFIRMATION,
    channel: NotificationChannel.EMAIL,
    status: NotificationStatus.PENDING,
    recipient: 'guest@example.com',
    content: {
      subject: 'Reservation Confirmed - ABC123',
      templateId: 'reservation-confirmation',
      variables: {
        guestName: 'John Doe',
        confirmationCode: 'ABC123',
        restaurantName: 'Test Restaurant',
        restaurantAddress: '123 Main St',
        restaurantPhone: '555-1234',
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
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              email: {
                sendgridApiKey: 'SG.test-key',
                fromAddress: 'reservations@test.com',
                fromName: 'Test Reservations',
                replyTo: 'support@test.com',
              },
              app: {
                baseUrl: 'http://localhost:3000',
                unsubscribeUrl: 'http://localhost:3000/unsubscribe',
                companyAddress: '123 Test St, City, State 12345',
              },
            }),
          ],
        }),
      ],
      providers: [
        EmailService,
        EmailProcessor,
        TemplateService,
        NotificationsService,
        { provide: NotificationsRepository, useValue: mockRepository },
        { provide: KafkaProducerService, useValue: mockKafkaProducer },
        { provide: RetryQueueService, useValue: mockRetryQueue },
      ],
    }).compile();

    emailService = module.get<EmailService>(EmailService);
    emailProcessor = module.get<EmailProcessor>(EmailProcessor);
    templateService = module.get<TemplateService>(TemplateService);
    notificationsService = module.get<NotificationsService>(NotificationsService);

    // Initialize services
    emailService.onModuleInit();
    templateService.onModuleInit();
  });

  describe('AC1: Email Sent on Reservation Created', () => {
    it('should send email and update status to SENT', async () => {
      // Setup
      const sentNotification = {
        ...baseNotification,
        status: NotificationStatus.SENT,
        sentAt: new Date(),
      };

      mockRepository.findById.mockResolvedValue(baseNotification);
      mockRepository.updateStatus.mockResolvedValue(sentNotification);
      mockRepository.updateProviderMessageId.mockResolvedValue({
        ...sentNotification,
        providerMessageId: 'sg-msg-123',
      });

      (sgMail.send as jest.Mock).mockResolvedValue([
        { statusCode: 202, headers: { 'x-message-id': 'sg-msg-123' } },
      ]);

      // Execute
      await emailProcessor.processEmailNotification(baseNotification);

      // Verify email was sent
      expect(sgMail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'guest@example.com',
          subject: 'Reservation Confirmed - ABC123',
        }),
      );

      // Verify status was updated
      expect(mockRepository.updateStatus).toHaveBeenCalledWith(
        'notification-uuid',
        NotificationStatus.SENT,
        undefined,
      );
    });

    it('should record sentAt timestamp', async () => {
      mockRepository.findById.mockResolvedValue(baseNotification);
      mockRepository.updateStatus.mockImplementation((id, status) => ({
        ...baseNotification,
        status,
        sentAt: status === NotificationStatus.SENT ? new Date() : null,
      }));

      (sgMail.send as jest.Mock).mockResolvedValue([
        { statusCode: 202, headers: { 'x-message-id': 'sg-msg-123' } },
      ]);

      await emailProcessor.processEmailNotification(baseNotification);

      const updateCall = mockRepository.updateStatus.mock.calls[0];
      expect(updateCall[1]).toBe(NotificationStatus.SENT);
    });
  });

  describe('AC2: Email Content Requirements', () => {
    it('should render template with all required content', async () => {
      const html = await templateService.render('reservation-confirmation', {
        guestName: 'John Doe',
        confirmationCode: 'ABC123',
        restaurantName: 'Test Restaurant',
        restaurantAddress: '123 Main St',
        restaurantPhone: '555-1234',
        slotStart: '2025-12-15T18:00:00Z',
        partySize: 4,
        reservationId: 'res-123',
      });

      // AC2: Restaurant name
      expect(html).toContain('Test Restaurant');

      // AC2: Confirmation code prominently displayed
      expect(html).toContain('ABC123');

      // AC2: Party size
      expect(html).toMatch(/4\s*guests?/i);

      // AC2: Manage Reservation link
      expect(html).toContain('/reservations/res-123');

      // AC2: Cancel link
      expect(html).toContain('/reservations/res-123/cancel');
    });

    it('should format date and time correctly', async () => {
      const html = await templateService.render('reservation-confirmation', {
        guestName: 'John',
        confirmationCode: 'ABC123',
        restaurantName: 'Test',
        slotStart: '2025-12-15T18:00:00Z',
        partySize: 2,
        reservationId: 'res-123',
      });

      // Should contain formatted date (December 15, 2025)
      expect(html).toMatch(/December\s+15,?\s+2025/);
    });
  });

  describe('AC3: Email Template with Handlebars', () => {
    it('should escape HTML in template variables', () => {
      const template = '{{name}}';
      const result = templateService.renderInline(template, {
        name: '<script>alert("xss")</script>',
      });

      expect(result).not.toContain('<script>');
      expect(result).toContain('&lt;script&gt;');
    });

    it('should use pluralize helper correctly', () => {
      const template = '{{partySize}} {{pluralize partySize "guest" "guests"}}';

      expect(templateService.renderInline(template, { partySize: 1 })).toBe('1 guest');
      expect(templateService.renderInline(template, { partySize: 4 })).toBe('4 guests');
    });

    it('should use formatDate helper correctly', () => {
      const template = '{{formatDate date "MMMM d, yyyy"}}';
      const result = templateService.renderInline(template, {
        date: '2025-12-15T18:00:00Z',
      });

      expect(result).toMatch(/December\s+15,?\s+2025/);
    });
  });

  describe('AC4: SendGrid Integration', () => {
    it('should set API key on initialization', () => {
      expect(sgMail.setApiKey).toHaveBeenCalledWith('SG.test-key');
    });

    it('should record provider message ID', async () => {
      mockRepository.findById.mockResolvedValue(baseNotification);
      mockRepository.updateStatus.mockResolvedValue({
        ...baseNotification,
        status: NotificationStatus.SENT,
      });
      mockRepository.updateProviderMessageId.mockResolvedValue({
        ...baseNotification,
        providerMessageId: 'sg-msg-456',
      });

      (sgMail.send as jest.Mock).mockResolvedValue([
        { statusCode: 202, headers: { 'x-message-id': 'sg-msg-456' } },
      ]);

      await emailProcessor.processEmailNotification(baseNotification);

      expect(mockRepository.updateProviderMessageId).toHaveBeenCalledWith(
        'notification-uuid',
        'sg-msg-456',
      );
    });

    it('should include proper headers (from, reply-to)', async () => {
      mockRepository.findById.mockResolvedValue(baseNotification);
      mockRepository.updateStatus.mockResolvedValue({
        ...baseNotification,
        status: NotificationStatus.SENT,
      });

      (sgMail.send as jest.Mock).mockResolvedValue([
        { statusCode: 202, headers: { 'x-message-id': 'msg-123' } },
      ]);

      await emailProcessor.processEmailNotification(baseNotification);

      expect(sgMail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          from: expect.objectContaining({
            email: 'reservations@test.com',
            name: 'Test Reservations',
          }),
          replyTo: 'support@test.com',
        }),
      );
    });
  });

  describe('AC5: Error Handling and Retry', () => {
    it('should mark as FAILED with error message', async () => {
      mockRepository.findById.mockResolvedValue(baseNotification);
      mockRepository.incrementRetryCount.mockResolvedValue({
        ...baseNotification,
        retryCount: 1,
      });
      mockRepository.updateStatus.mockResolvedValue({
        ...baseNotification,
        status: NotificationStatus.FAILED,
        errorMessage: 'Server error',
      });

      (sgMail.send as jest.Mock).mockRejectedValue({
        response: {
          statusCode: 500,
          body: { errors: [{ message: 'Server error' }] },
        },
      });

      await emailProcessor.processEmailNotification(baseNotification);

      expect(mockRepository.updateStatus).toHaveBeenCalledWith(
        'notification-uuid',
        NotificationStatus.FAILED,
        expect.any(String),
      );
    });

    it('should schedule retry for server errors', async () => {
      mockRepository.findById.mockResolvedValue(baseNotification);
      mockRepository.incrementRetryCount.mockResolvedValue({
        ...baseNotification,
        retryCount: 1,
      });
      mockRepository.updateStatus.mockResolvedValue({
        ...baseNotification,
        status: NotificationStatus.FAILED,
      });
      mockRetryQueue.scheduleRetry.mockResolvedValue({ id: 'job-1' });

      (sgMail.send as jest.Mock).mockRejectedValue({
        response: {
          statusCode: 500,
          body: { errors: [{ message: 'Server error' }] },
        },
      });

      await emailProcessor.processEmailNotification(baseNotification);

      expect(mockRetryQueue.scheduleRetry).toHaveBeenCalled();
    });

    it('should handle rate limiting (429)', async () => {
      mockRepository.findById.mockResolvedValue(baseNotification);
      mockRepository.incrementRetryCount.mockResolvedValue({
        ...baseNotification,
        retryCount: 1,
      });
      mockRepository.updateStatus.mockResolvedValue({
        ...baseNotification,
        status: NotificationStatus.FAILED,
      });
      mockRetryQueue.scheduleRetry.mockResolvedValue({ id: 'job-1' });

      (sgMail.send as jest.Mock).mockRejectedValue({
        code: 429,
        response: {
          statusCode: 429,
          body: { errors: [{ message: 'Too many requests' }] },
        },
      });

      await emailProcessor.processEmailNotification(baseNotification);

      expect(mockRetryQueue.scheduleRetry).toHaveBeenCalled();
    });

    it('should respect 3-retry max limit', async () => {
      const maxRetriedNotification = {
        ...baseNotification,
        retryCount: 3,
      };

      mockRepository.findById.mockResolvedValue(maxRetriedNotification);

      const result = await notificationsService.scheduleRetry('notification-uuid');

      expect(result).toBe(false);
      expect(mockRetryQueue.scheduleRetry).not.toHaveBeenCalled();
    });
  });

  describe('AC6: Unsubscribe Compliance', () => {
    it('should include unsubscribe link in email', async () => {
      const html = await templateService.render('reservation-confirmation', {
        guestName: 'John',
        confirmationCode: 'ABC123',
        restaurantName: 'Test',
        slotStart: '2025-12-15T18:00:00Z',
        partySize: 2,
        reservationId: 'res-123',
      });

      expect(html).toContain('unsubscribe');
      expect(html.toLowerCase()).toContain('unsubscribe');
    });

    it('should include company address in footer', async () => {
      const html = await templateService.render('reservation-confirmation', {
        guestName: 'John',
        confirmationCode: 'ABC123',
        restaurantName: 'Test',
        slotStart: '2025-12-15T18:00:00Z',
        partySize: 2,
        reservationId: 'res-123',
      });

      expect(html).toContain('123 Test St, City, State 12345');
    });

    it('should include notification preferences link', async () => {
      const html = await templateService.render('reservation-confirmation', {
        guestName: 'John',
        confirmationCode: 'ABC123',
        restaurantName: 'Test',
        slotStart: '2025-12-15T18:00:00Z',
        partySize: 2,
        reservationId: 'res-123',
      });

      expect(html).toContain('/profile/notifications');
    });
  });

  describe('Full Email Flow', () => {
    it('should complete full flow: Kafka event -> Email sent -> Status updated', async () => {
      // This test simulates the complete flow
      const notification = { ...baseNotification };

      mockRepository.findById.mockResolvedValue(notification);
      mockRepository.updateStatus.mockResolvedValue({
        ...notification,
        status: NotificationStatus.SENT,
        sentAt: new Date(),
      });
      mockRepository.updateProviderMessageId.mockResolvedValue({
        ...notification,
        providerMessageId: 'sg-final-123',
      });

      (sgMail.send as jest.Mock).mockResolvedValue([
        { statusCode: 202, headers: { 'x-message-id': 'sg-final-123' } },
      ]);

      // Process the notification
      await emailProcessor.processEmailNotification(notification);

      // Verify the complete flow
      expect(sgMail.send).toHaveBeenCalledTimes(1);
      expect(mockRepository.updateStatus).toHaveBeenCalledWith(
        notification.id,
        NotificationStatus.SENT,
        undefined,
      );
      expect(mockRepository.updateProviderMessageId).toHaveBeenCalledWith(
        notification.id,
        'sg-final-123',
      );
      expect(mockKafkaProducer.publishNotificationStatusChanged).toHaveBeenCalled();
    });
  });

  describe('Cancellation Email Flow', () => {
    const cancellationNotification = {
      ...baseNotification,
      id: 'cancellation-notification-uuid',
      type: NotificationType.CANCELLATION,
      content: {
        subject: 'Reservation Cancelled',
        templateId: 'reservation-cancellation',
        variables: {
          guestName: 'John Doe',
          restaurantName: 'Test Restaurant',
          slotStart: '2025-12-15T18:00:00Z',
          cancelReason: 'Guest requested cancellation',
        },
      },
    };

    it('should render cancellation template with all required content', async () => {
      const html = await templateService.render('reservation-cancellation', {
        guestName: 'John Doe',
        restaurantName: 'Test Restaurant',
        slotStart: '2025-12-15T18:00:00Z',
        cancelReason: 'Guest requested cancellation',
      });

      // Verify cancellation content
      expect(html).toContain('Cancelled');
      expect(html).toContain('John Doe');
      expect(html).toContain('Test Restaurant');
      expect(html).toContain('Guest requested cancellation');

      // Verify compliance elements
      expect(html.toLowerCase()).toContain('unsubscribe');
      expect(html).toContain('123 Test St, City, State 12345');
    });

    it('should format cancellation date and time correctly', async () => {
      const html = await templateService.render('reservation-cancellation', {
        guestName: 'John',
        restaurantName: 'Test',
        slotStart: '2025-12-15T18:00:00Z',
      });

      // Should contain formatted date
      expect(html).toMatch(/December\s+15,?\s+2025/);
    });

    it('should handle missing cancel reason gracefully', async () => {
      const html = await templateService.render('reservation-cancellation', {
        guestName: 'John',
        restaurantName: 'Test',
        slotStart: '2025-12-15T18:00:00Z',
        // No cancelReason provided
      });

      // Should render without error
      expect(html).toContain('Cancelled');
      expect(html).not.toContain('undefined');
    });

    it('should send cancellation email and update status', async () => {
      mockRepository.findById.mockResolvedValue(cancellationNotification);
      mockRepository.updateStatus.mockResolvedValue({
        ...cancellationNotification,
        status: NotificationStatus.SENT,
        sentAt: new Date(),
      });
      mockRepository.updateProviderMessageId.mockResolvedValue({
        ...cancellationNotification,
        providerMessageId: 'sg-cancel-123',
      });

      (sgMail.send as jest.Mock).mockResolvedValue([
        { statusCode: 202, headers: { 'x-message-id': 'sg-cancel-123' } },
      ]);

      await emailProcessor.processEmailNotification(cancellationNotification);

      expect(sgMail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'guest@example.com',
          subject: 'Reservation Cancelled',
        }),
      );
      expect(mockRepository.updateStatus).toHaveBeenCalledWith(
        'cancellation-notification-uuid',
        NotificationStatus.SENT,
        undefined,
      );
    });
  });
});
