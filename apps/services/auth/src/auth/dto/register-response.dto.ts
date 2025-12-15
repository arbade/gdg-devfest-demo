import { ApiProperty } from '@nestjs/swagger';

/**
 * Response DTO for user registration
 * Contains only non-sensitive information (AC1)
 */
export class RegisterResponseDto {
  @ApiProperty({
    description: 'Success message',
    example: 'Registration successful. Please verify your email.',
  })
  message!: string;

  @ApiProperty({
    description: 'The created user ID (UUID)',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  userId!: string;
}
