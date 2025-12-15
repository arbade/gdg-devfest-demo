import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';

/**
 * Validation pipe for ISO 8601 date strings
 * Validates that the input is a valid ISO 8601 date format
 * Used for query parameters that expect date/time values
 */
@Injectable()
export class ParseISO8601Pipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!value) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_DATE',
        message: 'Date parameter is required',
      });
    }

    // Check if it's a valid ISO 8601 date string
    const date = new Date(value);
    if (isNaN(date.getTime())) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_DATE_FORMAT',
        message: 'Invalid ISO 8601 date format. Expected format: YYYY-MM-DDTHH:mm:ss.sssZ',
      });
    }

    // Additional validation: ensure it matches ISO 8601 pattern
    const iso8601Regex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z?$/;
    if (!iso8601Regex.test(value)) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_DATE_FORMAT',
        message: 'Invalid ISO 8601 date format. Expected format: YYYY-MM-DDTHH:mm:ss.sssZ',
      });
    }

    return value;
  }
}
