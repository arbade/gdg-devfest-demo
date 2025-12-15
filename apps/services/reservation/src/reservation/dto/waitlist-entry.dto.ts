import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum WaitlistStatus {
  WAITING = 'waiting',
  NOTIFIED = 'notified',
  SEATED = 'seated',
  LEFT = 'left',
}

export class WaitlistEntryDto {
  @ApiProperty({
    description: 'Waitlist entry unique identifier',
    example: '550e8400-e29b-41d4-a716-446655440001',
  })
  id: string;

  @ApiProperty({
    description: 'Restaurant identifier',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  restaurantId: string;

  @ApiProperty({
    description: 'Guest name',
    example: 'John Smith',
  })
  guestName: string;

  @ApiProperty({
    description: 'Party size',
    example: 4,
  })
  partySize: number;

  @ApiPropertyOptional({
    description: 'Phone number for SMS notifications',
    example: '+1234567890',
  })
  phoneNumber?: string;

  @ApiPropertyOptional({
    description: 'Email address',
    example: 'john.smith@email.com',
  })
  email?: string;

  @ApiProperty({
    description: 'Time added to waitlist',
    example: '2024-01-01T18:00:00Z',
  })
  addedAt: string;

  @ApiProperty({
    description: 'Estimated wait time in minutes',
    example: 25,
  })
  estimatedWaitMinutes: number;

  @ApiProperty({
    description: 'Current position in queue',
    example: 3,
  })
  position: number;

  @ApiProperty({
    description: 'Waitlist entry status',
    enum: WaitlistStatus,
    example: WaitlistStatus.WAITING,
  })
  status: WaitlistStatus;

  @ApiPropertyOptional({
    description: 'Time when guest was notified',
    example: '2024-01-01T18:15:00Z',
  })
  notifiedAt?: string;

  @ApiPropertyOptional({
    description: 'Time when guest was seated',
    example: '2024-01-01T18:25:00Z',
  })
  seatedAt?: string;

  @ApiPropertyOptional({
    description: 'Time when guest left the waitlist',
    example: '2024-01-01T18:30:00Z',
  })
  leftAt?: string;

  @ApiPropertyOptional({
    description: 'Additional notes about the guest',
    example: 'Birthday celebration, prefers window seat',
  })
  notes?: string;

  @ApiPropertyOptional({
    description: 'Staff member who added this entry',
    example: 'Jane Doe',
  })
  addedBy?: string;

  @ApiPropertyOptional({
    description: 'Staff member who notified this guest',
    example: 'John Smith',
  })
  notifiedBy?: string;

  @ApiPropertyOptional({
    description: 'Staff member who seated this guest',
    example: 'Bob Johnson',
  })
  seatedBy?: string;
}
