import { BadRequestException } from '@nestjs/common';

/**
 * Exception thrown when a verification token is invalid or not found
 * HTTP Status: 400 Bad Request (AC2)
 */
export class InvalidVerificationTokenException extends BadRequestException {
  constructor() {
    super({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Invalid or expired verification token',
    });
  }
}

/**
 * Exception thrown when a verification token has expired
 * HTTP Status: 400 Bad Request (AC3)
 */
export class ExpiredVerificationTokenException extends BadRequestException {
  constructor() {
    super({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Verification token has expired. Please request a new verification email.',
    });
  }
}

/**
 * Exception thrown when attempting to verify an already verified email
 * HTTP Status: 400 Bad Request (AC5)
 */
export class EmailAlreadyVerifiedException extends BadRequestException {
  constructor() {
    super({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Email is already verified',
    });
  }
}
