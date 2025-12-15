import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export enum ReservationStatusAction {
  CONFIRM = 'confirm',
  REJECT = 'reject',
}

export class UpdateReservationStatusDto {
  @ApiProperty({
    description: 'Action to perform on the reservation',
    enum: ReservationStatusAction,
    example: ReservationStatusAction.CONFIRM,
  })
  @IsEnum(ReservationStatusAction)
  action: ReservationStatusAction;

  @ApiProperty({
    description: 'Reason for rejection (required when rejecting)',
    example: 'Fully booked for this time slot',
    maxLength: 500,
  })
  @IsString()
  @MaxLength(500, { message: 'Rejection reason cannot exceed 500 characters' })
  reason: string;
}
