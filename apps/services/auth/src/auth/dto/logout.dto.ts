import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

/**
 * Request DTO for logout endpoint (AC1, AC2)
 * Supports optional all-devices logout
 */
export class LogoutDto {
  @ApiPropertyOptional({
    description: 'If true, logout from all devices. Default: false (current session only)',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allDevices?: boolean;
}
