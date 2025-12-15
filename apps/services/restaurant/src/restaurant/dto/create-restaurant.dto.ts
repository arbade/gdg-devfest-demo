import {
  IsString,
  IsNotEmpty,
  IsArray,
  ArrayMinSize,
  IsInt,
  Min,
  Max,
  MaxLength,
  IsNumber,
  IsOptional,
  ValidateNested,
  IsObject,
  IsBoolean,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Address DTO for restaurant location
 */
export class AddressDto {
  @ApiProperty({ description: 'Street address', example: '123 Main St' })
  @IsString()
  @IsNotEmpty()
  street: string;

  @ApiProperty({ description: 'City', example: 'San Francisco' })
  @IsString()
  @IsNotEmpty()
  city: string;

  @ApiProperty({ description: 'State or province', example: 'CA' })
  @IsString()
  @IsNotEmpty()
  state: string;

  @ApiProperty({ description: 'Postal code', example: '94102' })
  @IsString()
  @IsNotEmpty()
  postalCode: string;

  @ApiProperty({ description: 'Country code (ISO 3166-1 alpha-2)', example: 'US' })
  @IsString()
  @IsNotEmpty()
  country: string;
}

/**
 * Geographic location DTO
 */
export class GeoLocationDto {
  @ApiProperty({ description: 'Latitude', example: 37.7749 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat: number;

  @ApiProperty({ description: 'Longitude', example: -122.4194 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng: number;
}

/**
 * Time range for operating hours
 */
export class TimeRangeDto {
  @ApiProperty({ description: 'Opening time (HH:mm)', example: '09:00' })
  @IsString()
  @Matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'open must be in HH:mm format',
  })
  open: string;

  @ApiProperty({ description: 'Closing time (HH:mm)', example: '22:00' })
  @IsString()
  @Matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'close must be in HH:mm format',
  })
  close: string;
}

/**
 * Day operating hours DTO
 */
export class DayOperatingHoursDto {
  @ApiProperty({ description: 'Day of week (0=Sunday, 6=Saturday)', example: 1 })
  @IsInt()
  @Min(0)
  @Max(6)
  day: number;

  @ApiProperty({ description: 'Whether restaurant is open', example: true })
  @IsBoolean()
  isOpen: boolean;

  @ApiProperty({
    description: 'Operating hours for the day',
    type: [TimeRangeDto],
    example: [{ open: '09:00', close: '22:00' }],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TimeRangeDto)
  hours: TimeRangeDto[];
}

/**
 * Restaurant settings DTO
 */
export class RestaurantSettingsDto {
  @ApiPropertyOptional({ description: 'Minimum party size', example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  minPartySize?: number;

  @ApiPropertyOptional({ description: 'Maximum party size', example: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  maxPartySize?: number;

  @ApiPropertyOptional({ description: 'Default reservation duration in minutes', example: 90 })
  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(480)
  defaultDuration?: number;

  @ApiPropertyOptional({ description: 'Time slot interval in minutes', example: 15 })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(60)
  slotInterval?: number;

  @ApiPropertyOptional({ description: 'Days in advance booking is allowed', example: 30 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  advanceBookingDays?: number;

  @ApiPropertyOptional({ description: 'Hours before reservation for cancellation', example: 24 })
  @IsOptional()
  @IsInt()
  @Min(0)
  cancellationDeadlineHours?: number;

  @ApiPropertyOptional({ description: 'Auto-confirm reservations', example: true })
  @IsOptional()
  @IsBoolean()
  autoConfirm?: boolean;

  @ApiPropertyOptional({ description: 'Require credit card to hold', example: false })
  @IsOptional()
  @IsBoolean()
  requireCreditCard?: boolean;
}

/**
 * Create restaurant DTO
 */
export class CreateRestaurantDto {
  @ApiProperty({ description: 'Restaurant name', example: 'The Golden Fork', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100, { message: 'Restaurant name must not exceed 100 characters' })
  name: string;

  @ApiProperty({
    description: 'Restaurant description',
    example: 'A fine dining experience with Mediterranean cuisine',
    maxLength: 2000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000, { message: 'Description must not exceed 2000 characters' })
  description: string;

  @ApiProperty({
    description: 'Cuisine types',
    type: [String],
    example: ['Mediterranean', 'Italian'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  cuisine: string[];

  @ApiProperty({
    description: 'Price range (1-4, $ to $$$$)',
    example: 3,
    minimum: 1,
    maximum: 4,
  })
  @IsInt()
  @Min(1)
  @Max(4)
  priceRange: number;

  @ApiProperty({ description: 'Restaurant address', type: AddressDto })
  @ValidateNested()
  @Type(() => AddressDto)
  @IsObject()
  address: AddressDto;

  @ApiProperty({ description: 'Geographic location', type: GeoLocationDto })
  @ValidateNested()
  @Type(() => GeoLocationDto)
  @IsObject()
  location: GeoLocationDto;

  @ApiProperty({
    description: 'IANA timezone',
    example: 'America/Los_Angeles',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Za-z_]+\/[A-Za-z_]+(?:\/[A-Za-z_]+)?$/, {
    message: 'Timezone must be a valid IANA timezone format (e.g., America/Los_Angeles)',
  })
  timezone: string;

  @ApiPropertyOptional({
    description: 'Restaurant settings',
    type: RestaurantSettingsDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => RestaurantSettingsDto)
  settings?: RestaurantSettingsDto;

  @ApiPropertyOptional({
    description: 'Operating hours',
    type: [DayOperatingHoursDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DayOperatingHoursDto)
  operatingHours?: DayOperatingHoursDto[];
}
