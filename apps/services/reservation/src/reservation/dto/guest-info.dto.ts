import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEmail, IsNotEmpty, Matches, MaxLength } from 'class-validator';

/**
 * Guest information embedded in reservation requests
 */
export class GuestInfoDto {
  @ApiProperty({
    description: 'Guest full name',
    example: 'John Doe',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({
    description: 'Guest email address',
    example: 'john.doe@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'Guest phone number in international format',
    example: '+1234567890',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+?[1-9]\d{1,14}$/, {
    message: 'Phone number must be in valid international format (E.164)',
  })
  phone: string;
}

/**
 * Guest info for update operations (phone only, email immutable)
 */
export class UpdateGuestInfoDto {
  @ApiProperty({
    description: 'Guest phone number in international format',
    example: '+1234567890',
    required: false,
  })
  @IsString()
  @Matches(/^\+?[1-9]\d{1,14}$/, {
    message: 'Phone number must be in valid international format (E.164)',
  })
  phone?: string;
}
