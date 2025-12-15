import { HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';

/**
 * Exception thrown when user attempts to login without verifying their email
 * HTTP Status: 401 Unauthorized (AC2)
 */
export class EmailNotVerifiedException extends UnauthorizedException {
  constructor() {
    super({
      statusCode: 401,
      error: 'Unauthorized',
      message: 'Please verify your email before logging in',
    });
  }
}

/**
 * Exception thrown when too many login attempts have been made
 * HTTP Status: 429 Too Many Requests (AC4)
 */
export class TooManyLoginAttemptsException extends HttpException {
  constructor(retryAfterSeconds?: number) {
    const message = retryAfterSeconds
      ? `Too many login attempts. Please try again in ${Math.ceil(retryAfterSeconds / 60)} minutes.`
      : 'Too many login attempts. Please try again later.';

    super(
      {
        statusCode: 429,
        error: 'Too Many Requests',
        message,
        retryAfter: retryAfterSeconds,
      },
      HttpStatus.TOO_MANY_REQUESTS
    );
  }
}
