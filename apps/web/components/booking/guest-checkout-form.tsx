'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  guestInfoSchema,
  type GuestInfoFormValues,
  type GuestInfo,
} from '@/lib/validations/booking';

/**
 * Props for GuestCheckoutForm component
 */
interface GuestCheckoutFormProps {
  /** Callback when form is submitted with valid data */
  onSubmit: (data: GuestInfo) => Promise<void>;
  /** Optional initial values for the form */
  initialValues?: Partial<GuestInfo>;
  /** Whether the form is in a loading state */
  isLoading?: boolean;
  /** Optional error message from parent */
  errorMessage?: string | null;
  /** Whether to show a retry button for network errors */
  showRetry?: boolean;
  /** Callback when retry is clicked */
  onRetry?: () => void;
}

/**
 * GuestCheckoutForm Component (AC1)
 *
 * Collects guest information for booking without an account.
 *
 * Features:
 * - Name, email, phone fields (all required)
 * - Real-time validation with error messages
 * - Loading state during submission
 * - Accessible (aria-labels, keyboard navigation)
 */
export function GuestCheckoutForm({
  onSubmit,
  initialValues,
  isLoading = false,
  errorMessage,
  showRetry = false,
  onRetry,
}: GuestCheckoutFormProps) {
  const [internalLoading, setInternalLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
  } = useForm<GuestInfoFormValues>({
    resolver: zodResolver(guestInfoSchema),
    mode: 'onChange',
    defaultValues: {
      name: initialValues?.name || '',
      email: initialValues?.email || '',
      phone: initialValues?.phone || '',
    },
  });

  const loading = isLoading || internalLoading;

  const handleFormSubmit = async (data: GuestInfoFormValues) => {
    setInternalLoading(true);
    try {
      await onSubmit({
        name: data.name,
        email: data.email,
        phone: data.phone,
      });
    } finally {
      setInternalLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Guest Information</CardTitle>
      </CardHeader>

      <form onSubmit={handleSubmit(handleFormSubmit)}>
        <CardContent className="space-y-4">
          {/* Error Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md text-red-800 dark:text-red-200"
            >
              <p>{errorMessage}</p>
              {showRetry && onRetry && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={onRetry}
                >
                  Try Again
                </Button>
              )}
            </div>
          )}

          {/* Name Field */}
          <div className="space-y-2">
            <Label htmlFor="guest-name">
              Full Name <span className="text-red-500">*</span>
            </Label>
            <Input
              id="guest-name"
              type="text"
              placeholder="John Doe"
              disabled={loading}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? 'guest-name-error' : undefined}
              aria-required="true"
              {...register('name')}
            />
            {errors.name && (
              <p
                id="guest-name-error"
                role="alert"
                className="text-sm text-red-600 dark:text-red-400"
              >
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Email Field */}
          <div className="space-y-2">
            <Label htmlFor="guest-email">
              Email <span className="text-red-500">*</span>
            </Label>
            <Input
              id="guest-email"
              type="email"
              placeholder="john@example.com"
              disabled={loading}
              aria-invalid={!!errors.email}
              aria-describedby={
                errors.email ? 'guest-email-error' : 'guest-email-hint'
              }
              aria-required="true"
              {...register('email')}
            />
            {errors.email ? (
              <p
                id="guest-email-error"
                role="alert"
                className="text-sm text-red-600 dark:text-red-400"
              >
                {errors.email.message}
              </p>
            ) : (
              <p id="guest-email-hint" className="text-sm text-muted-foreground">
                Confirmation will be sent to this email
              </p>
            )}
          </div>

          {/* Phone Field */}
          <div className="space-y-2">
            <Label htmlFor="guest-phone">
              Phone <span className="text-red-500">*</span>
            </Label>
            <Input
              id="guest-phone"
              type="tel"
              placeholder="+1234567890"
              disabled={loading}
              aria-invalid={!!errors.phone}
              aria-describedby={
                errors.phone ? 'guest-phone-error' : 'guest-phone-hint'
              }
              aria-required="true"
              {...register('phone')}
            />
            {errors.phone ? (
              <p
                id="guest-phone-error"
                role="alert"
                className="text-sm text-red-600 dark:text-red-400"
              >
                {errors.phone.message}
              </p>
            ) : (
              <p id="guest-phone-hint" className="text-sm text-muted-foreground">
                We may contact you about your reservation
              </p>
            )}
          </div>
        </CardContent>

        <CardFooter>
          <Button
            type="submit"
            className="w-full"
            disabled={loading || !isValid}
          >
            {loading ? 'Processing...' : 'Continue to Book'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
