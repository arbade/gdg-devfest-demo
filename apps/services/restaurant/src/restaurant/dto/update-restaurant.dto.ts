import {
  IsString,
  IsArray,
  ArrayMinSize,
  IsInt,
  Min,
  Max,
  IsOptional,
  ValidateNested,
  IsObject,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

import {
  AddressDto,
  GeoLocationDto,
  DayOperatingHoursDto,
  RestaurantSettingsDto,
} from './create-restaurant.dto';

/**
 * Restaurant status enum
 */
export enum RestaurantStatusEnum {
  PENDING = 'pending',
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  SUSPENDED = 'suspended',
}

/**
 * Update restaurant DTO - all fields are optional
 */
export class UpdateRestaurantDto {
  @ApiPropertyOptional({ description: 'Restaurant name', example: 'The Golden Fork' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Restaurant description',
    example: 'A fine dining experience with Mediterranean cuisine',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Cuisine types',
    type: [String],
    example: ['Mediterranean', 'Italian'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  cuisine?: string[];

  @ApiPropertyOptional({
    description: 'Price range (1-4, $ to $$$$)',
    example: 3,
    minimum: 1,
    maximum: 4,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(4)
  priceRange?: number;

  @ApiPropertyOptional({ description: 'Restaurant address', type: AddressDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  @IsObject()
  address?: AddressDto;

  @ApiPropertyOptional({ description: 'Geographic location', type: GeoLocationDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => GeoLocationDto)
  @IsObject()
  location?: GeoLocationDto;

  @ApiPropertyOptional({
    description: 'IANA timezone',
    example: 'America/Los_Angeles',
  })
  @IsOptional()
  @IsString()
  timezone?: string;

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

  @ApiPropertyOptional({
    description: 'Restaurant status',
    enum: RestaurantStatusEnum,
    example: 'active',
  })
  @IsOptional()
  @IsEnum(RestaurantStatusEnum)
  status?: RestaurantStatusEnum;

  @ApiPropertyOptional({
    description: 'Photo URLs',
    type: [String],
    example: ['https://example.com/photo1.jpg'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photos?: string[];
}
