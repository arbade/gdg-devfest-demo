'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { loginUser, getErrorMessage, NetworkError } from '@/lib/api/auth';
import { cn } from '@/lib/utils';
import { loginSchema, type LoginFormValues } from '@/lib/validations/auth';

interface LoginFormProps {
  onSuccess: (accessToken: string) => void;
  onForgotPassword?: () => void;
  onSwitchToRegister?: () => void;
}

/**
 * Login Form Component (AC2, AC3, AC5, AC6)
 *
 * Features:
 * - Email and password fields with validation
 * - Password visibility toggle
 * - Loading state during submission
 * - Error handling with generic messages (no sensitive info)
 * - Network error retry option
 * - Links to forgot password and registration
 * - Accessible form with proper labels and aria attributes
 */
export function LoginForm({ onSuccess, onForgotPassword, onSwitchToRegister }: LoginFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onChange',
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const { register, handleSubmit, formState: { errors, isValid } } = form;

  const onSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);
    setError(null);
    setIsNetworkError(false);

    try {
      const response = await loginUser(data);
      onSuccess(response.accessToken);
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
      {/* Error Alert (AC5) */}
      {error && (
        <div
          className="flex items-start gap-2 p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md"
          role="alert"
          aria-live="polite"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <p>{error}</p>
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

      {/* Email Field */}
      <div className="space-y-1.5">
        <label htmlFor="login-email" className="text-sm font-medium text-gray-700">
          Email
        </label>
        <Input
          id="login-email"
          type="email"
          placeholder="john@example.com"
          autoComplete="email"
          disabled={isLoading}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'login-email-error' : undefined}
          className={cn(errors.email && 'border-red-500 focus-visible:ring-red-500')}
          {...register('email')}
        />
        {errors.email && (
          <p id="login-email-error" className="text-xs text-red-500" role="alert">
            {errors.email.message}
          </p>
        )}
      </div>

      {/* Password Field with Visibility Toggle */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="login-password" className="text-sm font-medium text-gray-700">
            Password
          </label>
          {onForgotPassword && (
            <button
              type="button"
              onClick={onForgotPassword}
              className="text-xs text-primary hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded"
            >
              Forgot password?
            </button>
          )}
        </div>
        <div className="relative">
          <Input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Enter your password"
            autoComplete="current-password"
            disabled={isLoading}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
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
          <p id="login-password-error" className="text-xs text-red-500" role="alert">
            {errors.password.message}
          </p>
        )}
      </div>

      {/* Submit Button (AC3) */}
      <Button
        type="submit"
        className="w-full"
        size="lg"
        disabled={isLoading || !isValid}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Logging in...</span>
          </>
        ) : (
          'Log In'
        )}
      </Button>

      {/* Registration Link (AC7) */}
      {onSwitchToRegister && (
        <p className="text-sm text-center text-gray-600">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="text-primary font-medium hover:underline focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded"
          >
            Sign up
          </button>
        </p>
      )}
    </form>
  );
}
