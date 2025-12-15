import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { CreateWaitlistEntryDto } from './create-waitlist-entry.dto';
import { IsEnum, IsOptional } from 'class-validator';

export enum WaitlistStatus {
  WAITING = 'waiting',
  NOTIFIED = 'notified',
  SEATED = 'seated',
  LEFT = 'left',
}

export class UpdateWaitlistEntryDto extends PartialType(CreateWaitlistEntryDto) {
  @ApiPropertyOptional({
    description: 'Waitlist entry status',
    enum: WaitlistStatus,
    example: WaitlistStatus.WAITING,
  })
  @IsOptional()
  @IsEnum(WaitlistStatus)
  status?: WaitlistStatus;

  @ApiPropertyOptional({
    description: 'Updated estimated wait time in minutes',
    example: 25,
    minimum: 0,
  })
  estimatedWaitMinutes?: number;

  @ApiPropertyOptional({
    description: 'Updated position in queue',
    example: 3,
    minimum: 1,
  })
  position?: number;
}
