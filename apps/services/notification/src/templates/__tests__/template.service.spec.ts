import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { TemplateService } from '../template.service';

describe('TemplateService', () => {
  let service: TemplateService;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, string> = {
          'app.baseUrl': 'https://example.com',
          'app.unsubscribeUrl': 'https://example.com/unsubscribe',
          'app.companyAddress': '123 Test St, City, State 12345',
        };
        return config[key];
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TemplateService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<TemplateService>(TemplateService);
    service.onModuleInit();
  });

  describe('formatDate', () => {
    it('should format date to long date format', () => {
      const date = '2025-12-15T18:00:00Z';
      const result = service.formatDate(date, 'MMMM d, yyyy');

      // Should include month, day, and year
      expect(result).toMatch(/December\s+15,?\s+2025/);
    });

    it('should format date to time format', () => {
      const date = '2025-12-15T18:00:00Z';
      const result = service.formatDate(date, 'h:mm a');

      // Should be in 12-hour format with AM/PM
      expect(result).toMatch(/\d{1,2}:\d{2}\s*(AM|PM)/i);
    });

    it('should handle invalid date strings gracefully', () => {
      const result = service.formatDate('invalid-date', 'MMMM d, yyyy');
      expect(result).toBe('invalid-date');
    });
  });

  describe('renderInline', () => {
    it('should render simple template', () => {
      const template = '<p>Hello, {{name}}!</p>';
      const result = service.renderInline(template, { name: 'John' });

      expect(result).toBe('<p>Hello, John!</p>');
    });

    it('should escape HTML in variables by default', () => {
      const template = '<p>{{content}}</p>';
      const result = service.renderInline(template, { content: '<script>alert("xss")</script>' });

      expect(result).not.toContain('<script>');
      expect(result).toContain('&lt;script&gt;');
    });

    it('should use formatDate helper', () => {
      const template = '{{formatDate date "MMMM d, yyyy"}}';
      const result = service.renderInline(template, { date: '2025-12-15T18:00:00Z' });

      expect(result).toMatch(/December\s+15,?\s+2025/);
    });

    it('should use pluralize helper for singular', () => {
      const template = '{{partySize}} {{pluralize partySize "guest" "guests"}}';
      const result = service.renderInline(template, { partySize: 1 });

      expect(result).toBe('1 guest');
    });

    it('should use pluralize helper for plural', () => {
      const template = '{{partySize}} {{pluralize partySize "guest" "guests"}}';
      const result = service.renderInline(template, { partySize: 4 });

      expect(result).toBe('4 guests');
    });

    it('should use currentYear helper', () => {
      const template = '{{currentYear}}';
      const result = service.renderInline(template, {});

      expect(result).toBe(new Date().getFullYear().toString());
    });

    it('should include default URLs in context', () => {
      const template = '<a href="{{unsubscribeUrl}}">Unsubscribe</a>';
      const result = service.renderInline(template, {});

      expect(result).toContain('https://example.com/unsubscribe');
    });

    it('should include companyAddress in context', () => {
      const template = '<p>{{companyAddress}}</p>';
      const result = service.renderInline(template, {});

      expect(result).toContain('123 Test St, City, State 12345');
    });

    it('should allow overriding default URLs', () => {
      const template = '<a href="{{unsubscribeUrl}}">Unsubscribe</a>';
      const result = service.renderInline(template, {
        unsubscribeUrl: 'https://custom.com/unsubscribe'
      });

      expect(result).toContain('https://custom.com/unsubscribe');
    });
  });

  describe('render', () => {
    it('should throw error for non-existent template', async () => {
      await expect(service.render('non-existent-template', {})).rejects.toThrow(
        'Template not found: non-existent-template',
      );
    });

    it('should add manageUrl and cancelUrl when reservationId provided', async () => {
      // We need to test with inline since templates may not exist yet
      const template = '<a href="{{manageUrl}}">Manage</a> <a href="{{cancelUrl}}">Cancel</a>';
      const result = service.renderInline(template, { reservationId: 'res-123' });

      expect(result).toContain('https://example.com/reservations/res-123');
      expect(result).toContain('https://example.com/reservations/res-123/cancel');
    });
  });

  describe('hasTemplate', () => {
    it('should return false for non-existent template', () => {
      expect(service.hasTemplate('definitely-not-a-real-template')).toBe(false);
    });
  });

  describe('reservation confirmation context', () => {
    it('should render full reservation confirmation context', () => {
      const template = `
        <h1>Reservation Confirmed!</h1>
        <p>Hi {{guestName}},</p>
        <p>Confirmation Code: {{confirmationCode}}</p>
        <p>Restaurant: {{restaurantName}}</p>
        <p>Date: {{formatDate slotStart "MMMM d, yyyy"}}</p>
        <p>Time: {{formatDate slotStart "h:mm a"}}</p>
        <p>Party: {{partySize}} {{pluralize partySize "guest" "guests"}}</p>
        <a href="{{manageUrl}}">Manage Reservation</a>
        <a href="{{cancelUrl}}">Cancel</a>
        <p>{{companyAddress}}</p>
        <a href="{{unsubscribeUrl}}">Unsubscribe</a>
      `.trim();

      const context = {
        guestName: 'John Doe',
        confirmationCode: 'ABC123',
        restaurantName: 'Test Restaurant',
        slotStart: '2025-12-15T18:00:00Z',
        partySize: 4,
        reservationId: 'res-456',
      };

      const result = service.renderInline(template, context);

      expect(result).toContain('John Doe');
      expect(result).toContain('ABC123');
      expect(result).toContain('Test Restaurant');
      expect(result).toContain('4 guests');
      expect(result).toContain('https://example.com/reservations/res-456');
      expect(result).toContain('https://example.com/reservations/res-456/cancel');
      expect(result).toContain('https://example.com/unsubscribe');
    });
  });
});
