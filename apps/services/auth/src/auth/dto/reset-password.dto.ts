import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length, Matches, MinLength } from 'class-validator';

/**
 * DTO for password reset completion (AC1, AC2)
 * Token from email link + new password with full validation
 */
export class ResetPasswordDto {
  @ApiProperty({
    description: 'Password reset token from email link (64-char hex)',
    example: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2',
  })
  @IsString()
  @IsNotEmpty({ message: 'Reset token is required' })
  @Length(64, 64, { message: 'Reset token must be exactly 64 characters' })
  @Matches(/^[a-f0-9]+$/i, { message: 'Reset token must be a valid hex string' })
  token!: string;

  @ApiProperty({
    description: 'New password (min 8 chars, 1 upper, 1 lower, 1 number, 1 special)',
    example: 'NewPassword123!',
    minLength: 8,
  })
  @IsString()
  @IsNotEmpty({ message: 'New password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()\-_=+\[\]{}\\|;:'",.<>/?`~])/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
  })
  newPassword!: string;
}
