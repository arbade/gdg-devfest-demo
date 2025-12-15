import {
  isValidE164,
  validatePhone,
  normalizeToE164,
  maskPhone,
} from '../validators/phone.validator';

describe('Phone Validator', () => {
  describe('isValidE164', () => {
    it('should return true for valid E.164 phone numbers', () => {
      expect(isValidE164('+14155551234')).toBe(true);
      expect(isValidE164('+442071234567')).toBe(true);
      expect(isValidE164('+33612345678')).toBe(true);
      expect(isValidE164('+81312345678')).toBe(true);
      expect(isValidE164('+1234567890123456')).toBe(false); // Too long (16 digits)
      expect(isValidE164('+123456789012345')).toBe(true); // Max 15 digits
    });

    it('should return false for invalid phone numbers', () => {
      expect(isValidE164('')).toBe(false);
      expect(isValidE164('14155551234')).toBe(false); // Missing +
      expect(isValidE164('+0155551234')).toBe(false); // Country code starts with 0
      expect(isValidE164('+1-415-555-1234')).toBe(false); // Contains dashes
      expect(isValidE164('+1 415 555 1234')).toBe(false); // Contains spaces
      expect(isValidE164('+1(415)5551234')).toBe(false); // Contains parentheses
      // Note: E.164 technically allows short numbers like +12, but validatePhone() checks minimum length
      expect(isValidE164('+1')).toBe(false); // Only 1 digit after + (must be at least 2)
      expect(isValidE164('+')).toBe(false); // Only +
    });

    it('should return false for null and undefined', () => {
      expect(isValidE164(null as unknown as string)).toBe(false);
      expect(isValidE164(undefined as unknown as string)).toBe(false);
    });
  });

  describe('validatePhone', () => {
    it('should return valid result for valid E.164 numbers', () => {
      const result = validatePhone('+14155551234');
      expect(result.isValid).toBe(true);
      expect(result.normalizedPhone).toBe('+14155551234');
      expect(result.error).toBeUndefined();
    });

    it('should trim whitespace from phone number', () => {
      const result = validatePhone('  +14155551234  ');
      expect(result.isValid).toBe(true);
      expect(result.normalizedPhone).toBe('+14155551234');
    });

    it('should return error for missing + prefix', () => {
      const result = validatePhone('14155551234');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('must start with +');
    });

    it('should return error for phone that is too short', () => {
      const result = validatePhone('+12345');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('too short');
    });

    it('should return error for phone that is too long', () => {
      const result = validatePhone('+12345678901234567');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('too long');
    });

    it('should return error for phone with invalid characters', () => {
      const result = validatePhone('+1-415-555-1234');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('invalid characters');
    });

    it('should return error for empty phone', () => {
      const result = validatePhone('');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('required');
    });

    it('should return error for null/undefined phone', () => {
      const result1 = validatePhone(null as unknown as string);
      expect(result1.isValid).toBe(false);

      const result2 = validatePhone(undefined as unknown as string);
      expect(result2.isValid).toBe(false);
    });
  });

  describe('normalizeToE164', () => {
    it('should pass through valid E.164 numbers unchanged', () => {
      expect(normalizeToE164('+14155551234')).toBe('+14155551234');
      expect(normalizeToE164('+442071234567')).toBe('+442071234567');
    });

    it('should normalize US 10-digit numbers with default country code', () => {
      expect(normalizeToE164('4155551234')).toBe('+14155551234');
      expect(normalizeToE164('(415)555-1234')).toBe('+14155551234');
      expect(normalizeToE164('415-555-1234')).toBe('+14155551234');
      expect(normalizeToE164('415.555.1234')).toBe('+14155551234');
    });

    it('should normalize US 11-digit numbers starting with 1', () => {
      expect(normalizeToE164('14155551234')).toBe('+14155551234');
      expect(normalizeToE164('1-415-555-1234')).toBe('+14155551234');
    });

    it('should normalize with custom country code', () => {
      expect(normalizeToE164('2071234567', '44')).toBe('+442071234567');
    });

    it('should strip leading zeros', () => {
      expect(normalizeToE164('04155551234')).toBe('+14155551234');
    });

    it('should return null for invalid numbers that cannot be normalized', () => {
      expect(normalizeToE164('')).toBe(null);
      expect(normalizeToE164(null as unknown as string)).toBe(null);
      expect(normalizeToE164('abc')).toBe(null);
    });
  });

  describe('maskPhone', () => {
    it('should mask phone number for logging', () => {
      expect(maskPhone('+14155551234')).toBe('+1415***1234');
      expect(maskPhone('+442071234567')).toBe('+4420***4567');
    });

    it('should return *** for short phone numbers', () => {
      expect(maskPhone('+12345')).toBe('***');
      expect(maskPhone('')).toBe('***');
    });

    it('should handle null/undefined', () => {
      expect(maskPhone(null as unknown as string)).toBe('***');
      expect(maskPhone(undefined as unknown as string)).toBe('***');
    });
  });
});
