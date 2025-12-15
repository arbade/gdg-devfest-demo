'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { CommonRequests } from '@repo/shared-types';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuthOptional } from '@/lib/auth/auth-context';
import {
  guestDetailsWithCommonRequestsSchema,
  type GuestDetailsWithCommonRequestsFormValues,
  type GuestDetails,
} from '@/lib/validations/booking';

import { QuickSelectRequests } from './QuickSelectRequests';


/**
 * Props for GuestDetailsForm component
 */
export interface GuestDetailsFormProps {
  /** Callback when form is submitted with valid data */
  onSubmit: (data: GuestDetails) => void;
  /** Callback when back button is clicked */
  onBack?: () => void;
  /** Optional initial/default values for the form (preserved on navigation) */
  defaultValues?: Partial<GuestDetails>;
  /** Whether the form is in a loading/submitting state */
  isLoading?: boolean;
}

/**
 * GuestDetailsForm Component (Story 4.7)
 *
 * Collects guest information during the booking process.
 *
 * Features:
 * - Name, email, phone fields (all required)
 * - Quick-select common requests (Story 4.11)
 * - Special requests textarea (optional, max 500 chars)
 * - Real-time validation with error messages
 * - Pre-fill for logged-in users (AC2)
 * - Character counter for special requests
 * - Back button to return to slot selection
 * - Accessible (aria-labels, keyboard navigation)
 */
export function GuestDetailsForm({
  onSubmit,
  onBack,
  defaultValues,
  isLoading = false,
}: GuestDetailsFormProps) {
  const auth = useAuthOptional();
  const [charCount, setCharCount] = useState(defaultValues?.specialRequests?.length || 0);
  const [commonRequests, setCommonRequests] = useState<CommonRequests>(
    defaultValues?.commonRequests || {}
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    watch,
    reset,
    setValue,
  } = useForm<GuestDetailsWithCommonRequestsFormValues>({
    resolver: zodResolver(guestDetailsWithCommonRequestsSchema),
    mode: 'onChange',
    defaultValues: {
      name: defaultValues?.name || '',
      email: defaultValues?.email || '',
      phone: defaultValues?.phone || '',
      specialRequests: defaultValues?.specialRequests || '',
      commonRequests: defaultValues?.commonRequests || {},
    },
  });

  // Pre-fill form with user data when authenticated (AC2)
  useEffect(() => {
    if (auth?.isAuthenticated && auth.user && !defaultValues?.name) {
      reset({
        name: auth.user.name || '',
        email: auth.user.email || '',
        phone: defaultValues?.phone || '', // Phone not in auth context
        specialRequests: defaultValues?.specialRequests || '',
        commonRequests: defaultValues?.commonRequests || {},
      });
    }
  }, [auth?.isAuthenticated, auth?.user, reset, defaultValues]);

  // Sync common requests with form
  const handleCommonRequestsChange = (newValue: CommonRequests) => {
    setCommonRequests(newValue);
    setValue('commonRequests', newValue);
  };

  // Watch special requests field for character counter
  const specialRequests = watch('specialRequests');
  useEffect(() => {
    setCharCount(specialRequests?.length || 0);
  }, [specialRequests]);

  const handleFormSubmit = (data: GuestDetailsWithCommonRequestsFormValues) => {
    onSubmit({
      name: data.name,
      email: data.email,
      phone: data.phone,
      specialRequests: data.specialRequests,
      commonRequests: commonRequests,
    });
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      {/* Name Field */}
      <div className="space-y-2">
        <Label htmlFor="guest-details-name">
          Name <span className="text-red-500">*</span>
        </Label>
        <Input
          id="guest-details-name"
          type="text"
          placeholder="John Doe"
          disabled={isLoading}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? 'guest-details-name-error' : undefined}
          aria-required="true"
          {...register('name')}
          className={errors.name ? 'border-red-500 focus-visible:ring-red-500' : ''}
        />
        {errors.name && (
          <p
            id="guest-details-name-error"
            role="alert"
            className="text-sm text-red-600 dark:text-red-400"
          >
            {errors.name.message}
          </p>
        )}
      </div>

      {/* Email Field */}
      <div className="space-y-2">
        <Label htmlFor="guest-details-email">
          Email <span className="text-red-500">*</span>
        </Label>
        <Input
          id="guest-details-email"
          type="email"
          placeholder="john@example.com"
          disabled={isLoading}
          aria-invalid={!!errors.email}
          aria-describedby={
            errors.email ? 'guest-details-email-error' : 'guest-details-email-hint'
          }
          aria-required="true"
          {...register('email')}
          className={errors.email ? 'border-red-500 focus-visible:ring-red-500' : ''}
        />
        {errors.email ? (
          <p
            id="guest-details-email-error"
            role="alert"
            className="text-sm text-red-600 dark:text-red-400"
          >
            {errors.email.message}
          </p>
        ) : (
          <p id="guest-details-email-hint" className="text-sm text-muted-foreground">
            Confirmation will be sent to this email
          </p>
        )}
      </div>

      {/* Phone Field */}
      <div className="space-y-2">
        <Label htmlFor="guest-details-phone">
          Phone <span className="text-red-500">*</span>
        </Label>
        <Input
          id="guest-details-phone"
          type="tel"
          placeholder="+1234567890"
          disabled={isLoading}
          aria-invalid={!!errors.phone}
          aria-describedby={
            errors.phone ? 'guest-details-phone-error' : 'guest-details-phone-hint'
          }
          aria-required="true"
          {...register('phone')}
          className={errors.phone ? 'border-red-500 focus-visible:ring-red-500' : ''}
        />
        {errors.phone ? (
          <p
            id="guest-details-phone-error"
            role="alert"
            className="text-sm text-red-600 dark:text-red-400"
          >
            {errors.phone.message}
          </p>
        ) : (
          <p id="guest-details-phone-hint" className="text-sm text-muted-foreground">
            We may contact you about your reservation
          </p>
        )}
      </div>

      {/* Quick-Select Common Requests (Story 4.11) */}
      <QuickSelectRequests
        value={commonRequests}
        onChange={handleCommonRequestsChange}
        disabled={isLoading}
      />

      {/* Special Requests Field */}
      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <Label htmlFor="guest-details-special-requests">
            Additional Requests <span className="text-muted-foreground">(optional)</span>
          </Label>
          <span
            className={`text-xs ${
              charCount > 500 ? 'text-red-500' : 'text-muted-foreground'
            }`}
            aria-live="polite"
          >
            {charCount}/500
          </span>
        </div>
        <Textarea
          id="guest-details-special-requests"
          placeholder="Window table, high chair needed, dietary restrictions..."
          disabled={isLoading}
          aria-invalid={!!errors.specialRequests}
          aria-describedby={
            errors.specialRequests
              ? 'guest-details-special-requests-error'
              : 'guest-details-special-requests-hint'
          }
          rows={3}
          {...register('specialRequests')}
          className={errors.specialRequests ? 'border-red-500 focus-visible:ring-red-500' : ''}
        />
        {errors.specialRequests ? (
          <p
            id="guest-details-special-requests-error"
            role="alert"
            className="text-sm text-red-600 dark:text-red-400"
          >
            {errors.specialRequests.message}
          </p>
        ) : (
          <p id="guest-details-special-requests-hint" className="text-sm text-muted-foreground">
            Let the restaurant know about any special requirements
          </p>
        )}
      </div>

      {/* Form Actions */}
      <div className="flex gap-3 pt-2">
        {onBack && (
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            disabled={isLoading}
            className="flex-1"
          >
            Back
          </Button>
        )}
        <Button
          type="submit"
          disabled={isLoading || !isValid}
          className={onBack ? 'flex-1' : 'w-full'}
        >
          {isLoading ? 'Processing...' : 'Continue'}
        </Button>
      </div>
    </form>
  );
}
