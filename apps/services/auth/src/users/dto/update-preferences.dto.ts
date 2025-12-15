import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Allowed cuisine options (must match frontend CUISINE_OPTIONS)
 */
export const ALLOWED_CUISINES = [
  'Italian',
  'Japanese',
  'Chinese',
  'Mexican',
  'Indian',
  'Thai',
  'French',
  'Mediterranean',
  'American',
  'Korean',
  'Vietnamese',
  'Greek',
  'Spanish',
  'Middle Eastern',
] as const;

/**
 * Notification preferences DTO
 */
export class NotificationPreferencesDto {
  @ApiPropertyOptional({
    description: 'Email notifications enabled',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  email?: boolean;

  @ApiPropertyOptional({
    description: 'SMS notifications enabled',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  sms?: boolean;

  @ApiPropertyOptional({
    description: 'Push notifications enabled',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  push?: boolean;
}

/**
 * Update user preferences DTO (Story 2-11)
 */
export class UpdatePreferencesDto {
  @ApiPropertyOptional({
    description: 'Preferred cuisine types',
    example: ['Italian', 'Japanese', 'Thai'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10, { message: 'You can select up to 10 cuisines' })
  @IsIn(ALLOWED_CUISINES, { each: true, message: 'Invalid cuisine type' })
  cuisine?: string[];

  @ApiPropertyOptional({
    description: 'Preferred price range (1-4)',
    example: 2,
    minimum: 1,
    maximum: 4,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(4)
  priceRange?: number;

  @ApiPropertyOptional({
    description: 'Notification preferences',
    type: NotificationPreferencesDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationPreferencesDto)
  notifications?: NotificationPreferencesDto;
}
