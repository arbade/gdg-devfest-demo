/**
 * User-related type definitions
 * @module @repo/shared-types/user
 */

import { BaseEntity, PriceRange, SoftDeletable, UUID } from './common';

/**
 * User roles in the system
 */
export enum UserRole {
  /** Unauthenticated user */
  GUEST = 'guest',
  /** Registered diner */
  USER = 'user',
  /** Restaurant host/staff */
  STAFF = 'staff',
  /** Restaurant manager */
  MANAGER = 'manager',
  /** Platform administrator */
  ADMIN = 'admin',
  /** Super administrator */
  SUPER_ADMIN = 'super_admin',
}

/**
 * Notification preferences
 */
export interface NotificationPreferences {
  /** Email notifications enabled */
  email: boolean;
  /** SMS notifications enabled */
  sms: boolean;
  /** Push notifications enabled */
  push: boolean;
}

/**
 * User preferences
 */
export interface UserPreferences {
  /** Preferred cuisine types */
  cuisine: string[];
  /** Preferred price range */
  priceRange: PriceRange;
  /** Notification settings */
  notifications: NotificationPreferences;
}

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

/**
 * User entity (API-safe version without sensitive fields)
 * @description This is the user type safe for API responses.
 * For database operations, use DbUser which includes passwordHash.
 */
export interface User extends BaseEntity, SoftDeletable {
  /** Email address (unique) */
  email: string;
  /** Phone number */
  phone: string | null;
  /** Display name */
  name: string;
  /** Avatar URL */
  avatarUrl: string | null;
  /** User preferences */
  preferences: UserPreferences;
  /** Email verification timestamp */
  emailVerifiedAt: Date | null;
  /** User role in the system */
  role: UserRole;
}

/**
 * Database User entity (includes sensitive fields)
 * @description Only use this type in backend services for database operations.
 * NEVER expose passwordHash in API responses.
 */
export interface DbUser extends User {
  /** Hashed password (null for OAuth users) */
  passwordHash: string | null;
}

/**
 * User without sensitive fields (for public responses)
 */
export interface PublicUser {
  id: UUID;
  name: string;
  avatarUrl: string | null;
}

/**
 * User profile (for authenticated user responses)
 * @description Excludes soft-delete field for cleaner API responses
 */
export interface UserProfile extends Omit<User, 'deletedAt'> {}

/**
 * User registration request
 */
export interface RegisterUserDto {
  /** Email address */
  email: string;
  /** Password */
  password: string;
  /** Display name */
  name: string;
  /** Phone number (optional) */
  phone?: string;
}

/**
 * User login request
 */
export interface LoginUserDto {
  /** Email address */
  email: string;
  /** Password */
  password: string;
}

/**
 * Authentication tokens
 */
export interface AuthTokens {
  /** JWT access token */
  accessToken: string;
  /** Refresh token */
  refreshToken: string;
  /** Access token expiration (seconds) */
  expiresIn: number;
}

/**
 * Authentication response
 */
export interface AuthResponse {
  /** User profile */
  user: UserProfile;
  /** Authentication tokens */
  tokens: AuthTokens;
}

/**
 * Update user profile request
 */
export interface UpdateUserDto {
  /** Display name */
  name?: string;
  /** Phone number */
  phone?: string;
  /** Avatar URL */
  avatarUrl?: string;
}

/**
 * Update user preferences request
 */
export interface UpdatePreferencesDto {
  /** Preferred cuisine types */
  cuisine?: string[];
  /** Preferred price range */
  priceRange?: PriceRange;
  /** Notification settings */
  notifications?: Partial<NotificationPreferences>;
}

/**
 * Password change request
 */
export interface ChangePasswordDto {
  /** Current password */
  currentPassword: string;
  /** New password */
  newPassword: string;
}

/**
 * Password reset request
 */
export interface RequestPasswordResetDto {
  /** Email address */
  email: string;
}

/**
 * Password reset completion
 */
export interface ResetPasswordDto {
  /** Reset token */
  token: string;
  /** New password */
  newPassword: string;
}

// ============================================================================
// Guest Token Types (Story 2.12)
// ============================================================================

/**
 * Guest token payload structure
 * Represents the decoded JWT payload for guest tokens
 */
export interface GuestTokenPayload {
  /** Subject type - always 'guest' for guest tokens */
  sub: 'guest';
  /** Guest email address */
  email: string;
  /** Guest name */
  name: string;
  /** Reservation UUID */
  reservationId: string;
  /** Issued at timestamp (seconds since epoch) */
  iat: number;
  /** Expiration timestamp (seconds since epoch) */
  exp: number;
}

/**
 * Request to generate a guest token
 */
export interface GenerateGuestTokenRequest {
  /** Guest email address */
  guestEmail: string;
  /** Guest name */
  guestName: string;
  /** Reservation ID */
  reservationId: string;
}

/**
 * Response from guest token generation
 */
export interface GenerateGuestTokenResponse {
  /** Signed JWT guest token */
  token: string;
  /** Token expiration timestamp (ISO 8601) */
  expiresAt: string;
}

/**
 * Response from guest token validation
 */
export interface ValidateGuestTokenResponse {
  /** Whether the token is valid */
  valid: boolean;
  /** Decoded token payload (only present if valid) */
  payload?: {
    email: string;
    name: string;
    reservationId: string;
    expiresAt: string;
  };
}

/**
 * Guest token error codes
 */
export type GuestTokenErrorCode =
  | 'GUEST_TOKEN_EXPIRED'
  | 'GUEST_TOKEN_INVALID'
  | 'GUEST_TOKEN_MALFORMED';
