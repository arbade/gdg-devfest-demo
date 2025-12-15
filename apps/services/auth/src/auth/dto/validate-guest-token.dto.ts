import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Response DTO for guest token validation
 */
export class ValidateGuestTokenResponseDto {
  @ApiProperty({
    description: 'Whether the token is valid',
    example: true,
  })
  valid!: boolean;

  @ApiPropertyOptional({
    description: 'Decoded token payload (only present if valid)',
    example: {
      email: 'guest@example.com',
      name: 'John Guest',
      reservationId: '123e4567-e89b-12d3-a456-426614174000',
      expiresAt: '2025-01-15T10:30:00.000Z',
    },
  })
  payload?: {
    email: string;
    name: string;
    reservationId: string;
    expiresAt: string;
  };
}

/**
 * Error response DTO for invalid/expired guest tokens
 */
export class GuestTokenErrorResponseDto {
  @ApiProperty({
    description: 'Error details',
    example: {
      code: 'GUEST_TOKEN_EXPIRED',
      message: 'This link has expired. Please contact the restaurant directly.',
    },
  })
  error!: {
    code: 'GUEST_TOKEN_EXPIRED' | 'GUEST_TOKEN_INVALID' | 'GUEST_TOKEN_MALFORMED';
    message: string;
  };
}

/**
 * Guest token error codes
 */
export enum GuestTokenErrorCode {
  /** Token has expired (30 days past reservation) */
  EXPIRED = 'GUEST_TOKEN_EXPIRED',
  /** Token signature is invalid */
  INVALID = 'GUEST_TOKEN_INVALID',
  /** Token format is malformed */
  MALFORMED = 'GUEST_TOKEN_MALFORMED',
}

/**
 * Guest token error messages
 */
export const GuestTokenErrorMessages: Record<GuestTokenErrorCode, string> = {
  [GuestTokenErrorCode.EXPIRED]: 'This link has expired. Please contact the restaurant directly.',
  [GuestTokenErrorCode.INVALID]:
    'This link is invalid. Please check the link or contact the restaurant.',
  [GuestTokenErrorCode.MALFORMED]:
    'This link appears to be corrupted. Please contact the restaurant directly.',
};
