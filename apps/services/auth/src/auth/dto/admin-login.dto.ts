import { IsOptional, IsString, Length } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Admin Login DTO (AC1, AC4)
 * Extends basic login with optional 2FA code
 */
export class AdminLoginDto {
  @IsString()
  @Length(1, 100)
  email: string;

  @IsString()
  @Length(1, 255)
  password: string;

  @IsOptional()
  @IsString()
  @Length(6, 6)
  @ApiPropertyOptional({
    description: 'Two-factor authentication code (required if 2FA is enabled)',
    example: '123456',
    minLength: 6,
    maxLength: 6,
  })
  twoFactorCode?: string;
}

/**
 * Admin Login Response DTO (AC1, AC4)
 * Response includes 2FA requirement flag when applicable
 */
export class AdminLoginResponseDto {
  @ApiPropertyOptional({
    description: 'Indicates if 2FA verification is required',
    example: true,
  })
  requires2FA?: boolean;

  @ApiPropertyOptional({
    description: 'User information (returned when 2FA is required)',
  })
  user?: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
    role: string;
  };

  @ApiPropertyOptional({
    description: 'Access token (returned after successful authentication)',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken?: string;

  @ApiPropertyOptional({
    description: 'Token expiry time in seconds',
    example: 900,
  })
  expiresIn?: number;
}
