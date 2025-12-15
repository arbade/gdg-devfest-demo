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
  IsEmail,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Address DTO for draft restaurant
 */
export class DraftAddressDto {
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
export class DraftGeoLocationDto {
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
 * Create draft restaurant DTO - Step 1 (Basic Info)
 * This DTO is used for creating a new draft restaurant in the onboarding wizard
 */
export class CreateDraftRestaurantDto {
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
  @ArrayMinSize(1, { message: 'At least one cuisine type is required' })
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

  @ApiProperty({ description: 'Restaurant address', type: DraftAddressDto })
  @ValidateNested()
  @Type(() => DraftAddressDto)
  @IsObject()
  address: DraftAddressDto;

  @ApiProperty({ description: 'Geographic location', type: DraftGeoLocationDto })
  @ValidateNested()
  @Type(() => DraftGeoLocationDto)
  @IsObject()
  location: DraftGeoLocationDto;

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

  @ApiProperty({
    description: 'Restaurant contact phone (E.164 format)',
    example: '+14155551234',
  })
  @IsString()
  @Matches(/^\+?[1-9]\d{1,14}$/, {
    message: 'Phone must be in E.164 format (e.g., +14155551234)',
  })
  phone: string;

  @ApiProperty({
    description: 'Restaurant contact email',
    example: 'contact@thegoldenfork.com',
  })
  @IsEmail({}, { message: 'Invalid email format' })
  email: string;
}

/**
 * Update draft restaurant DTO - For updating a draft restaurant
 * All fields are optional since we're updating partial data
 */
export class UpdateDraftRestaurantDto {
  @ApiPropertyOptional({ description: 'Restaurant name', example: 'The Golden Fork', maxLength: 100 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100, { message: 'Restaurant name must not exceed 100 characters' })
  name?: string;

  @ApiPropertyOptional({
    description: 'Restaurant description',
    example: 'A fine dining experience with Mediterranean cuisine',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000, { message: 'Description must not exceed 2000 characters' })
  description?: string;

  @ApiPropertyOptional({
    description: 'Cuisine types',
    type: [String],
    example: ['Mediterranean', 'Italian'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'At least one cuisine type is required' })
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

  @ApiPropertyOptional({ description: 'Restaurant address', type: DraftAddressDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => DraftAddressDto)
  @IsObject()
  address?: DraftAddressDto;

  @ApiPropertyOptional({ description: 'Geographic location', type: DraftGeoLocationDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => DraftGeoLocationDto)
  @IsObject()
  location?: DraftGeoLocationDto;

  @ApiPropertyOptional({
    description: 'IANA timezone',
    example: 'America/Los_Angeles',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Za-z_]+\/[A-Za-z_]+(?:\/[A-Za-z_]+)?$/, {
    message: 'Timezone must be a valid IANA timezone format (e.g., America/Los_Angeles)',
  })
  timezone?: string;

  @ApiPropertyOptional({
    description: 'Restaurant contact phone (E.164 format)',
    example: '+14155551234',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[1-9]\d{1,14}$/, {
    message: 'Phone must be in E.164 format (e.g., +14155551234)',
  })
  phone?: string;

  @ApiPropertyOptional({
    description: 'Restaurant contact email',
    example: 'contact@thegoldenfork.com',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Invalid email format' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Current onboarding step (1-5)',
    example: 2,
    minimum: 1,
    maximum: 5,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  onboardingStep?: number;
}

/**
 * Draft restaurant response DTO
 */
export class DraftRestaurantResponseDto {
  @ApiProperty({ description: 'Restaurant UUID' })
  id: string;

  @ApiProperty({ description: 'Restaurant name' })
  name: string;

  @ApiProperty({ description: 'Restaurant slug' })
  slug: string;

  @ApiProperty({ description: 'Restaurant description' })
  description: string;

  @ApiProperty({ description: 'Cuisine types', type: [String] })
  cuisine: string[];

  @ApiProperty({ description: 'Price range (1-4)' })
  priceRange: number;

  @ApiProperty({ description: 'Address object' })
  address: DraftAddressDto;

  @ApiProperty({ description: 'Geographic location' })
  location: DraftGeoLocationDto;

  @ApiProperty({ description: 'Timezone' })
  timezone: string;

  @ApiProperty({ description: 'Phone number' })
  phone: string;

  @ApiProperty({ description: 'Email address' })
  email: string;

  @ApiProperty({ description: 'Restaurant status' })
  status: string;

  @ApiProperty({ description: 'Current onboarding step (1-5)' })
  onboardingStep: number;

  @ApiProperty({ description: 'Created timestamp' })
  createdAt: Date;

  @ApiProperty({ description: 'Updated timestamp' })
  updatedAt: Date;
}

/**
 * Draft restaurants list response DTO
 */
export class DraftRestaurantsListResponseDto {
  @ApiProperty({ description: 'List of draft restaurants', type: [DraftRestaurantResponseDto] })
  data: DraftRestaurantResponseDto[];

  @ApiProperty({ description: 'Total count of draft restaurants' })
  total: number;
}

