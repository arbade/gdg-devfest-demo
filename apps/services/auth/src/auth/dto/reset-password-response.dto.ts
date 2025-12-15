import { ApiProperty } from '@nestjs/swagger';

/**
 * Response DTO for password reset completion (AC1)
 * Returned after successful password reset
 */
export class ResetPasswordResponseDto {
  @ApiProperty({
    description: 'Success message after password reset',
    example: 'Password reset successful. Please log in with your new password.',
  })
  message!: string;
}
