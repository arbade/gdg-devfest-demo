'use client';

import { useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { CuisineMultiSelect } from './CuisineMultiSelect';
import { PriceRangeSelector } from './PriceRangeSelector';
import { LocationMapPreview } from './LocationMapPreview';

// Validation schema for basic info
const basicInfoSchema = z.object({
  name: z
    .string()
    .min(1, 'Restaurant name is required')
    .max(100, 'Name must be 100 characters or less'),
  description: z
    .string()
    .min(1, 'Description is required')
    .max(2000, 'Description must be 2000 characters or less'),
  cuisine: z.array(z.string()).min(1, 'Select at least one cuisine type'),
  priceRange: z
    .number()
    .int()
    .min(1, 'Select a price range')
    .max(4),
  address: z.object({
    street: z.string().min(1, 'Street address is required'),
    city: z.string().min(1, 'City is required'),
    state: z.string().min(1, 'State is required'),
    postalCode: z.string().min(1, 'Postal code is required'),
    country: z.string().min(1, 'Country is required'),
  }),
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }).refine(
    (loc) => !(loc.lat === 0 && loc.lng === 0),
    { message: 'Please verify the address to set a valid location' }
  ),
  timezone: z.string().min(1, 'Timezone is required'),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{1,14}$/, 'Enter a valid phone number (E.164 format, e.g., +14155551234)'),
  email: z.string().email('Enter a valid email address'),
});

export type BasicInfoFormData = z.infer<typeof basicInfoSchema>;

interface BasicInfoStepProps {
  initialData?: Partial<BasicInfoFormData>;
  onSubmit: (data: BasicInfoFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

/**
 * Step 1 of restaurant onboarding wizard - Basic Info
 */
export function BasicInfoStep({
  initialData,
  onSubmit,
  onCancel,
  isLoading = false,
}: BasicInfoStepProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isValid },
  } = useForm<BasicInfoFormData>({
    resolver: zodResolver(basicInfoSchema),
    defaultValues: {
      name: initialData?.name || '',
      description: initialData?.description || '',
      cuisine: initialData?.cuisine || [],
      priceRange: initialData?.priceRange || 2,
      address: initialData?.address || {
        street: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'US',
      },
      location: initialData?.location || { lat: 0, lng: 0 },
      timezone: initialData?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      phone: initialData?.phone || '',
      email: initialData?.email || '',
    },
    mode: 'onChange',
  });

  // Watch form values for controlled components
  const cuisine = watch('cuisine');
  const priceRange = watch('priceRange');
  const address = watch('address');
  const location = watch('location');

  // Handle cuisine change
  const handleCuisineChange = useCallback(
    (value: string[]) => {
      setValue('cuisine', value, { shouldValidate: true, shouldDirty: true });
    },
    [setValue]
  );

  // Handle price range change
  const handlePriceRangeChange = useCallback(
    (value: number) => {
      setValue('priceRange', value, { shouldValidate: true, shouldDirty: true });
    },
    [setValue]
  );

  // Handle location change from geocoding
  const handleLocationChange = useCallback(
    (newLocation: { lat: number; lng: number }) => {
      setValue('location', newLocation, { shouldValidate: true, shouldDirty: true });
    },
    [setValue]
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Restaurant Name & Description */}
      <Card>
        <CardHeader>
          <CardTitle>Restaurant Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="name">Restaurant Name *</Label>
            <Input
              id="name"
              {...register('name')}
              placeholder="e.g., The Golden Fork"
              className={errors.name ? 'border-red-500' : ''}
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-500">{errors.name.message}</p>
            )}
            <p className="mt-1 text-xs text-gray-500">
              {watch('name')?.length || 0}/100 characters
            </p>
          </div>

          <div>
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              {...register('description')}
              placeholder="Describe your restaurant, atmosphere, and what makes it special..."
              rows={4}
              className={errors.description ? 'border-red-500' : ''}
            />
            {errors.description && (
              <p className="mt-1 text-sm text-red-500">{errors.description.message}</p>
            )}
            <p className="mt-1 text-xs text-gray-500">
              {watch('description')?.length || 0}/2000 characters
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Cuisine & Price Range */}
      <Card>
        <CardHeader>
          <CardTitle>Cuisine & Pricing</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Cuisine Types *</Label>
            <CuisineMultiSelect
              value={cuisine}
              onChange={handleCuisineChange}
              error={errors.cuisine?.message}
            />
          </div>

          <div>
            <Label>Price Range *</Label>
            <PriceRangeSelector
              value={priceRange}
              onChange={handlePriceRangeChange}
              error={errors.priceRange?.message}
            />
          </div>
        </CardContent>
      </Card>

      {/* Address & Location */}
      <Card>
        <CardHeader>
          <CardTitle>Location</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Label htmlFor="street">Street Address *</Label>
              <Input
                id="street"
                {...register('address.street')}
                placeholder="123 Main Street"
                className={errors.address?.street ? 'border-red-500' : ''}
              />
              {errors.address?.street && (
                <p className="mt-1 text-sm text-red-500">{errors.address.street.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="city">City *</Label>
              <Input
                id="city"
                {...register('address.city')}
                placeholder="San Francisco"
                className={errors.address?.city ? 'border-red-500' : ''}
              />
              {errors.address?.city && (
                <p className="mt-1 text-sm text-red-500">{errors.address.city.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="state">State *</Label>
              <Input
                id="state"
                {...register('address.state')}
                placeholder="CA"
                className={errors.address?.state ? 'border-red-500' : ''}
              />
              {errors.address?.state && (
                <p className="mt-1 text-sm text-red-500">{errors.address.state.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="postalCode">Postal Code *</Label>
              <Input
                id="postalCode"
                {...register('address.postalCode')}
                placeholder="94102"
                className={errors.address?.postalCode ? 'border-red-500' : ''}
              />
              {errors.address?.postalCode && (
                <p className="mt-1 text-sm text-red-500">{errors.address.postalCode.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="country">Country *</Label>
              <Input
                id="country"
                {...register('address.country')}
                placeholder="US"
                className={errors.address?.country ? 'border-red-500' : ''}
              />
              {errors.address?.country && (
                <p className="mt-1 text-sm text-red-500">{errors.address.country.message}</p>
              )}
            </div>
          </div>

          {/* Map Preview */}
          <LocationMapPreview
            address={address}
            location={location.lat !== 0 ? location : null}
            onLocationChange={handleLocationChange}
          />

          {/* Hidden timezone field */}
          <input type="hidden" {...register('timezone')} />
        </CardContent>
      </Card>

      {/* Contact Information */}
      <Card>
        <CardHeader>
          <CardTitle>Contact Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="phone">Phone Number *</Label>
              <Input
                id="phone"
                {...register('phone')}
                placeholder="+14155551234"
                className={errors.phone ? 'border-red-500' : ''}
              />
              {errors.phone && (
                <p className="mt-1 text-sm text-red-500">{errors.phone.message}</p>
              )}
              <p className="mt-1 text-xs text-gray-500">
                Use E.164 format (e.g., +14155551234)
              </p>
            </div>

            <div>
              <Label htmlFor="email">Email Address *</Label>
              <Input
                id="email"
                type="email"
                {...register('email')}
                placeholder="contact@restaurant.com"
                className={errors.email ? 'border-red-500' : ''}
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-500">{errors.email.message}</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Form Actions */}
      <div className="flex items-center justify-between pt-4 border-t">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
        >
          Cancel
        </Button>

        <Button
          type="submit"
          disabled={!isValid || isLoading}
        >
          {isLoading ? 'Saving...' : 'Save & Continue'}
        </Button>
      </div>
    </form>
  );
}

