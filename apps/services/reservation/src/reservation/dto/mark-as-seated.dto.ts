import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class MarkAsSeatedDto {
  @ApiPropertyOptional({
    description: 'Table ID to assign to the reservation (optional)',
    example: '550e8400-e29b-41d4-a716-446655440002',
  })
  @IsOptional()
  @IsUUID()
  tableId?: string;
}
