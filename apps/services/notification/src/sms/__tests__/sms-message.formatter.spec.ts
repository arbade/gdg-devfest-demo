import {
  formatDateShort,
  formatTime,
  countCharacters,
  isWithinSmsLimit,
  formatConfirmationSms,
  formatCancellationSms,
  formatReminderSms,
  formatModificationSms,
  formatSmsMessage,
  MAX_SMS_LENGTH,
} from '../formatters/sms-message.formatter';

describe('SMS Message Formatter', () => {
  describe('formatDateShort', () => {
    it('should format date as short month and day (UTC)', () => {
      expect(formatDateShort(new Date('2025-12-08T19:00:00Z'))).toBe('Dec 8');
      expect(formatDateShort(new Date('2025-01-15T12:00:00Z'))).toBe('Jan 15');
      expect(formatDateShort(new Date('2025-06-01T10:00:00Z'))).toBe('Jun 1');
    });

    it('should handle string dates', () => {
      expect(formatDateShort('2025-12-08T19:00:00Z')).toBe('Dec 8');
    });
  });

  describe('formatTime', () => {
    it('should format time in 12-hour format with AM/PM (UTC)', () => {
      // Using explicit UTC timestamps (Z suffix)
      expect(formatTime(new Date('2025-12-08T19:00:00Z'))).toBe('7:00 PM');
      expect(formatTime(new Date('2025-12-08T09:30:00Z'))).toBe('9:30 AM');
      expect(formatTime(new Date('2025-12-08T12:00:00Z'))).toBe('12:00 PM');
      expect(formatTime(new Date('2025-12-08T00:00:00Z'))).toBe('12:00 AM');
    });

    it('should handle string dates', () => {
      expect(formatTime('2025-12-08T19:00:00Z')).toBe('7:00 PM');
    });

    it('should pad minutes with zero', () => {
      expect(formatTime(new Date('2025-12-08T14:05:00Z'))).toBe('2:05 PM');
    });
  });

  describe('countCharacters', () => {
    it('should count characters correctly', () => {
      expect(countCharacters('Hello')).toBe(5);
      expect(countCharacters('')).toBe(0);
      expect(countCharacters('A'.repeat(160))).toBe(160);
    });
  });

  describe('isWithinSmsLimit', () => {
    it('should return true for messages under 160 characters', () => {
      expect(isWithinSmsLimit('Short message')).toBe(true);
      expect(isWithinSmsLimit('A'.repeat(159))).toBe(true);
      expect(isWithinSmsLimit('A'.repeat(160))).toBe(true);
    });

    it('should return false for messages over 160 characters', () => {
      expect(isWithinSmsLimit('A'.repeat(161))).toBe(false);
      expect(isWithinSmsLimit('A'.repeat(200))).toBe(false);
    });
  });

  describe('formatConfirmationSms', () => {
    it('should format confirmation SMS correctly', () => {
      const sms = formatConfirmationSms({
        restaurantName: 'The Italian Place',
        date: new Date('2025-12-08T19:00:00Z'),
        partySize: 4,
        confirmationCode: 'ABC123',
      });

      expect(sms).toContain('Confirmed:');
      expect(sms).toContain('The Italian Place');
      expect(sms).toContain('Dec 8');
      expect(sms).toContain('7:00 PM');
      expect(sms).toContain('Party of 4');
      expect(sms).toContain('Code: ABC123');
      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });

    it('should stay under 160 characters', () => {
      const sms = formatConfirmationSms({
        restaurantName: 'A Very Long Restaurant Name That Takes Up Space',
        date: new Date('2025-12-08T19:00:00Z'),
        partySize: 10,
        confirmationCode: 'XYZ789',
      });

      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });

    it('should truncate very long restaurant names', () => {
      const sms = formatConfirmationSms({
        restaurantName: 'The Absolutely Incredibly Super Long Restaurant Name That Goes On Forever',
        date: new Date('2025-12-08T19:00:00Z'),
        partySize: 4,
        confirmationCode: 'ABC123',
      });

      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
      expect(sms).toContain('Confirmed:');
      expect(sms).toContain('Code: ABC123');
    });

    it('should handle string dates', () => {
      const sms = formatConfirmationSms({
        restaurantName: 'Test Restaurant',
        date: '2025-12-08T19:00:00Z',
        partySize: 2,
        confirmationCode: 'TEST01',
      });

      expect(sms).toContain('Dec 8');
    });
  });

  describe('formatCancellationSms', () => {
    it('should format cancellation SMS correctly (AC2 example format)', () => {
      const sms = formatCancellationSms({
        restaurantName: 'The Italian Place',
        date: new Date('2025-12-08T19:00:00Z'),
      });

      // AC2 example: "Cancelled: The Italian Place on Dec 8 at 7:00 PM has been cancelled."
      expect(sms).toBe('Cancelled: The Italian Place on Dec 8 at 7:00 PM has been cancelled.');
      expect(sms).toContain('Cancelled:');
      expect(sms).toContain('The Italian Place');
      expect(sms).toContain('on Dec 8');
      expect(sms).toContain('at 7:00 PM');
      expect(sms).toContain('has been cancelled');
      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });

    it('should stay under 160 characters', () => {
      const sms = formatCancellationSms({
        restaurantName: 'A Very Long Restaurant Name That Takes Up Space',
        date: new Date('2025-12-08T19:00:00Z'),
      });

      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });

    it('should NOT include cancelReason in SMS (AC4 - keep under 160 chars)', () => {
      const sms = formatCancellationSms({
        restaurantName: 'The Italian Place',
        date: new Date('2025-12-08T19:00:00Z'),
        cancelReason: 'Customer changed their mind about the booking',
      });

      // AC4: SMS does NOT include the reason to stay under 160 chars
      expect(sms).not.toContain('Customer changed');
      expect(sms).not.toContain('changed their mind');
      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });

    it('should truncate very long restaurant names', () => {
      const longName = 'The Absolutely Incredibly Super Long Restaurant Name That Goes On Forever';
      const sms = formatCancellationSms({
        restaurantName: longName,
        date: new Date('2025-12-08T19:00:00Z'),
      });

      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
      expect(sms).toContain('Cancelled:');
      expect(sms).toContain('has been cancelled');
    });
  });

  describe('formatReminderSms', () => {
    it('should format reminder SMS correctly (AC4)', () => {
      const sms = formatReminderSms({
        restaurantName: 'The Italian Place',
        date: new Date('2025-12-09T19:00:00Z'),
        confirmationCode: 'ABC123',
      });

      expect(sms).toContain('Reminder:');
      expect(sms).toContain('The Italian Place');
      expect(sms).toContain('tomorrow at');
      expect(sms).toContain('7:00 PM');
      expect(sms).toContain('Code: ABC123');
      expect(sms).toContain('See you soon!');
      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });

    it('should stay under 160 characters', () => {
      const sms = formatReminderSms({
        restaurantName: 'A Very Long Restaurant Name That Takes Up Space',
        date: new Date('2025-12-09T19:00:00Z'),
        confirmationCode: 'XYZ789',
      });

      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });

    it('should truncate very long restaurant names', () => {
      const sms = formatReminderSms({
        restaurantName: 'The Absolutely Incredibly Super Long Restaurant Name That Goes On Forever',
        date: new Date('2025-12-09T19:00:00Z'),
        confirmationCode: 'ABC123',
      });

      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
      expect(sms).toContain('Reminder:');
      expect(sms).toContain('Code: ABC123');
    });

    it('should handle string dates', () => {
      const sms = formatReminderSms({
        restaurantName: 'Test Restaurant',
        date: '2025-12-09T19:00:00Z',
        confirmationCode: 'TEST01',
      });

      expect(sms).toContain('7:00 PM');
    });
  });

  describe('formatSmsMessage', () => {
    it('should format confirmation messages', () => {
      const sms = formatSmsMessage('confirmation', {
        restaurantName: 'Test Restaurant',
        date: new Date('2025-12-08T19:00:00Z'),
        partySize: 4,
        confirmationCode: 'ABC123',
      });

      expect(sms).toContain('Confirmed:');
    });

    it('should format cancellation messages', () => {
      const sms = formatSmsMessage('cancellation', {
        restaurantName: 'Test Restaurant',
        date: new Date('2025-12-08T19:00:00Z'),
      });

      expect(sms).toContain('Cancelled:');
    });

    it('should format reminder messages', () => {
      const sms = formatSmsMessage('reminder', {
        restaurantName: 'Test Restaurant',
        date: new Date('2025-12-09T19:00:00Z'),
        confirmationCode: 'ABC123',
      });

      expect(sms).toContain('Reminder:');
    });

    // Story 6.1: Modification SMS
    it('should format modification messages', () => {
      const sms = formatSmsMessage('modification', {
        restaurantName: 'Test Restaurant',
        date: new Date('2025-12-09T19:00:00Z'),
        confirmationCode: 'ABC123',
      });

      expect(sms).toContain('Updated:');
    });

    it('should throw error for unknown message type', () => {
      expect(() =>
        formatSmsMessage('unknown' as any, {
          restaurantName: 'Test',
          date: new Date(),
        }),
      ).toThrow('Unknown SMS message type');
    });
  });

  // Story 6.1: Modification SMS tests
  describe('formatModificationSms', () => {
    it('should format modification SMS correctly', () => {
      const sms = formatModificationSms({
        restaurantName: 'The Italian Place',
        date: new Date('2025-12-09T19:00:00Z'),
        confirmationCode: 'ABC123',
      });

      expect(sms).toContain('Updated:');
      expect(sms).toContain('The Italian Place');
      expect(sms).toContain('now Dec 9');
      expect(sms).toContain('at 7:00 PM');
      expect(sms).toContain('Code: ABC123');
      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });

    it('should stay under 160 characters', () => {
      const sms = formatModificationSms({
        restaurantName: 'A Very Long Restaurant Name That Takes Up Space',
        date: new Date('2025-12-09T19:00:00Z'),
        confirmationCode: 'XYZ789',
      });

      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
    });

    it('should truncate very long restaurant names', () => {
      const sms = formatModificationSms({
        restaurantName: 'The Absolutely Incredibly Super Long Restaurant Name That Goes On Forever',
        date: new Date('2025-12-09T19:00:00Z'),
        confirmationCode: 'ABC123',
      });

      expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
      expect(sms).toContain('Updated:');
      expect(sms).toContain('Code: ABC123');
    });

    it('should handle string dates', () => {
      const sms = formatModificationSms({
        restaurantName: 'Test Restaurant',
        date: '2025-12-09T19:00:00Z',
        confirmationCode: 'TEST01',
      });

      expect(sms).toContain('7:00 PM');
    });
  });

  describe('Character budget validation', () => {
    it('should have MAX_SMS_LENGTH set to 160', () => {
      expect(MAX_SMS_LENGTH).toBe(160);
    });

    it('confirmation SMS should always fit in 160 characters', () => {
      // Test with various restaurant name lengths
      const restaurantNames = [
        'A',
        'The Grill',
        'Ristorante Italiano',
        'The Very Fancy High-End Restaurant',
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(5), // 130 chars
      ];

      for (const name of restaurantNames) {
        const sms = formatConfirmationSms({
          restaurantName: name,
          date: new Date('2025-12-08T19:00:00Z'),
          partySize: 12,
          confirmationCode: 'ABCDEF',
        });

        expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
      }
    });

    it('cancellation SMS should always fit in 160 characters', () => {
      const restaurantNames = [
        'A',
        'The Grill',
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(5),
      ];

      for (const name of restaurantNames) {
        const sms = formatCancellationSms({
          restaurantName: name,
          date: new Date('2025-12-08T19:00:00Z'),
        });

        expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
      }
    });

    it('reminder SMS should always fit in 160 characters', () => {
      const restaurantNames = [
        'A',
        'The Grill',
        'Ristorante Italiano',
        'The Very Fancy High-End Restaurant',
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(5), // 130 chars
      ];

      for (const name of restaurantNames) {
        const sms = formatReminderSms({
          restaurantName: name,
          date: new Date('2025-12-09T19:00:00Z'),
          confirmationCode: 'ABCDEF',
        });

        expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
      }
    });

    // Story 6.1: Modification SMS character budget
    it('modification SMS should always fit in 160 characters', () => {
      const restaurantNames = [
        'A',
        'The Grill',
        'Ristorante Italiano',
        'The Very Fancy High-End Restaurant',
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(5), // 130 chars
      ];

      for (const name of restaurantNames) {
        const sms = formatModificationSms({
          restaurantName: name,
          date: new Date('2025-12-09T19:00:00Z'),
          confirmationCode: 'ABCDEF',
        });

        expect(sms.length).toBeLessThanOrEqual(MAX_SMS_LENGTH);
      }
    });
  });
});
