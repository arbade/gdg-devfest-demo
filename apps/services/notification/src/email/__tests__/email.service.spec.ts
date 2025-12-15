import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EmailService, SendEmailRequest } from '../email.service';
import * as sgMail from '@sendgrid/mail';

// Mock SendGrid
jest.mock('@sendgrid/mail', () => ({
  setApiKey: jest.fn(),
  send: jest.fn(),
}));

describe('EmailService', () => {
  let service: EmailService;
  let configService: jest.Mocked<ConfigService>;

  const mockEmailRequest: SendEmailRequest = {
    to: 'test@example.com',
    subject: 'Test Subject',
    html: '<p>Test content</p>',
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, string> = {
          'email.sendgridApiKey': 'SG.test-api-key',
          'email.fromAddress': 'from@example.com',
          'email.fromName': 'Test Sender',
          'email.replyTo': 'reply@example.com',
        };
        return config[key];
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<EmailService>(EmailService);
    configService = module.get(ConfigService);
  });

  describe('onModuleInit', () => {
    it('should configure SendGrid with API key', () => {
      service.onModuleInit();

      expect(sgMail.setApiKey).toHaveBeenCalledWith('SG.test-api-key');
      expect(service.isReady()).toBe(true);
    });

    it('should handle missing API key gracefully', () => {
      (configService.get as jest.Mock).mockImplementation((key: string) => {
        if (key === 'email.sendgridApiKey') return undefined;
        return 'default@example.com';
      });

      service.onModuleInit();

      expect(service.isReady()).toBe(false);
    });
  });

  describe('send', () => {
    beforeEach(() => {
      service.onModuleInit();
    });

    it('should send email successfully and return message ID', async () => {
      const mockResponse = {
        statusCode: 202,
        headers: { 'x-message-id': 'msg-123' },
      };
      (sgMail.send as jest.Mock).mockResolvedValue([mockResponse]);

      const result = await service.send(mockEmailRequest);

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('msg-123');
      expect(result.statusCode).toBe(202);
      expect(sgMail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'test@example.com',
          subject: 'Test Subject',
          html: '<p>Test content</p>',
          from: {
            email: 'from@example.com',
            name: 'Test Sender',
          },
        }),
      );
    });

    it('should include tracking settings', async () => {
      const mockResponse = {
        statusCode: 202,
        headers: { 'x-message-id': 'msg-123' },
      };
      (sgMail.send as jest.Mock).mockResolvedValue([mockResponse]);

      await service.send(mockEmailRequest);

      expect(sgMail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          trackingSettings: {
            openTracking: { enable: true },
            clickTracking: { enable: true, enableText: false },
          },
        }),
      );
    });

    it('should handle rate limiting (429) gracefully', async () => {
      const rateLimitError = {
        code: 429,
        response: {
          statusCode: 429,
          body: {
            errors: [{ message: 'Too many requests' }],
          },
        },
      };
      (sgMail.send as jest.Mock).mockRejectedValue(rateLimitError);

      const result = await service.send(mockEmailRequest);

      expect(result.success).toBe(false);
      expect(result.statusCode).toBe(429);
      expect(result.isRateLimited).toBe(true);
      expect(result.isRetryable).toBe(true);
      expect(result.errorCode).toBe('RATE_LIMITED');
    });

    it('should handle server errors (5xx) as retryable', async () => {
      const serverError = {
        response: {
          statusCode: 500,
          body: {
            errors: [{ message: 'Internal server error' }],
          },
        },
      };
      (sgMail.send as jest.Mock).mockRejectedValue(serverError);

      const result = await service.send(mockEmailRequest);

      expect(result.success).toBe(false);
      expect(result.statusCode).toBe(500);
      expect(result.isRetryable).toBe(true);
      expect(result.errorCode).toBe('SERVER_ERROR');
    });

    it('should handle client errors (4xx) as non-retryable', async () => {
      const clientError = {
        response: {
          statusCode: 400,
          body: {
            errors: [{ message: 'Bad request' }],
          },
        },
      };
      (sgMail.send as jest.Mock).mockRejectedValue(clientError);

      const result = await service.send(mockEmailRequest);

      expect(result.success).toBe(false);
      expect(result.statusCode).toBe(400);
      expect(result.isRetryable).toBe(false);
      expect(result.errorCode).toBe('CLIENT_ERROR');
    });

    it('should log email when SendGrid is not configured', async () => {
      // Reset service with no API key
      (configService.get as jest.Mock).mockImplementation((key: string) => {
        if (key === 'email.sendgridApiKey') return undefined;
        return 'default@example.com';
      });
      service.onModuleInit();

      const result = await service.send(mockEmailRequest);

      expect(result.success).toBe(true);
      expect(result.messageId).toMatch(/^dev-\d+$/);
      expect(sgMail.send).not.toHaveBeenCalled();
    });

    it('should use custom replyTo when provided', async () => {
      const mockResponse = {
        statusCode: 202,
        headers: { 'x-message-id': 'msg-123' },
      };
      (sgMail.send as jest.Mock).mockResolvedValue([mockResponse]);

      const requestWithReplyTo = {
        ...mockEmailRequest,
        replyTo: 'custom-reply@example.com',
      };

      await service.send(requestWithReplyTo);

      expect(sgMail.send).toHaveBeenCalledWith(
        expect.objectContaining({
          replyTo: 'custom-reply@example.com',
        }),
      );
    });
  });

  describe('isReady', () => {
    it('should return false before initialization', () => {
      expect(service.isReady()).toBe(false);
    });

    it('should return true after initialization with API key', () => {
      service.onModuleInit();
      expect(service.isReady()).toBe(true);
    });
  });
});
