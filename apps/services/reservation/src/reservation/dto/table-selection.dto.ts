import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID, IsInt, Min, Max, IsDateString } from 'class-validator';

export class TableSelectionQueryDto {
  @ApiPropertyOptional({
    description: 'Filter tables that can accommodate this party size',
    example: 4,
    minimum: 1,
    maximum: 20,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  partySize?: number;

  @ApiPropertyOptional({
    description: 'Check availability starting from this date/time (ISO string)',
    example: '2024-01-01T18:00:00Z',
  })
  @IsOptional()
  @IsDateString()
  checkFrom?: string;

  @ApiPropertyOptional({
    description: 'Check availability for this duration in minutes',
    example: 120,
    minimum: 30,
    maximum: 480,
  })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(480)
  durationMinutes?: number = 120; // Default 2 hours

  @ApiPropertyOptional({
    description: 'Specific table IDs to check (for targeted availability)',
    example: ['table-1', 'table-2'],
  })
  @IsOptional()
  @IsUUID('all', { each: true })
  tableIds?: string[];
}

export class TableAvailabilityDto {
  @ApiProperty({
    description: 'Table unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    description: 'Table name/number',
    example: 'Table 1',
  })
  name: string;

  @ApiProperty({
    description: 'Table capacity (maximum guests)',
    example: 6,
  })
  capacity: number;

  @ApiProperty({
    description: 'Minimum capacity for this table',
    example: 1,
  })
  minCapacity: number;

  @ApiPropertyOptional({
    description: 'Table location/area',
    example: 'Indoor',
  })
  location?: string;

  @ApiPropertyOptional({
    description: 'Table status',
    example: 'available',
    enum: ['available', 'occupied', 'reserved', 'out_of_service'],
  })
  status: string;

  @ApiPropertyOptional({
    description: 'Whether table is available for the requested time',
    example: true,
  })
  isAvailable: boolean;

  @ApiPropertyOptional({
    description: 'Reason if table is not available',
    example: 'Table has a conflicting reservation',
  })
  unavailableReason?: string;
}
