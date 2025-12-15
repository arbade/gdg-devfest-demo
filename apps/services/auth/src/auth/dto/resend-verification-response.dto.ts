import { ApiProperty } from '@nestjs/swagger';

/**
 * Response DTO for resend verification email
 * Always returns success to prevent email enumeration (AC4)
 */
export class ResendVerificationResponseDto {
  @ApiProperty({
    description: 'Success message (always returned regardless of email existence)',
    example: 'If the email exists and is not verified, a new verification email has been sent',
  })
  message!: string;
}
