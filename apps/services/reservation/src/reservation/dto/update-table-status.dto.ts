import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export enum TableStatus {
  AVAILABLE = 'available',
  OCCUPIED = 'occupied',
  RESERVED = 'reserved',
  OUT_OF_SERVICE = 'out_of_service',
}

export class UpdateTableStatusDto {
  @ApiProperty({
    description: 'New status for the table',
    enum: TableStatus,
    example: TableStatus.AVAILABLE,
  })
  @IsEnum(TableStatus)
  status: TableStatus;

  @ApiPropertyOptional({
    description: 'Reason for the status change (optional)',
    example: 'Table cleaned and ready for service',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Reason cannot exceed 255 characters' })
  reason?: string;
}
