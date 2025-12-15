'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { getErrorMessage, NetworkError } from '@/lib/api/auth';
import { updatePreferences } from '@/lib/api/user';
import { useAuth } from '@/lib/auth/auth-context';
import type { UserProfile, UserPreferences, PriceRange } from '@/lib/types/user';
import { CUISINE_OPTIONS, PRICE_RANGE_LABELS } from '@/lib/types/user';
import { preferencesSchema, type PreferencesFormValues } from '@/lib/validations/user';

/**
 * Props for PreferencesForm component
 */
interface PreferencesFormProps {
  /** Current user preferences */
  preferences: UserPreferences;
  /** Callback when preferences are successfully updated */
  onSuccess: (updatedUser: UserProfile) => void;
  /** Callback when cancel button is clicked */
  onCancel: () => void;
}

/**
 * PreferencesForm Component (AC2, AC3, AC4, AC5, AC6, AC8)
 *
 * Allows editing user dining preferences.
 *
 * Features:
 * - Multi-select cuisine checkboxes (AC2)
 * - Price range radio buttons (AC3)
 * - Notification toggles with Switch components (AC4)
 * - Loading state during submission (AC5)
 * - Error handling with retry for network errors (AC6)
 * - Full accessibility support (AC8)
 */
export function PreferencesForm({ preferences, onSuccess, onCancel }: PreferencesFormProps) {
  const { accessToken } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { isDirty },
    setValue,
    watch,
  } = useForm<PreferencesFormValues>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: {
      cuisine: preferences.cuisine,
      priceRange: preferences.priceRange,
      notifications: preferences.notifications,
    },
  });

  const selectedCuisines = watch('cuisine') || [];
  const selectedPriceRange = watch('priceRange');
  const notifications = watch('notifications');

  // Check if all notifications are disabled (AC4 - optional warning)
  const allNotificationsDisabled =
    notifications &&
    !notifications.email &&
    !notifications.sms &&
    !notifications.push;

  const toggleCuisine = (cuisine: string) => {
    const current = selectedCuisines;
    const newValue = current.includes(cuisine)
      ? current.filter((c) => c !== cuisine)
      : [...current, cuisine];
    setValue('cuisine', newValue, { shouldDirty: true });
  };

  const onSubmit = async (data: PreferencesFormValues) => {
    if (!accessToken) {
      setError('You must be logged in to update preferences');
      return;
    }

    setIsLoading(true);
    setError(null);
    setIsNetworkError(false);
    setSuccessMessage(null);

    try {
      const updatedUser = await updatePreferences(accessToken, {
        cuisine: data.cuisine,
        priceRange: data.priceRange,
        notifications: data.notifications,
      });
      setSuccessMessage('Preferences updated successfully!');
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
        <CardTitle>Edit Preferences</CardTitle>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="space-y-6">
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

          {/* Error Alert (AC6) */}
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

          {/* Cuisine Multi-Select (AC2) */}
          <div className="space-y-3">
            <Label className="text-base font-medium">Favorite Cuisines</Label>
            <p className="text-sm text-muted-foreground">Select up to 10 cuisines</p>
            <div
              className="grid grid-cols-2 sm:grid-cols-3 gap-3"
              role="group"
              aria-label="Favorite cuisines"
            >
              {CUISINE_OPTIONS.map((cuisine) => (
                <div key={cuisine} className="flex items-center space-x-2">
                  <Checkbox
                    id={`cuisine-${cuisine}`}
                    checked={selectedCuisines.includes(cuisine)}
                    onCheckedChange={() => toggleCuisine(cuisine)}
                    disabled={isLoading}
                    aria-describedby="cuisine-description"
                  />
                  <Label
                    htmlFor={`cuisine-${cuisine}`}
                    className="text-sm font-normal cursor-pointer"
                  >
                    {cuisine}
                  </Label>
                </div>
              ))}
            </div>
            <p id="cuisine-description" className="sr-only">
              Select your favorite cuisine types for personalized recommendations
            </p>
          </div>

          {/* Price Range (AC3) */}
          <div className="space-y-3">
            <Label className="text-base font-medium">Price Range</Label>
            <div
              className="flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Price range preference"
            >
              {([1, 2, 3, 4] as PriceRange[]).map((value) => {
                const { symbol, label } = PRICE_RANGE_LABELS[value];
                const isSelected = selectedPriceRange === value;
                return (
                  <Button
                    key={value}
                    type="button"
                    variant={isSelected ? 'default' : 'outline'}
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setValue('priceRange', value, { shouldDirty: true })}
                    disabled={isLoading}
                    className="min-w-[100px]"
                  >
                    <span className="font-bold mr-1">{symbol}</span>
                    <span className="text-xs hidden sm:inline">({label})</span>
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Notification Preferences (AC4) */}
          <div className="space-y-3">
            <Label className="text-base font-medium">Notification Preferences</Label>
            <div className="space-y-4">
              <Controller
                name="notifications.email"
                control={control}
                render={({ field }) => (
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="notification-email"
                      className="flex flex-col cursor-pointer"
                    >
                      <span>Email notifications</span>
                      <span className="text-sm text-muted-foreground font-normal">
                        Receive booking confirmations and reminders via email
                      </span>
                    </Label>
                    <Switch
                      id="notification-email"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isLoading}
                      aria-describedby="email-notification-description"
                    />
                  </div>
                )}
              />

              <Controller
                name="notifications.sms"
                control={control}
                render={({ field }) => (
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="notification-sms"
                      className="flex flex-col cursor-pointer"
                    >
                      <span>SMS notifications</span>
                      <span className="text-sm text-muted-foreground font-normal">
                        Receive text message reminders
                      </span>
                    </Label>
                    <Switch
                      id="notification-sms"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isLoading}
                    />
                  </div>
                )}
              />

              <Controller
                name="notifications.push"
                control={control}
                render={({ field }) => (
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="notification-push"
                      className="flex flex-col cursor-pointer"
                    >
                      <span>Push notifications</span>
                      <span className="text-sm text-muted-foreground font-normal">
                        Receive in-app notifications
                      </span>
                    </Label>
                    <Switch
                      id="notification-push"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isLoading}
                    />
                  </div>
                )}
              />

              {/* Warning when all notifications disabled (AC4) */}
              {allNotificationsDisabled && (
                <div
                  role="alert"
                  className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-md text-yellow-800 dark:text-yellow-200 text-sm"
                >
                  <strong>Note:</strong> All notifications are disabled. You won&apos;t receive booking
                  confirmations or reminders.
                </div>
              )}
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex gap-2">
          <Button type="submit" disabled={isLoading || !isDirty}>
            {isLoading ? 'Saving...' : 'Save Preferences'}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel} disabled={isLoading}>
            Cancel
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
