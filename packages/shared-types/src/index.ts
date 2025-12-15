/**
 * Shared TypeScript types for the Restaurant Reservation Platform
 *
 * @module @repo/shared-types
 * @description
 * This package provides shared type definitions used across the entire platform,
 * including frontend, backend services, and shared libraries.
 *
 * @example
 * ```typescript
 * import {
 *   User,
 *   Restaurant,
 *   Reservation,
 *   ReservationStatus,
 *   ApiResponse,
 *   ErrorCode,
 * } from '@repo/shared-types';
 * ```
 */

// =============================================================================
// Common Types
// =============================================================================

export {
  // Type aliases
  type UUID,
  type ISODateString,
  type PriceRange,
  type SortDirection,
  // Interfaces
  type BaseEntity,
  type SoftDeletable,
  type GeoLocation,
  type Address,
  type TimeRange,
  type PaginationParams,
  type PaginationMeta,
  type SortParams,
  // Enums
  DayOfWeek,
} from './common';

// =============================================================================
// User Types
// =============================================================================

export {
  // Enums
  UserRole,
  // Interfaces
  type NotificationPreferences,
  type UserPreferences,
  type User,
  type DbUser,
  type PublicUser,
  type UserProfile,
  // DTOs
  type RegisterUserDto,
  type LoginUserDto,
  type AuthTokens,
  type AuthResponse,
  type UpdateUserDto,
  type UpdatePreferencesDto,
  type ChangePasswordDto,
  type RequestPasswordResetDto,
  type ResetPasswordDto,
  // Constants
  DEFAULT_USER_PREFERENCES,
} from './user';

// =============================================================================
// Restaurant Types
// =============================================================================

export {
  // Enums
  RestaurantStatus,
  TableStatus,
  // Interfaces
  type DayOperatingHours,
  type OperatingHours,
  type RestaurantSettings,
  type Restaurant,
  type RestaurantSummary,
  type TableLocation,
  type Table,
  // DTOs
  type CreateRestaurantDto,
  type UpdateRestaurantDto,
  type CreateTableDto,
  type UpdateTableDto,
  type RestaurantSearchFilters,
  // Constants
  DEFAULT_RESTAURANT_SETTINGS,
} from './restaurant';

// =============================================================================
// Reservation Types
// =============================================================================

export {
  // Enums
  ReservationStatus,
  ReservationSource,
  // Common Requests Types (Story 4.11)
  type CelebrationType,
  type CelebrationDetails,
  type DietaryRestrictions,
  type CommonRequests,
  // Interfaces
  type GuestInfo,
  type TimeSlot,
  type Slot,
  type Reservation,
  type ReservationSummary,
  type WaitlistEntry,
  // DTOs
  type CreateReservationDto,
  type CreateGuestReservationDto,
  type UpdateReservationDto,
  type CancelReservationDto,
  type ConfirmReservationDto,
  type SeatGuestDto,
  type CheckAvailabilityDto,
  type AvailabilityResponse,
  type HoldSlotDto,
  type HoldSlotResponse,
  type ReservationFilters,
} from './reservation';

// =============================================================================
// API Types
// =============================================================================

export {
  // Enums
  WSMessageType,
  // Interfaces
  type ApiErrorDetail,
  type ApiError,
  type ApiSuccessResponse,
  type ApiFailureResponse,
  type ApiResponse,
  type PaginatedResponse,
  type HealthCheckResponse,
  type ApiRequestOptions,
  type WSMessage,
  type WSSubscribeRequest,
  type BatchOperationResult,
  // Type aliases
  type HttpMethod,
} from './api';

// =============================================================================
// Error Types
// =============================================================================

export {
  // Enums
  ErrorCode,
  // Constants
  ERROR_HTTP_STATUS,
  ERROR_MESSAGES,
  // Interfaces
  type ValidationErrorDetail,
  type ValidationErrorResponse,
  // Functions
  isValidationError,
  getHttpStatus,
  getErrorMessage,
} from './errors';

// =============================================================================
// Favorite Types
// =============================================================================

export {
  // Interfaces
  type UserFavorite,
  type UserFavoriteWithRestaurant,
  type AddFavoriteResponse,
  type ListFavoritesResponse,
  type FavoritesPaginationDto,
} from './favorite';

// =============================================================================
// Notification Types
// =============================================================================

export {
  // Enums
  NotificationType,
  NotificationChannel,
  NotificationStatus,
  // Interfaces
  type NotificationContent,
  type Notification,
  type NotificationSummary,
  // DTOs
  type CreateNotificationDto,
  type UpdateNotificationStatusDto,
  type NotificationFilters,
  // Kafka Events
  type ReservationCreatedEvent,
  type ReservationCancelledEvent,
  type NotificationStatusChangedEvent,
  // Constants
  NOTIFICATION_RETRY_DELAYS,
  MAX_NOTIFICATION_RETRIES,
  NOTIFICATION_KAFKA_TOPICS,
} from './notification';

// =============================================================================
// Waitlist Types
// =============================================================================

export {
  // Enums
  WaitlistStatus,
  // Interfaces
  type WaitlistEntryDto,
  type CreateWaitlistEntryDto,
  type UpdateWaitlistEntryDto,
  type SeatFromWaitlistDto,
  type SeatFromWaitlistResponse,
  type WaitlistSummary,
} from './waitlist';
