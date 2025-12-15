import { ApiProperty } from '@nestjs/swagger';

/**
 * Response DTO for password reset request (AC1, AC2)
 * Always returns the same message regardless of email existence
 * to prevent email enumeration attacks
 */
export class ForgotPasswordResponseDto {
  @ApiProperty({
    description: 'Success message (always returned regardless of email existence)',
    example: 'If the email exists, a reset link has been sent',
  })
  message!: string;
}
