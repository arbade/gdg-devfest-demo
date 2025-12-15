import { BadRequestException } from '@nestjs/common';

/**
 * Exception thrown when a password reset token is invalid, expired, or not found (AC3)
 * HTTP Status: 400 Bad Request
 *
 * Note: We use a single exception for both invalid and expired tokens because:
 * 1. Redis TTL handles expiration (token simply doesn't exist when expired)
 * 2. AC3 requires the same user-facing message for security (no enumeration)
 * 3. Both cases should prompt user to request a new reset link
 */
export class InvalidPasswordResetTokenException extends BadRequestException {
  constructor() {
    super({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Invalid or expired password reset token. Please request a new reset link.',
    });
  }
}
