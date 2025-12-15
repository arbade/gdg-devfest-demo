'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getErrorMessage, NetworkError } from '@/lib/api/auth';
import { updateProfile } from '@/lib/api/user';
import { useAuth } from '@/lib/auth/auth-context';
import type { UserProfile } from '@/lib/types/user';
import { profileSchema, type ProfileFormValues } from '@/lib/validations/user';

/**
 * Props for ProfileForm component
 */
interface ProfileFormProps {
  /** User profile data to edit */
  user: UserProfile;
  /** Callback when profile is successfully updated */
  onSuccess: (updatedUser: UserProfile) => void;
  /** Callback when cancel button is clicked */
  onCancel: () => void;
}

/**
 * ProfileForm Component (AC3, AC4, AC5)
 *
 * Allows editing user profile information.
 *
 * Features:
 * - Name field (required, min 2 characters)
 * - Phone field (optional, validated format)
 * - Email shown as read-only (security - AC3)
 * - Loading state during submission (AC4)
 * - Error handling with retry for network errors (AC5)
 * - Cancel button returns to view mode
 */
export function ProfileForm({ user, onSuccess, onCancel }: ProfileFormProps) {
  const { accessToken } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty, isValid },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    mode: 'onChange',
    defaultValues: {
      name: user.name,
      phone: user.phone || '',
    },
  });

  const onSubmit = async (data: ProfileFormValues) => {
    if (!accessToken) {
      setError('You must be logged in to update your profile');
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsNetworkError(false);
    setSuccessMessage(null);

    try {
      const updatedUser = await updateProfile(accessToken, {
        name: data.name,
        phone: data.phone || undefined,
      });
      setSuccessMessage('Profile updated successfully!');
      // Brief delay to show success message before switching views
      setTimeout(() => {
        onSuccess(updatedUser);
      }, 1000);
    } catch (err) {
      setError(getErrorMessage(err));
      setIsNetworkError(err instanceof NetworkError);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetry = () => {
    handleSubmit(onSubmit)();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Edit Profile</CardTitle>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="space-y-4">
          {/* Success Message */}
          {successMessage && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md text-green-800 dark:text-green-200"
            >
              {successMessage}
            </div>
          )}

          {/* Error Alert (AC5) */}
          {error && (
            <div
              role="alert"
              className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md text-red-800 dark:text-red-200"
            >
              <p>{error}</p>
              {isNetworkError && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={handleRetry}
                >
                  Try Again
                </Button>
              )}
            </div>
          )}

          {/* Email (Read-only - AC3 security) */}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={user.email}
              disabled
              className="bg-muted"
              aria-describedby="email-hint"
            />
            <p id="email-hint" className="text-sm text-muted-foreground">
              Email cannot be changed for security reasons
            </p>
          </div>

          {/* Name Field (AC3) */}
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              type="text"
              placeholder="Enter your name"
              disabled={isLoading}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? 'name-error' : undefined}
              {...register('name')}
            />
            {errors.name && (
              <p id="name-error" role="alert" className="text-sm text-red-600 dark:text-red-400">
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Phone Field (AC3) */}
          <div className="space-y-2">
            <Label htmlFor="phone">Phone (optional)</Label>
            <Input
              id="phone"
              type="tel"
              placeholder="+1234567890"
              disabled={isLoading}
              aria-invalid={!!errors.phone}
              aria-describedby={errors.phone ? 'phone-error' : 'phone-hint'}
              {...register('phone')}
            />
            {errors.phone ? (
              <p id="phone-error" role="alert" className="text-sm text-red-600 dark:text-red-400">
                {errors.phone.message}
              </p>
            ) : (
              <p id="phone-hint" className="text-sm text-muted-foreground">
                Enter in international format (e.g., +1234567890)
              </p>
            )}
          </div>
        </CardContent>

        <CardFooter className="flex gap-2">
          <Button type="submit" disabled={isLoading || !isDirty || !isValid}>
            {isLoading ? 'Saving...' : 'Save'}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel} disabled={isLoading}>
            Cancel
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
