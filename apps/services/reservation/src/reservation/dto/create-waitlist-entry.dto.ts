import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsInt, IsOptional, IsEmail, IsPhoneNumber, Min, Max, MaxLength } from 'class-validator';

export class CreateWaitlistEntryDto {
  @ApiProperty({
    description: 'Guest name',
    example: 'John Smith',
  })
  @IsString()
  @MaxLength(100, { message: 'Guest name cannot exceed 100 characters' })
  guestName: string;

  @ApiProperty({
    description: 'Party size',
    example: 4,
    minimum: 1,
    maximum: 20,
  })
  @IsInt()
  @Min(1, { message: 'Party size must be at least 1' })
  @Max(20, { message: 'Party size cannot exceed 20' })
  partySize: number;

  @ApiPropertyOptional({
    description: 'Phone number for SMS notifications',
    example: '+1234567890',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20, { message: 'Phone number cannot exceed 20 characters' })
  phoneNumber?: string;

  @ApiPropertyOptional({
    description: 'Email address',
    example: 'john.smith@email.com',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Invalid email format' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Additional notes about the guest',
    example: 'Birthday celebration, prefers window seat',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Notes cannot exceed 500 characters' })
  notes?: string;
}
