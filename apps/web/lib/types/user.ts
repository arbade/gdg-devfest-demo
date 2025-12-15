/**
 * User types for the web application
 * Based on packages/shared-types/src/user.ts
 */

/**
 * Price range (1-4)
 */
export type PriceRange = 1 | 2 | 3 | 4;

/**
 * Notification preferences
 */
export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
}

/**
 * User preferences
 */
export interface UserPreferences {
  cuisine: string[];
  priceRange: PriceRange;
  notifications: NotificationPreferences;
}

/**
 * User profile (for authenticated user responses)
 */
export interface UserProfile {
  id: string;
  email: string;
  phone: string | null;
  name: string;
  avatarUrl: string | null;
  preferences: UserPreferences;
  emailVerifiedAt: Date | null;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Update user profile request
 */
export interface UpdateUserDto {
  name?: string;
  phone?: string;
}

/**
 * Update user preferences request
 */
export interface UpdatePreferencesDto {
  cuisine?: string[];
  priceRange?: PriceRange;
  notifications?: Partial<NotificationPreferences>;
}

/**
 * Available cuisine options for preferences
 */
export const CUISINE_OPTIONS = [
  'Italian',
  'Japanese',
  'Chinese',
  'Mexican',
  'Indian',
  'Thai',
  'French',
  'Mediterranean',
  'American',
  'Korean',
  'Vietnamese',
  'Greek',
  'Spanish',
  'Middle Eastern',
] as const;

/**
 * Price range labels for display
 */
export const PRICE_RANGE_LABELS: Record<PriceRange, { symbol: string; label: string }> = {
  1: { symbol: '$', label: 'Budget-friendly' },
  2: { symbol: '$$', label: 'Moderate' },
  3: { symbol: '$$$', label: 'Upscale' },
  4: { symbol: '$$$$', label: 'Fine dining' },
};

/**
 * Default user preferences
 */
export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  cuisine: [],
  priceRange: 2,
  notifications: {
    email: true,
    sms: false,
    push: true,
  },
};
