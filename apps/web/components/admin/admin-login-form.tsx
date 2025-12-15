'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2, AlertCircle, Shield } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { loginAdmin, getErrorMessage, NetworkError } from '@/lib/api/auth';
import { useAuth } from '@/lib/auth/auth-context';
import { cn } from '@/lib/utils';
import { loginSchema, type LoginFormValues } from '@/lib/validations/auth';

interface AdminLoginFormProps {
  onSuccess: () => void;
}

/**
 * Admin Login Form Component (AC1, AC5, AC6, AC8)
 *
 * Features:
 * - Email and password fields with validation
 * - Password visibility toggle
 * - Loading state during submission
 * - Error handling with security-focused messages
 * - Network error retry option
 * - Accessible form with proper labels and aria attributes
 * - Admin-specific branding and messaging
 */
export function AdminLoginForm({ onSuccess }: AdminLoginFormProps) {
  const { login } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');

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
      const loginData = requires2FA
        ? { ...data, twoFactorCode }
        : data;

      const response = await loginAdmin(loginData);

      // Check if 2FA is required (AC4)
      if ('requires2FA' in response && response.requires2FA) {
        setRequires2FA(true);
        setIsLoading(false);
        return;
      }

      // Store token in auth context (will trigger admin role check in layout)
      login((response as { accessToken: string }).accessToken);
      onSuccess();
    } catch (err) {
      const errorMessage = getErrorMessage(err);
      setError(errorMessage);
      setIsNetworkError(err instanceof NetworkError);
    } finally {
      if (!requires2FA) {
        setIsLoading(false);
      }
    }
  };

  const handleRetry = () => {
    const values = form.getValues();
    onSubmit(values);
  };

  return (
    <div className="space-y-6">
      {/* Admin Shield Icon */}
      <div className="flex justify-center">
        <div className="p-3 bg-primary/10 rounded-full">
          <Shield className="h-8 w-8 text-primary" aria-hidden="true" />
        </div>
      </div>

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

        {/* Email Field (AC6) */}
        <div className="space-y-1">
          <label
            htmlFor="email"
            className="text-sm font-medium text-foreground"
          >
            Email
          </label>
          <Input
            {...register('email')}
            id="email"
            type="email"
            placeholder="admin@example.com"
            autoComplete="email"
            disabled={isLoading}
            className={cn(
              'transition-colors',
              errors.email && 'border-red-500 focus:border-red-500'
            )}
            aria-describedby={errors.email ? 'email-error' : undefined}
            aria-invalid={!!errors.email}
          />
          {errors.email && (
            <p
              id="email-error"
              className="text-sm text-red-600"
              role="alert"
            >
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Password Field (AC6) */}
        <div className="space-y-1">
          <label
            htmlFor="password"
            className="text-sm font-medium text-foreground"
          >
            Password
          </label>
          <div className="relative">
            <Input
              {...register('password')}
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              autoComplete="current-password"
              disabled={isLoading}
              className={cn(
                'pr-10 transition-colors',
                errors.password && 'border-red-500 focus:border-red-500'
              )}
              aria-describedby={errors.password ? 'password-error' : undefined}
              aria-invalid={!!errors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              disabled={isLoading}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground disabled:opacity-50"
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
            <p
              id="password-error"
              className="text-sm text-red-600"
              role="alert"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        {/* 2FA Code Field (AC4) - Placeholder for future implementation */}
        {requires2FA && (
          <div className="space-y-1">
            <label
              htmlFor="twoFactorCode"
              className="text-sm font-medium text-foreground"
            >
              Two-Factor Authentication Code
            </label>
            <Input
              id="twoFactorCode"
              type="text"
              placeholder="Enter 6-digit code"
              value={twoFactorCode}
              onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              maxLength={6}
              disabled={isLoading}
              className="text-center text-lg tracking-widest"
              aria-describedby="2fa-description"
            />
            <p
              id="2fa-description"
              className="text-xs text-muted-foreground"
            >
              Enter the 6-digit code from your authenticator app
            </p>
            <button
              type="button"
              onClick={() => {
                // Placeholder for resend functionality
                console.log('Resend 2FA code - not implemented yet');
              }}
              disabled={isLoading}
              className="text-xs text-primary hover:underline disabled:opacity-50"
            >
              Didn't receive code? Resend
            </button>
          </div>
        )}

        {/* Submit Button (AC6, AC8) */}
        <Button
          type="submit"
          disabled={isLoading || !isValid || (requires2FA && twoFactorCode.length !== 6)}
          className="w-full h-11"
          aria-describedby={isLoading ? 'loading-status' : undefined}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              <span id="loading-status">
                {requires2FA ? 'Verifying code...' : 'Signing in...'}
              </span>
            </>
          ) : requires2FA ? (
            'Verify Code'
          ) : (
            'Sign In as Admin'
          )}
        </Button>
      </form>

      {/* Security Notice */}
      <div className="text-center">
        <p className="text-xs text-muted-foreground">
          This portal is restricted to authorized administrators only.
          <br />
          All access attempts are logged and monitored.
        </p>
      </div>
    </div>
  );
}
