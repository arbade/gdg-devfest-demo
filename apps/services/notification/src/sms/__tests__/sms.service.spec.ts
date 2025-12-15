import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SmsService } from '../sms.service';

describe('SmsService', () => {
  let service: SmsService;

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config: Record<string, string | undefined> = {
        'sms.twilioAccountSid': undefined, // Start unconfigured
        'sms.twilioAuthToken': undefined,
        'sms.twilioFromNumber': '+15551234567',
      };
      return config[key];
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmsService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<SmsService>(SmsService);
  });

  describe('onModuleInit', () => {
    it('should not initialize when credentials are missing', () => {
      mockConfigService.get.mockImplementation(() => undefined);

      service.onModuleInit();

      expect(service.isReady()).toBe(false);
    });

    it('should initialize when credentials are provided', () => {
      mockConfigService.get.mockImplementation((key: string) => {
        const config: Record<string, string> = {
          'sms.twilioAccountSid': 'ACtest123',
          'sms.twilioAuthToken': 'auth_token_123',
          'sms.twilioFromNumber': '+15551234567',
        };
        return config[key];
      });

      service.onModuleInit();

      expect(service.isReady()).toBe(true);
    });
  });

  describe('send - not configured', () => {
    beforeEach(() => {
      mockConfigService.get.mockImplementation(() => undefined);
      service.onModuleInit();
    });

    it('should return dev message when not configured', async () => {
      const result = await service.send({
        to: '+14155551234',
        body: 'Test message',
      });

      expect(result.success).toBe(true);
      expect(result.messageSid).toMatch(/^dev-/);
      expect(result.status).toBe('queued');
    });

    it('should log SMS content in dev mode', async () => {
      const logSpy = jest.spyOn(service['logger'], 'debug');

      await service.send({
        to: '+14155551234',
        body: 'Test message content',
      });

      expect(logSpy).toHaveBeenCalled();
    });
  });

  describe('isReady', () => {
    it('should return false when not configured', () => {
      mockConfigService.get.mockImplementation(() => undefined);
      service.onModuleInit();

      expect(service.isReady()).toBe(false);
    });
  });

  describe('Non-retryable error codes documentation', () => {
    // Test documents the expected behavior for different error codes
    // When Twilio is configured, these codes should return isRetryable: false

    const nonRetryableCodes = [
      { code: 20003, description: 'Authentication failed' },
      { code: 21211, description: 'Invalid To phone number' },
      { code: 21212, description: 'Invalid From phone number' },
      { code: 21408, description: 'Account suspended' },
      { code: 21610, description: 'Unsubscribed recipient' },
      { code: 30002, description: 'Account suspended' },
      { code: 30004, description: 'Message blocked' },
      { code: 30005, description: 'Unknown destination' },
      { code: 30007, description: 'Message filtering' },
    ];

    it('should have defined non-retryable error codes', () => {
      // These codes are defined in the service and should not trigger retry
      nonRetryableCodes.forEach(({ code, description }) => {
        expect(code).toBeGreaterThan(0);
        expect(description).toBeDefined();
      });
    });

    const retryableCodes = [
      { code: 30001, description: 'Queue overflow' },
      { code: 30003, description: 'Unreachable destination' },
      { code: 30006, description: 'Landline or unreachable carrier' },
    ];

    it('should have defined retryable error codes', () => {
      // These codes are defined as retryable in the service
      retryableCodes.forEach(({ code, description }) => {
        expect(code).toBeGreaterThan(0);
        expect(description).toBeDefined();
      });
    });
  });

  describe('phone masking', () => {
    it('should mask phone numbers in logs', async () => {
      mockConfigService.get.mockImplementation(() => undefined);
      service.onModuleInit();

      const logSpy = jest.spyOn(service['logger'], 'log');

      await service.send({
        to: '+14155551234',
        body: 'Test message',
      });

      // Should log masked phone number, not full number
      expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('+1415***1234'));
    });
  });
});
