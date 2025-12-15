/**
 * Tests for calendar export utilities (Story 4.8 - Task 8.3)
 */

import {
  createCalendarEvent,
  generateGoogleCalendarUrl,
  generateICSFile,
  formatShareText,
  downloadICSFile,
  addToCalendar,
  type ReservationCalendarData,
  type CalendarEvent,
  type CalendarProvider,
} from '@/lib/calendar-export';

describe('calendar-export', () => {
  const mockReservationData: ReservationCalendarData = {
    restaurantName: 'The Olive Terrace',
    address: '123 Main St, San Francisco, CA 94105',
    phone: '+14155551234',
    confirmationCode: 'ABC123',
    slotStart: '2024-01-20T19:00:00Z',
    slotEnd: '2024-01-20T20:30:00Z',
    partySize: 4,
    guestName: 'John Doe',
  };

  // Note: 19:00 UTC = 7 PM UTC, which is evening/dinner time
  const mockEvent: CalendarEvent = {
    title: 'Dinner at The Olive Terrace',
    description: 'Confirmation Code: ABC123\nParty Size: 4 guests\nReserved by: John Doe\nPhone: +14155551234',
    location: '123 Main St, San Francisco, CA 94105',
    startTime: new Date('2024-01-20T19:00:00Z'),
    endTime: new Date('2024-01-20T20:30:00Z'),
  };

  describe('createCalendarEvent', () => {
    it('creates calendar event from reservation data', () => {
      const event = createCalendarEvent(mockReservationData);

      // 19:00 UTC = dinner time, so expect "Dinner at"
      expect(event.title).toBe('Dinner at The Olive Terrace');
      expect(event.location).toBe('123 Main St, San Francisco, CA 94105');
      expect(event.description).toContain('Confirmation Code: ABC123');
      expect(event.description).toContain('Party Size: 4 guests');
      expect(event.description).toContain('Reserved by: John Doe');
      expect(event.description).toContain('Phone: +14155551234');
      expect(event.startTime.toISOString()).toBe('2024-01-20T19:00:00.000Z');
      expect(event.endTime.toISOString()).toBe('2024-01-20T20:30:00.000Z');
    });

    it('includes special requests when provided', () => {
      const dataWithRequests = {
        ...mockReservationData,
        specialRequests: 'Window table please',
      };

      const event = createCalendarEvent(dataWithRequests);

      expect(event.description).toContain('Special Requests: Window table please');
    });

    it('handles single guest correctly', () => {
      const singleGuestData = {
        ...mockReservationData,
        partySize: 1,
      };

      const event = createCalendarEvent(singleGuestData);

      expect(event.description).toContain('Party Size: 1 guest');
    });

    it('uses "Breakfast" for morning reservations (before 11 AM)', () => {
      const morningData = {
        ...mockReservationData,
        slotStart: '2024-01-20T09:00:00Z', // 9 AM UTC
        slotEnd: '2024-01-20T10:30:00Z',
      };

      const event = createCalendarEvent(morningData);

      expect(event.title).toBe('Breakfast at The Olive Terrace');
    });

    it('uses "Lunch" for midday reservations (11 AM - 3 PM)', () => {
      const lunchData = {
        ...mockReservationData,
        slotStart: '2024-01-20T12:00:00Z', // 12 PM UTC
        slotEnd: '2024-01-20T13:30:00Z',
      };

      const event = createCalendarEvent(lunchData);

      expect(event.title).toBe('Lunch at The Olive Terrace');
    });

    it('uses "Dinner" for evening reservations (after 3 PM)', () => {
      const dinnerData = {
        ...mockReservationData,
        slotStart: '2024-01-20T19:00:00Z', // 7 PM UTC
        slotEnd: '2024-01-20T20:30:00Z',
      };

      const event = createCalendarEvent(dinnerData);

      expect(event.title).toBe('Dinner at The Olive Terrace');
    });
  });

  describe('generateGoogleCalendarUrl', () => {
    it('generates valid Google Calendar URL with all parameters', () => {
      const url = generateGoogleCalendarUrl(mockEvent);

      expect(url).toContain('https://calendar.google.com/calendar/render?');
      expect(url).toContain('action=TEMPLATE');
      expect(url).toContain('text=Dinner+at+The+Olive+Terrace');
      expect(url).toContain('location=123+Main+St');
    });

    it('includes correctly formatted dates', () => {
      const url = generateGoogleCalendarUrl(mockEvent);

      // Google Calendar format: YYYYMMDDTHHmmssZ
      expect(url).toContain('dates=');
      // Should contain start/end date separated by /
      expect(url).toMatch(/dates=\d{8}T\d{6}Z%2F\d{8}T\d{6}Z/);
    });

    it('encodes special characters in URL', () => {
      const eventWithSpecialChars: CalendarEvent = {
        ...mockEvent,
        title: 'Dinner & Wine at The "Olive Terrace"',
      };

      const url = generateGoogleCalendarUrl(eventWithSpecialChars);

      // Raw special characters in the title should be URL encoded
      // The & in "Dinner & Wine" should be encoded as %26
      expect(url).toContain('%26'); // Encoded &
      // The title portion should not contain raw unescaped special chars
      expect(url).toContain('text=Dinner+%26+Wine');
    });
  });

  describe('generateICSFile', () => {
    it('generates valid ICS file content', () => {
      const ics = generateICSFile(mockEvent);

      expect(ics).toContain('BEGIN:VCALENDAR');
      expect(ics).toContain('END:VCALENDAR');
      expect(ics).toContain('VERSION:2.0');
      expect(ics).toContain('PRODID:-//Restaurant Reservation//EN');
    });

    it('includes VEVENT with required fields', () => {
      const ics = generateICSFile(mockEvent);

      expect(ics).toContain('BEGIN:VEVENT');
      expect(ics).toContain('END:VEVENT');
      expect(ics).toContain('DTSTART:');
      expect(ics).toContain('DTEND:');
      expect(ics).toContain('SUMMARY:Dinner at The Olive Terrace');
      expect(ics).toContain('LOCATION:123 Main St');
      expect(ics).toContain('STATUS:CONFIRMED');
    });

    it('includes UID and DTSTAMP', () => {
      const ics = generateICSFile(mockEvent);

      expect(ics).toMatch(/UID:.+@restaurant-reservation/);
      expect(ics).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);
    });

    it('uses floating time format for DTSTART/DTEND (no Z suffix)', () => {
      const ics = generateICSFile(mockEvent);

      // Floating time format: YYYYMMDDTHHMMSS (no Z at the end)
      // This ensures the event displays at the restaurant's local time
      expect(ics).toMatch(/DTSTART:\d{8}T\d{6}(?!Z)/);
      expect(ics).toMatch(/DTEND:\d{8}T\d{6}(?!Z)/);
    });

    it('escapes special characters in ICS format', () => {
      const eventWithSpecialChars: CalendarEvent = {
        ...mockEvent,
        description: 'Guest: John Doe; Party Size: 4, Notes: None',
      };

      const ics = generateICSFile(eventWithSpecialChars);

      // ICS requires escaping semicolons and commas
      expect(ics).toContain('\\;');
      expect(ics).toContain('\\,');
    });

    it('uses CRLF line endings per RFC 5545', () => {
      const ics = generateICSFile(mockEvent);

      // ICS files should use CRLF (\r\n) line endings
      expect(ics).toContain('\r\n');
    });
  });

  describe('formatShareText', () => {
    it('formats reservation data for sharing', () => {
      const shareText = formatShareText(mockReservationData);

      expect(shareText).toContain('The Olive Terrace');
      expect(shareText).toContain('Date:');
      expect(shareText).toContain('Time:');
      expect(shareText).toContain('Party Size: 4');
      expect(shareText).toContain('Confirmation: ABC123');
      expect(shareText).toContain('Address: 123 Main St');
    });

    it('formats date in human-readable format', () => {
      const shareText = formatShareText(mockReservationData);

      // Should contain formatted date like "Saturday, January 20, 2024"
      expect(shareText).toMatch(/Saturday|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday/);
      expect(shareText).toMatch(/January|February|March|April|May|June|July|August|September|October|November|December/);
    });

    it('formats time in 12-hour format', () => {
      const shareText = formatShareText(mockReservationData);

      // Should contain time like "7:00 PM" or similar
      expect(shareText).toMatch(/\d{1,2}:\d{2} (AM|PM)/);
    });
  });

  describe('timezone edge cases (Task 1.5)', () => {
    it('handles DST transition date correctly', () => {
      // March 10, 2024 is DST start in US (clocks spring forward)
      const dstData: ReservationCalendarData = {
        ...mockReservationData,
        slotStart: '2024-03-10T19:00:00Z', // During DST transition
        slotEnd: '2024-03-10T20:30:00Z',
      };

      const event = createCalendarEvent(dstData);
      const ics = generateICSFile(event);

      // Should use floating time (no Z suffix) to avoid DST issues
      expect(ics).toMatch(/DTSTART:\d{8}T\d{6}(?!Z)/);
      expect(ics).toMatch(/DTEND:\d{8}T\d{6}(?!Z)/);
      // Event should still contain correct title
      expect(event.title).toBe('Dinner at The Olive Terrace');
    });

    it('handles end of year timezone boundary', () => {
      // December 31 to January 1 transition
      const yearEndData: ReservationCalendarData = {
        ...mockReservationData,
        slotStart: '2024-12-31T23:00:00Z',
        slotEnd: '2025-01-01T00:30:00Z',
      };

      const event = createCalendarEvent(yearEndData);
      const ics = generateICSFile(event);

      expect(ics).toContain('BEGIN:VEVENT');
      expect(ics).toMatch(/DTSTART:20241231T230000/);
      expect(ics).toMatch(/DTEND:20250101T003000/);
    });

    it('handles midnight reservation correctly', () => {
      const midnightData: ReservationCalendarData = {
        ...mockReservationData,
        slotStart: '2024-01-20T00:00:00Z', // Midnight UTC
        slotEnd: '2024-01-20T01:30:00Z',
      };

      const event = createCalendarEvent(midnightData);

      // Midnight is considered breakfast (before 11 AM)
      expect(event.title).toBe('Breakfast at The Olive Terrace');
    });

    it('handles very long reservation spanning multiple hours', () => {
      const longReservationData: ReservationCalendarData = {
        ...mockReservationData,
        slotStart: '2024-01-20T12:00:00Z',
        slotEnd: '2024-01-20T16:00:00Z', // 4 hours
      };

      const event = createCalendarEvent(longReservationData);
      const ics = generateICSFile(event);

      expect(ics).toContain('DTSTART:20240120T120000');
      expect(ics).toContain('DTEND:20240120T160000');
    });
  });

  describe('downloadICSFile', () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;

    beforeEach(() => {
      // Mock URL methods
      URL.createObjectURL = jest.fn().mockReturnValue('blob:test');
      URL.revokeObjectURL = jest.fn();
    });

    afterEach(() => {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    });

    it('returns success result on successful download', () => {
      const result = downloadICSFile('test content', 'test.ics');

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('creates blob with correct MIME type', () => {
      downloadICSFile('test content', 'test.ics');

      expect(URL.createObjectURL).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'text/calendar;charset=utf-8',
        })
      );
    });
  });

  describe('addToCalendar', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('returns success for google calendar when popup opens', () => {
      const mockOpen = jest.spyOn(window, 'open').mockReturnValue({} as Window);

      const result = addToCalendar(mockEvent, 'google');

      expect(result.success).toBe(true);
      expect(mockOpen).toHaveBeenCalledWith(
        expect.stringContaining('calendar.google.com'),
        '_blank',
        'noopener,noreferrer'
      );

      mockOpen.mockRestore();
    });

    it('returns error when popup is blocked', () => {
      const mockOpen = jest.spyOn(window, 'open').mockReturnValue(null);

      const result = addToCalendar(mockEvent, 'google');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Pop-up blocked');

      mockOpen.mockRestore();
    });

    it('returns error for unknown calendar provider', () => {
      const result = addToCalendar(mockEvent, 'invalid' as CalendarProvider);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Unknown calendar provider');
    });

    it('handles exceptions gracefully', () => {
      const mockOpen = jest.spyOn(window, 'open').mockImplementation(() => {
        throw new Error('Test error');
      });

      const result = addToCalendar(mockEvent, 'google');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Test error');

      mockOpen.mockRestore();
    });

    it('returns CalendarOperationResult for apple calendar', () => {
      // Mock URL methods for ICS download
      URL.createObjectURL = jest.fn().mockReturnValue('blob:test');
      URL.revokeObjectURL = jest.fn();

      const result = addToCalendar(mockEvent, 'apple');

      expect(result).toHaveProperty('success');
      // The result will be success if downloadICSFile works
      expect(result.success).toBe(true);
    });

    it('returns CalendarOperationResult for outlook calendar', () => {
      // Mock URL methods for ICS download
      URL.createObjectURL = jest.fn().mockReturnValue('blob:test');
      URL.revokeObjectURL = jest.fn();

      const result = addToCalendar(mockEvent, 'outlook');

      expect(result).toHaveProperty('success');
      expect(result.success).toBe(true);
    });
  });

  describe('error handling (AC7)', () => {
    it('downloadICSFile returns error on failure', () => {
      // Make createObjectURL throw
      URL.createObjectURL = jest.fn().mockImplementation(() => {
        throw new Error('Blob creation failed');
      });

      const result = downloadICSFile('test content', 'test.ics');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Blob creation failed');
    });

    it('downloadICSFile returns generic error for non-Error throws', () => {
      URL.createObjectURL = jest.fn().mockImplementation(() => {
        throw 'string error';
      });

      const result = downloadICSFile('test content', 'test.ics');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to download calendar file');
    });
  });
});
