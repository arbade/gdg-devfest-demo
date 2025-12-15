'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { registerUser, getErrorMessage, NetworkError } from '@/lib/api/auth';
import { cn } from '@/lib/utils';
import { registrationSchema, type RegistrationFormValues } from '@/lib/validations/auth';

import { PasswordStrengthMeter } from './password-strength-meter';

interface RegistrationFormProps {
  onSuccess: () => void;
  onLoginClick?: () => void;
}

/**
 * Registration Form Component (AC2, AC4, AC6, AC7)
 *
 * Features:
 * - Real-time validation with React Hook Form + Zod
 * - Password visibility toggle
 * - Password strength meter
 * - Loading state during submission
 * - Error handling with specific messages
 * - Accessible form with proper labels and aria attributes
 */
export function RegistrationForm({ onSuccess, onLoginClick }: RegistrationFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationSchema),
    mode: 'onChange', // Real-time validation (AC2)
    defaultValues: {
      name: '',
      email: '',
      password: '',
    },
  });

  const { register, handleSubmit, formState: { errors, isValid }, watch } = form;
  const password = watch('password');

  const onSubmit = async (data: RegistrationFormValues) => {
    setIsLoading(true);
    setError(null);
    setIsNetworkError(false);

    try {
      await registerUser(data);
      onSuccess();
    } catch (err) {
      const errorMessage = getErrorMessage(err);
      setError(errorMessage);
      setIsNetworkError(err instanceof NetworkError);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetry = () => {
    const values = form.getValues();
    onSubmit(values);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {/* Error Alert (AC6) */}
      {error && (
        <div
          className="flex items-start gap-2 p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md"
          role="alert"
          aria-live="polite"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <p>{error}</p>
            {error.includes('already exists') && onLoginClick && (
              <button
                type="button"
                onClick={onLoginClick}
                className="text-red-700 font-medium underline hover:no-underline mt-1"
              >
                Log in instead
              </button>
            )}
            {isNetworkError && (
              <button
                type="button"
                onClick={handleRetry}
                disabled={isLoading}
                className="text-red-700 font-medium underline hover:no-underline mt-1 disabled:opacity-50"
              >
                Try again
              </button>
            )}
          </div>
        </div>
      )}

      {/* Name Field */}
      <div className="space-y-1.5">
        <label htmlFor="name" className="text-sm font-medium text-gray-700">
          Name
        </label>
        <Input
          id="name"
          type="text"
          placeholder="John Doe"
          autoComplete="name"
          disabled={isLoading}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? 'name-error' : undefined}
          className={cn(errors.name && 'border-red-500 focus-visible:ring-red-500')}
          {...register('name')}
        />
        {errors.name && (
          <p id="name-error" className="text-xs text-red-500" role="alert">
            {errors.name.message}
          </p>
        )}
      </div>

      {/* Email Field */}
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-sm font-medium text-gray-700">
          Email
        </label>
        <Input
          id="email"
          type="email"
          placeholder="john@example.com"
          autoComplete="email"
          disabled={isLoading}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'email-error' : undefined}
          className={cn(errors.email && 'border-red-500 focus-visible:ring-red-500')}
          {...register('email')}
        />
        {errors.email && (
          <p id="email-error" className="text-xs text-red-500" role="alert">
            {errors.email.message}
          </p>
        )}
      </div>

      {/* Password Field with Visibility Toggle */}
      <div className="space-y-1.5">
        <label htmlFor="password" className="text-sm font-medium text-gray-700">
          Password
        </label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Create a strong password"
            autoComplete="new-password"
            disabled={isLoading}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'password-error password-strength' : 'password-strength'}
            className={cn(
              'pr-10',
              errors.password && 'border-red-500 focus-visible:ring-red-500'
            )}
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {errors.password && (
          <p id="password-error" className="text-xs text-red-500" role="alert">
            {errors.password.message}
          </p>
        )}

        {/* Password Strength Meter (AC3) */}
        <div id="password-strength">
          <PasswordStrengthMeter password={password || ''} className="mt-2" />
        </div>
      </div>

      {/* Submit Button (AC4) */}
      <Button
        type="submit"
        className="w-full"
        size="lg"
        disabled={isLoading || !isValid}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Creating account...</span>
          </>
        ) : (
          'Create Account'
        )}
      </Button>

      {/* Login Link */}
      {onLoginClick && (
        <p className="text-sm text-center text-gray-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onLoginClick}
            className="text-primary font-medium hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded"
          >
            Log in
          </button>
        </p>
      )}
    </form>
  );
}
