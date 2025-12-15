import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsUUID,
  Min,
  Max,
  IsOptional,
  IsString,
} from 'class-validator';

/**
 * Query parameters for availability check endpoint
 */
export class AvailabilityQueryDto {
  @ApiProperty({
    description: 'Date to check availability (YYYY-MM-DD format)',
    example: '2024-01-20',
  })
  @IsDateString()
  date: string;

  @ApiProperty({
    description: 'Number of guests in the party',
    example: 4,
    minimum: 1,
    maximum: 20,
  })
  @IsInt()
  @Min(1)
  @Max(20)
  partySize: number;

  @ApiProperty({
    description: 'Duration of reservation in minutes (optional, defaults to restaurant setting)',
    example: 90,
    required: false,
    minimum: 30,
    maximum: 240,
  })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(240)
  duration?: number;

  @ApiProperty({
    description: 'Session ID to identify user for held slot exclusion (Story 4.4)',
    example: 'session-abc-123',
    required: false,
  })
  @IsOptional()
  @IsString()
  sessionId?: string;
}

/**
 * Route parameter for restaurant ID
 */
export class RestaurantIdParamDto {
  @ApiProperty({
    description: 'Restaurant UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  restaurantId: string;
}
