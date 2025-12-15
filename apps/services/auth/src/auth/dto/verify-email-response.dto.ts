import { ApiProperty } from '@nestjs/swagger';

/**
 * Response DTO for email verification
 * Contains verification status (AC1)
 */
export class VerifyEmailResponseDto {
  @ApiProperty({
    description: 'Success message',
    example: 'Email verified successfully',
  })
  message!: string;

  @ApiProperty({
    description: 'Verification status',
    example: true,
  })
  verified!: boolean;

  @ApiProperty({
    description: 'The verified user ID (UUID)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  userId!: string;
}
