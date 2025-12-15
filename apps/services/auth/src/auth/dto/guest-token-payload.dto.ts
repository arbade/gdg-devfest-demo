import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, Matches } from 'class-validator';

// UUID v4 regex pattern
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * DTO for generating a guest token (internal use)
 * Used when creating a reservation for a guest user
 */
export class GenerateGuestTokenDto {
  @ApiProperty({
    description: 'Guest email address',
    example: 'guest@example.com',
  })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Guest email is required' })
  guestEmail!: string;

  @ApiProperty({
    description: 'Guest name',
    example: 'John Guest',
  })
  @IsString()
  @IsNotEmpty({ message: 'Guest name is required' })
  guestName!: string;

  @ApiProperty({
    description: 'Reservation ID (UUID)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @Matches(UUID_REGEX, { message: 'Reservation ID must be a valid UUID' })
  @IsNotEmpty({ message: 'Reservation ID is required' })
  reservationId!: string;
}

/**
 * Guest token payload structure
 * Represents the decoded JWT payload for guest tokens
 */
export interface GuestTokenPayload {
  /** Subject type - always 'guest' for guest tokens */
  sub: 'guest';
  /** Guest email address */
  email: string;
  /** Guest name */
  name: string;
  /** Reservation UUID */
  reservationId: string;
  /** Issued at timestamp (seconds since epoch) */
  iat: number;
  /** Expiration timestamp (seconds since epoch) */
  exp: number;
}

/**
 * Response DTO for guest token generation
 */
export class GenerateGuestTokenResponseDto {
  @ApiProperty({
    description: 'Signed JWT guest token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  token!: string;

  @ApiProperty({
    description: 'Token expiration timestamp (ISO 8601)',
    example: '2025-01-15T10:30:00.000Z',
  })
  expiresAt!: string;
}
