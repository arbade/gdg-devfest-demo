import { ApiProperty } from '@nestjs/swagger';

/**
 * User object returned in login response (AC5)
 * No sensitive data (password hash) exposed
 */
export class LoginUserDto {
  @ApiProperty({
    description: 'User unique identifier',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  id!: string;

  @ApiProperty({
    description: 'User email address',
    example: 'user@example.com',
  })
  email!: string;

  @ApiProperty({
    description: 'User display name',
    example: 'John Doe',
  })
  name!: string;

  @ApiProperty({
    description: 'Whether the user has verified their email',
    example: true,
  })
  emailVerified!: boolean;
}

/**
 * Response DTO for successful login (AC5)
 * - User object with id, email, name, emailVerified
 * - Access token in response body
 * - Refresh token in httpOnly cookie (not in this DTO)
 */
export class LoginResponseDto {
  @ApiProperty({
    description: 'Authenticated user information (no sensitive data)',
    type: LoginUserDto,
  })
  user!: LoginUserDto;

  @ApiProperty({
    description: 'JWT access token for API authentication (15 min expiry)',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken!: string;

  @ApiProperty({
    description: 'Token expiry time in seconds',
    example: 900,
  })
  expiresIn!: number;
}
