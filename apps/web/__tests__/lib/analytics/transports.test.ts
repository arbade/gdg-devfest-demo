/**
 * Tests for Analytics Transports (Story 4.14 - Task 5)
 */

import {
  consoleTransport,
  silentTransport,
  getDefaultTransport,
} from '@/lib/analytics/transports';
import type { BookingStartedEvent } from '@/lib/analytics/booking-analytics';

describe('Analytics Transports', () => {
  let consoleSpy: jest.SpyInstance;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    consoleSpy = jest.spyOn(console, 'log').mockImplementation();
  });

  afterEach(() => {
    consoleSpy.mockRestore();
    process.env.NODE_ENV = originalNodeEnv;
  });

  const mockEvent: BookingStartedEvent = {
    event_type: 'booking_started',
    timestamp: '2025-12-07T18:30:00.000Z',
    session_id: '550e8400-e29b-41d4-a716-446655440000',
    restaurant_id: 'rest_123',
    restaurant_name: 'The Olive Terrace',
    party_size: 2,
  };

  describe('consoleTransport', () => {
    it('logs events in development mode', () => {
      process.env.NODE_ENV = 'development';

      consoleTransport(mockEvent);

      expect(consoleSpy).toHaveBeenCalled();
    });

    it('logs with [ANALYTICS] prefix', () => {
      process.env.NODE_ENV = 'development';

      consoleTransport(mockEvent);

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[ANALYTICS]'),
        expect.any(String),
        expect.any(String),
        expect.any(String)
      );
    });

    it('logs session ID', () => {
      process.env.NODE_ENV = 'development';

      consoleTransport(mockEvent);

      expect(consoleSpy).toHaveBeenCalledWith('  Session:', mockEvent.session_id);
    });

    it('logs event data as JSON', () => {
      process.env.NODE_ENV = 'development';

      consoleTransport(mockEvent);

      expect(consoleSpy).toHaveBeenCalledWith(
        '  Data:',
        expect.stringContaining('"event_type": "booking_started"')
      );
    });

    it('does not log in production mode', () => {
      process.env.NODE_ENV = 'production';

      consoleTransport(mockEvent);

      expect(consoleSpy).not.toHaveBeenCalled();
    });

    it('does not log in test mode', () => {
      process.env.NODE_ENV = 'test';

      consoleTransport(mockEvent);

      expect(consoleSpy).not.toHaveBeenCalled();
    });
  });

  describe('silentTransport', () => {
    it('does nothing regardless of environment', () => {
      process.env.NODE_ENV = 'development';
      silentTransport(mockEvent);
      expect(consoleSpy).not.toHaveBeenCalled();

      process.env.NODE_ENV = 'production';
      silentTransport(mockEvent);
      expect(consoleSpy).not.toHaveBeenCalled();
    });
  });

  describe('getDefaultTransport', () => {
    it('returns consoleTransport in development', () => {
      process.env.NODE_ENV = 'development';
      const transport = getDefaultTransport();
      expect(transport).toBe(consoleTransport);
    });

    it('returns silentTransport in production', () => {
      process.env.NODE_ENV = 'production';
      const transport = getDefaultTransport();
      expect(transport).toBe(silentTransport);
    });

    it('returns silentTransport in test', () => {
      process.env.NODE_ENV = 'test';
      const transport = getDefaultTransport();
      expect(transport).toBe(silentTransport);
    });
  });
});
