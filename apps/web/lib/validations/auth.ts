import { z } from 'zod';

/**
 * Password validation requirements (AC3)
 * - Minimum 8 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 */
export const passwordRequirements = {
  minLength: 8,
  requireUppercase: true,
  requireLowercase: true,
  requireNumber: true,
} as const;

/**
 * Check individual password requirements
 * Used for the requirements checklist in PasswordStrengthMeter
 */
export function checkPasswordRequirements(password: string) {
  return {
    minLength: password.length >= passwordRequirements.minLength,
    hasUppercase: /[A-Z]/.test(password),
    hasLowercase: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
  };
}

/**
 * Check if all password requirements are met
 */
export function isPasswordValid(password: string): boolean {
  const checks = checkPasswordRequirements(password);
  return checks.minLength && checks.hasUppercase && checks.hasLowercase && checks.hasNumber;
}

/**
 * Registration form validation schema (AC2)
 * Used with React Hook Form + Zod resolver
 */
export const registrationSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name cannot exceed 100 characters')
    .trim(),
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address')
    .toLowerCase()
    .trim(),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(passwordRequirements.minLength, `Password must be at least ${passwordRequirements.minLength} characters`)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

/**
 * Type for registration form values
 */
export type RegistrationFormValues = z.infer<typeof registrationSchema>;

/**
 * Login form validation schema (for future use in Story 2.9)
 */
export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address')
    .toLowerCase()
    .trim(),
  password: z.string().min(1, 'Password is required'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
