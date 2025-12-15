import { ApiProperty } from '@nestjs/swagger';

/**
 * Response DTO for token refresh endpoint (AC1)
 * Returns new access token and expiry - refresh token is in httpOnly cookie
 */
export class RefreshResponseDto {
  @ApiProperty({
    description: 'New JWT access token (15 min expiry)',
    example:
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLWlkIiwiZW1haWwiOiJ1c2VyQGV4YW1wbGUuY29tIiwiaWF0IjoxNjk5OTk5OTk5LCJleHAiOjE3MDAwMDA4OTl9.signature',
  })
  accessToken!: string;

  @ApiProperty({
    description: 'Token expiry time in seconds',
    example: 900,
  })
  expiresIn!: number;
}
