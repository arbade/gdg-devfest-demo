/**
 * User profile validation schemas
 */

import { z } from 'zod';

/**
 * Profile form validation schema (AC3)
 *
 * Validates:
 * - Name: required, min 2 characters, max 100 characters
 * - Phone: optional, valid E.164 format if provided
 */
export const profileSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be less than 100 characters')
    .trim(),
  phone: z
    .string()
    .transform((val) => val.trim())
    .refine(
      (val) => {
        // Allow empty string (optional)
        if (!val || val === '') return true;
        // Validate E.164 format: optional +, country code, up to 14 digits
        return /^\+?[1-9]\d{1,14}$/.test(val);
      },
      { message: 'Please enter a valid phone number (e.g., +1234567890)' }
    )
    .optional()
    .or(z.literal('')),
});

/**
 * Profile form values type
 */
export type ProfileFormValues = z.infer<typeof profileSchema>;

/**
 * Notification preferences validation schema
 */
export const notificationPreferencesSchema = z.object({
  email: z.boolean(),
  sms: z.boolean(),
  push: z.boolean(),
});

/**
 * Preferences form validation schema (Story 2-11)
 *
 * Validates:
 * - Cuisine: array of strings (optional, max 10 items)
 * - PriceRange: number 1-4 (optional)
 * - Notifications: object with email, sms, push booleans
 */
export const preferencesSchema = z.object({
  cuisine: z
    .array(z.string())
    .max(10, 'You can select up to 10 cuisines')
    .optional()
    .default([]),
  priceRange: z
    .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
    .optional(),
  notifications: notificationPreferencesSchema.optional(),
});

/**
 * Preferences form values type
 */
export type PreferencesFormValues = z.infer<typeof preferencesSchema>;
