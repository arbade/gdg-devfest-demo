import { z } from 'zod';

/**
 * Common validation schemas for the restaurant reservation platform
 */

// Email validation
export const emailSchema = z.string().email('Please enter a valid email address');

// Phone validation (basic)
export const phoneSchema = z
  .string()
  .min(10, 'Phone number must be at least 10 digits')
  .regex(/^[0-9+\-\s()]+$/, 'Please enter a valid phone number');

// Party size validation
export const partySizeSchema = z.coerce
  .number()
  .min(1, 'Party size must be at least 1')
  .max(20, 'Party size cannot exceed 20');

// Example: Reservation form schema
export const reservationFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: emailSchema,
  phone: phoneSchema,
  partySize: partySizeSchema,
  date: z.string().min(1, 'Please select a date'),
  time: z.string().min(1, 'Please select a time'),
  specialRequests: z.string().optional(),
});

export type ReservationFormValues = z.infer<typeof reservationFormSchema>;

// Example: Contact form schema
export const contactFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: emailSchema,
  message: z.string().min(10, 'Message must be at least 10 characters'),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;
