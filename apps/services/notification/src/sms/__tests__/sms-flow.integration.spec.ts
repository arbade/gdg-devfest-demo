import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { NotificationChannel, NotificationStatus, NotificationType } from '@prisma/client';
import { SmsService } from '../sms.service';
import { SmsProcessor } from '../sms.processor';
import { NotificationsService } from '../../notifications/notifications.service';
import {
  formatConfirmationSms,
  formatCancellationSms,
  isWithinSmsLimit,
} from '../formatters/sms-message.formatter';
import { validatePhone } from '../validators/phone.validator';

describe('SMS Flow Integration', () => {
  let smsService: SmsService;
  let smsProcessor: SmsProcessor;
  let notificationsService: jest.Mocked<NotificationsService>;

  // Config returns unconfigured to use dev mode (no actual Twilio calls)
  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config: Record<string, string | undefined> = {
        'sms.twilioAccountSid': undefined, // Not configured = dev mode
        'sms.twilioAuthToken': undefined,
        'sms.twilioFromNumber': '+15551234567',
      };
      return config[key];
    }),
  };

  const mockNotificationsService = {
    markAsSent: jest.fn(),
    markAsFailed: jest.fn(),
    scheduleRetry: jest.fn(),
    updateProviderMessageId: jest.fn(),
    getNotification: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmsService,
        SmsProcessor,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: NotificationsService,
          useValue: mockNotificationsService,
        },
      ],
    }).compile();

    smsService = module.get<SmsService>(SmsService);
    smsProcessor = module.get<SmsProcessor>(SmsProcessor);
    notificationsService = module.get(NotificationsService);

    // Initialize service (in dev mode)
    smsService.onModuleInit();
  });

  describe('Full SMS Flow: Confirmation (Dev Mode)', () => {
    it('should process confirmation SMS from notification to delivery', async () => {
      // Setup: Create a confirmation notification like Kafka consumer would
      const notification = {
        id: 'notification-123',
        reservationId: 'reservation-456',
        userId: 'user-789',
        channel: NotificationChannel.SMS,
        type: NotificationType.SMS_CONFIRMATION,
        status: NotificationStatus.PENDING,
        recipient: '+14155559876',
        content: {
          variables: {
            guestName: 'Jane Smith',
            confirmationCode: 'XYZ789',
            restaurantName: 'La Bella Italia',
            slotStart: '2025-12-15T18:30:00Z',
            partySize: 6,
          },
        },
        retryCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        sentAt: null,
        deliveredAt: null,
        errorMessage: null,
        providerMessageId: null,
      };

      // Execute: Process the notification (in dev mode - won't actually call Twilio)
      await smsProcessor.processSmsNotification(notification as any);

      // Verify: Phone was validated
      const phoneResult = validatePhone(notification.recipient);
      expect(phoneResult.isValid).toBe(true);

      // Verify: Status was updated (dev mode returns success)
      expect(notificationsService.markAsSent).toHaveBeenCalledWith('notification-123');
      expect(notificationsService.updateProviderMessageId).toHaveBeenCalledWith(
        'notification-123',
        expect.stringMatching(/^dev-/),
      );
    });
  });

  describe('Full SMS Flow: Cancellation (Dev Mode)', () => {
    it('should process cancellation SMS from notification to delivery', async () => {
      const notification = {
        id: 'notification-456',
        reservationId: 'reservation-789',
        userId: 'user-123',
        channel: NotificationChannel.SMS,
        type: NotificationType.CANCELLATION,
        status: NotificationStatus.PENDING,
        recipient: '+442071234567',
        content: {
          variables: {
            restaurantName: 'The British Pub',
            slotStart: '2025-12-20T20:00:00Z',
            cancelReason: 'Guest requested cancellation',
          },
        },
        retryCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        sentAt: null,
        deliveredAt: null,
        errorMessage: null,
        providerMessageId: null,
      };

      await smsProcessor.processSmsNotification(notification as any);

      expect(notificationsService.markAsSent).toHaveBeenCalledWith('notification-456');
    });
  });

  describe('Full SMS Flow: Phone Validation Rejection', () => {
    it('should reject notification with invalid phone number', async () => {
      const notification = {
        id: 'notification-bad-phone',
        reservationId: 'reservation-123',
        userId: 'user-456',
        channel: NotificationChannel.SMS,
        type: NotificationType.SMS_CONFIRMATION,
        status: NotificationStatus.PENDING,
        recipient: '555-123-4567', // Invalid - not E.164
        content: {
          variables: {
            guestName: 'Bad Phone User',
            confirmationCode: 'BAD001',
            restaurantName: 'Test Restaurant',
            slotStart: '2025-12-08T19:00:00Z',
            partySize: 2,
          },
        },
        retryCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        sentAt: null,
        deliveredAt: null,
        errorMessage: null,
        providerMessageId: null,
      };

      await smsProcessor.processSmsNotification(notification as any);

      // Should mark as failed without retry
      expect(notificationsService.markAsFailed).toHaveBeenCalledWith(
        'notification-bad-phone',
        expect.stringContaining('Invalid phone format'),
      );
      expect(notificationsService.scheduleRetry).not.toHaveBeenCalled();
    });
  });

  describe('Message Character Limit Verification', () => {
    it('confirmation SMS should stay under 160 characters', () => {
      const message = formatConfirmationSms({
        restaurantName: 'The Very Long Restaurant Name That Takes Up Space',
        date: new Date('2025-12-08T19:00:00'),
        partySize: 12,
        confirmationCode: 'ABCDEF',
      });

      expect(message.length).toBeLessThanOrEqual(160);
      expect(isWithinSmsLimit(message)).toBe(true);
    });

    it('cancellation SMS should stay under 160 characters', () => {
      const message = formatCancellationSms({
        restaurantName: 'The Very Long Restaurant Name That Takes Up Space',
        date: new Date('2025-12-08T19:00:00'),
      });

      expect(message.length).toBeLessThanOrEqual(160);
      expect(isWithinSmsLimit(message)).toBe(true);
    });

    it('should format date and time correctly in messages', () => {
      const message = formatConfirmationSms({
        restaurantName: 'Test Restaurant',
        date: new Date('2025-12-08T19:00:00Z'),
        partySize: 4,
        confirmationCode: 'ABC123',
      });

      expect(message).toContain('Dec 8');
      expect(message).toContain('7:00 PM');
    });
  });

  describe('E.164 Phone Number Validation', () => {
    it('should accept valid international phone numbers', () => {
      const validNumbers = [
        '+14155551234', // US
        '+442071234567', // UK
        '+33612345678', // France
        '+81312345678', // Japan
        '+4915123456789', // Germany
      ];

      validNumbers.forEach((number) => {
        const result = validatePhone(number);
        expect(result.isValid).toBe(true);
        expect(result.normalizedPhone).toBe(number);
      });
    });

    it('should reject invalid phone number formats', () => {
      const invalidNumbers = [
        '4155551234', // Missing +
        '+0155551234', // Country code starts with 0
        '(415) 555-1234', // US formatted
        '+1-415-555-1234', // With dashes
        '+1 415 555 1234', // With spaces
        'phone123', // Not a number
        '', // Empty
      ];

      invalidNumbers.forEach((number) => {
        const result = validatePhone(number);
        expect(result.isValid).toBe(false);
        expect(result.error).toBeDefined();
      });
    });
  });

  describe('SMS Content Format', () => {
    it('confirmation should include required elements', () => {
      const message = formatConfirmationSms({
        restaurantName: 'Test Restaurant',
        date: new Date('2025-12-08T19:00:00'),
        partySize: 4,
        confirmationCode: 'ABC123',
      });

      expect(message).toContain('Confirmed:');
      expect(message).toContain('Test Restaurant');
      expect(message).toContain('Party of 4');
      expect(message).toContain('Code: ABC123');
    });

    it('cancellation should include required elements', () => {
      const message = formatCancellationSms({
        restaurantName: 'Test Restaurant',
        date: new Date('2025-12-08T19:00:00'),
      });

      expect(message).toContain('Cancelled:');
      expect(message).toContain('Test Restaurant');
      expect(message).toContain('has been cancelled');
    });
  });
});
