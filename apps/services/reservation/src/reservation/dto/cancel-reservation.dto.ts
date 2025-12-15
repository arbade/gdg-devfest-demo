import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, MaxLength } from 'class-validator';

/**
 * Request DTO for cancelling a reservation
 */
export class CancelReservationDto {
  @ApiPropertyOptional({
    description: 'Reason for cancellation',
    example: 'Change of plans',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Cancel reason cannot exceed 500 characters' })
  reason?: string;
}
