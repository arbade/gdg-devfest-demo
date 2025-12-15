import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsArray, IsObject, IsString, IsBoolean, IsOptional } from 'class-validator';

export class UpcomingReservationDto {
  @ApiProperty()
  @IsString()
  id: string;

  @ApiProperty()
  @IsString()
  time: string; // ISO string

  @ApiProperty()
  @IsNumber()
  partySize: number;

  @ApiProperty()
  @IsString()
  customerName: string;

  @ApiProperty()
  @IsOptional()
  @IsString()
  tableId?: string;

  @ApiProperty()
  @IsString()
  status: string;

  @ApiProperty()
  @IsString()
  priority: 'high' | 'medium' | 'low';

  @ApiProperty()
  @IsBoolean()
  isOverdue: boolean;
}

export class DashboardMetricsDto {
  @ApiProperty()
  @IsNumber()
  totalReservationsToday: number;

  @ApiProperty()
  @IsNumber()
  averagePartySize: number;

  @ApiProperty()
  @IsNumber()
  utilizationRate: number;

  @ApiProperty()
  @IsOptional()
  @IsNumber()
  noShowRate?: number;
}

export class DashboardAlertDto {
  @ApiProperty()
  @IsString()
  id: string;

  @ApiProperty()
  @IsString()
  type: 'overdue_checkin' | 'capacity_warning' | 'no_show_alert';

  @ApiProperty()
  @IsString()
  message: string;

  @ApiProperty()
  @IsString()
  severity: 'low' | 'medium' | 'high';
}

export class DashboardOverviewResponseDto {
  @ApiProperty()
  @IsNumber()
  currentCovers: number;

  @ApiProperty()
  @IsNumber()
  pendingReservations: number;

  @ApiProperty()
  @IsOptional()
  @IsNumber()
  waitlistCount?: number;

  @ApiProperty()
  @IsArray()
  nextArrivals: UpcomingReservationDto[];

  @ApiProperty()
  @IsObject()
  keyMetrics: DashboardMetricsDto;

  @ApiProperty()
  @IsArray()
  alerts: DashboardAlertDto[];
}

// Type alias for cleaner imports
export type DashboardOverviewResponse = {
  currentCovers: number;
  pendingReservations: number;
  waitlistCount: number;
  nextArrivals: UpcomingReservationDto[];
  keyMetrics: DashboardMetricsDto;
  alerts: DashboardAlertDto[];
};
