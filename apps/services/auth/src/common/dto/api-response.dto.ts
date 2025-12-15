import { ApiProperty } from '@nestjs/swagger';

export class ApiErrorDetail {
  @ApiProperty({ description: 'Field name (for validation errors)' })
  field?: string;

  @ApiProperty({ description: 'Error message' })
  message!: string;
}

export class ApiError {
  @ApiProperty({ description: 'Error code', example: 'VALIDATION_ERROR' })
  code!: string;

  @ApiProperty({ description: 'Error message', example: 'Validation failed' })
  message!: string;

  @ApiProperty({ type: [ApiErrorDetail], description: 'Error details', required: false })
  details?: ApiErrorDetail[];
}

export class ApiResponseDto<T> {
  @ApiProperty({ description: 'Request success status' })
  success!: boolean;

  @ApiProperty({ description: 'Response data', required: false })
  data?: T;

  @ApiProperty({ type: ApiError, description: 'Error information', required: false })
  error?: ApiError;

  @ApiProperty({ description: 'Response timestamp' })
  timestamp!: string;
}

export class PaginationMeta {
  @ApiProperty({ description: 'Current page number', example: 1 })
  page!: number;

  @ApiProperty({ description: 'Items per page', example: 20 })
  limit!: number;

  @ApiProperty({ description: 'Total number of items', example: 100 })
  total!: number;

  @ApiProperty({ description: 'Total number of pages', example: 5 })
  totalPages!: number;
}

export class PaginatedResponseDto<T> extends ApiResponseDto<T[]> {
  @ApiProperty({ type: PaginationMeta, description: 'Pagination metadata' })
  meta!: PaginationMeta;
}
