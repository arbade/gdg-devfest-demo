/**
 * Phone number validation utilities for E.164 format
 * AC5: Phone Number Validation
 */

/**
 * E.164 format regex
 * Format: +[country code][national number]
 * - Starts with + (plus sign)
 * - Country code (1-3 digits, cannot start with 0)
 * - National number (rest of digits)
 * - Max 15 digits total (including country code)
 * - No spaces, dashes, or other characters
 *
 * Examples: +14155551234, +442071234567, +33612345678
 */
const E164_REGEX = /^\+[1-9]\d{1,14}$/;

/**
 * Phone validation result interface
 */
export interface PhoneValidationResult {
  isValid: boolean;
  normalizedPhone?: string;
  error?: string;
}

/**
 * Validate phone number is in E.164 format
 * AC5: Validates E.164 format before sending
 */
export function isValidE164(phone: string): boolean {
  if (!phone || typeof phone !== 'string') {
    return false;
  }
  return E164_REGEX.test(phone);
}

/**
 * Validate phone number and return detailed result
 * AC5: Phone Number Validation
 */
export function validatePhone(phone: string): PhoneValidationResult {
  if (!phone || typeof phone !== 'string') {
    return {
      isValid: false,
      error: 'Phone number is required',
    };
  }

  const trimmed = phone.trim();

  if (!trimmed.startsWith('+')) {
    return {
      isValid: false,
      error: 'Phone number must start with + (E.164 format)',
    };
  }

  if (trimmed.length < 8) {
    return {
      isValid: false,
      error: 'Phone number is too short',
    };
  }

  if (trimmed.length > 16) {
    return {
      isValid: false,
      error: 'Phone number is too long (max 15 digits)',
    };
  }

  // Check for invalid characters
  if (!/^\+\d+$/.test(trimmed)) {
    return {
      isValid: false,
      error: 'Phone number contains invalid characters (only + and digits allowed)',
    };
  }

  if (!isValidE164(trimmed)) {
    return {
      isValid: false,
      error: 'Invalid E.164 phone number format',
    };
  }

  return {
    isValid: true,
    normalizedPhone: trimmed,
  };
}

/**
 * Attempt to normalize a phone number to E.164 format
 * This is an optional enhancement that handles common formats
 *
 * @param phone The phone number to normalize
 * @param defaultCountryCode Default country code (e.g., '1' for US)
 * @returns Normalized phone number or null if cannot normalize
 */
export function normalizeToE164(
  phone: string,
  defaultCountryCode: string = '1',
): string | null {
  if (!phone || typeof phone !== 'string') {
    return null;
  }

  // Remove all non-digit characters except leading +
  let normalized = phone.replace(/[^\d+]/g, '');

  // If starts with +, validate as-is
  if (normalized.startsWith('+')) {
    return isValidE164(normalized) ? normalized : null;
  }

  // Remove leading zeros (common in some countries)
  normalized = normalized.replace(/^0+/, '');

  // If we have 10 digits (US/Canada format), add country code
  if (normalized.length === 10) {
    normalized = `+${defaultCountryCode}${normalized}`;
  } else if (normalized.length === 11 && normalized.startsWith(defaultCountryCode)) {
    // Already has country code, just add +
    normalized = `+${normalized}`;
  } else {
    // Can't determine format, try adding + and default country code
    normalized = `+${defaultCountryCode}${normalized}`;
  }

  return isValidE164(normalized) ? normalized : null;
}

/**
 * Mask phone number for logging (PII protection)
 * e.g., "+14155551234" -> "+1415***1234"
 */
export function maskPhone(phone: string): string {
  if (!phone || phone.length < 8) return '***';
  return `${phone.slice(0, 5)}***${phone.slice(-4)}`;
}
