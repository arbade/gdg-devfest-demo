import { ConflictException, BadRequestException } from '@nestjs/common';

/**
 * Exception thrown when a user attempts to register with an email that already exists
 * HTTP Status: 409 Conflict (AC6)
 */
export class EmailAlreadyExistsException extends ConflictException {
  constructor(email?: string) {
    super({
      statusCode: 409,
      error: 'Conflict',
      message: 'A user with this email address already exists',
      ...(email && { email }),
    });
  }
}

/**
 * Exception for invalid registration input
 * HTTP Status: 400 Bad Request (AC6)
 */
export class InvalidRegistrationInputException extends BadRequestException {
  constructor(errors: string[]) {
    super({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Invalid registration input',
      details: errors,
    });
  }
}

/**
 * Exception for password validation failures
 * HTTP Status: 400 Bad Request (AC6)
 */
export class WeakPasswordException extends BadRequestException {
  constructor() {
    super({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Password does not meet security requirements',
      details: [
        'Password must be at least 8 characters long',
        'Password must contain at least one uppercase letter',
        'Password must contain at least one lowercase letter',
        'Password must contain at least one number',
        'Password must contain at least one special character (!@#$%^&*(),.?":{}|<>)',
      ],
    });
  }
}
