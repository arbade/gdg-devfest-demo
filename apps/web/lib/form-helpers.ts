import { FieldErrors } from 'react-hook-form';

/**
 * Form helper utilities for the restaurant reservation platform
 */

/**
 * Get the first error message from a field
 */
export function getFieldError<T extends FieldErrors>(
  errors: T,
  fieldName: keyof T
): string | undefined {
  const error = errors[fieldName];
  if (error && 'message' in error) {
    return error.message as string;
  }
  return undefined;
}

/**
 * Check if a form has any errors
 */
export function hasFormErrors<T extends FieldErrors>(errors: T): boolean {
  return Object.keys(errors).length > 0;
}

/**
 * Format form data for API submission
 * Removes empty strings and trims whitespace
 */
export function cleanFormData<T extends Record<string, unknown>>(data: T): T {
  const cleaned = {} as T;
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed) {
        (cleaned as Record<string, unknown>)[key] = trimmed;
      }
    } else if (value !== undefined && value !== null) {
      (cleaned as Record<string, unknown>)[key] = value;
    }
  }
  return cleaned;
}
