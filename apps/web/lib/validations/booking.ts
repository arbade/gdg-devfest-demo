/**
 * Booking validation schemas (Story 2.12, 4.11)
 */

import type { CommonRequests } from '@repo/shared-types';
import { z } from 'zod';

/**
 * Guest info validation schema (AC1)
 *
 * Validates:
 * - Name: required, min 2 characters, max 100 characters
 * - Email: required, valid RFC 5322 format
 * - Phone: required, E.164 format or flexible
 */
export const guestInfoSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be less than 100 characters')
    .trim(),
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address')
    .trim()
    .toLowerCase(),
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .trim()
    .refine(
      (val) => {
        // Validate E.164 format or flexible phone format
        // Allows: +1234567890, 1234567890, (123) 456-7890
        const cleaned = val.replace(/[\s()\-\.]/g, '');
        return /^\+?[1-9]\d{7,14}$/.test(cleaned);
      },
      { message: 'Please enter a valid phone number (e.g., +1234567890)' }
    ),
});

/**
 * Guest info form values type
 */
export type GuestInfoFormValues = z.infer<typeof guestInfoSchema>;

/**
 * Guest info interface for API calls
 */
export interface GuestInfo {
  name: string;
  email: string;
  phone: string;
}

/**
 * Guest details validation schema (Story 4.7)
 *
 * Extends guestInfoSchema with:
 * - Special requests: optional, max 500 characters
 */
export const guestDetailsSchema = guestInfoSchema.extend({
  specialRequests: z
    .string()
    .max(500, 'Special requests must be 500 characters or less')
    .optional()
    .transform((val) => val?.trim() || undefined),
});

/**
 * Guest details form values type
 */
export type GuestDetailsFormValues = z.infer<typeof guestDetailsSchema>;

/**
 * Guest details interface for API calls
 */
export interface GuestDetails extends GuestInfo {
  specialRequests?: string;
  commonRequests?: CommonRequests;
}

/**
 * Common requests validation schema (Story 4.11)
 *
 * Note: This is a pass-through schema since CommonRequests is flexible JSONB
 * Validation is handled by TypeScript types
 */
export const commonRequestsSchema = z.custom<CommonRequests>().optional();

/**
 * Guest details with common requests schema (Story 4.11)
 */
export const guestDetailsWithCommonRequestsSchema = guestDetailsSchema.extend({
  commonRequests: commonRequestsSchema,
});

/**
 * Guest details with common requests form values type
 */
export type GuestDetailsWithCommonRequestsFormValues = z.infer<typeof guestDetailsWithCommonRequestsSchema>;
