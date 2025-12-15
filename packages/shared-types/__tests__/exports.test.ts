/**
 * Tests to verify all exports from @repo/shared-types work correctly
 */

import {
  // Common types
  DayOfWeek,
  type UUID,
  type ISODateString,
  type PriceRange,
  type SortDirection,
  type BaseEntity,
  type SoftDeletable,
  type GeoLocation,
  type Address,
  type TimeRange,
  type PaginationParams,
  type PaginationMeta,
  type SortParams,

  // User types
  UserRole,
  type NotificationPreferences,
  type UserPreferences,
  type User,
  type DbUser,
  type PublicUser,
  type UserProfile,
  type RegisterUserDto,
  type LoginUserDto,
  type AuthTokens,
  type AuthResponse,
  type UpdateUserDto,
  type UpdatePreferencesDto,
  type ChangePasswordDto,
  type RequestPasswordResetDto,
  type ResetPasswordDto,
  DEFAULT_USER_PREFERENCES,

  // Restaurant types
  RestaurantStatus,
  TableStatus,
  type DayOperatingHours,
  type OperatingHours,
  type RestaurantSettings,
  type Restaurant,
  type RestaurantSummary,
  type TableLocation,
  type Table,
  type CreateRestaurantDto,
  type UpdateRestaurantDto,
  type CreateTableDto,
  type UpdateTableDto,
  type RestaurantSearchFilters,
  DEFAULT_RESTAURANT_SETTINGS,

  // Reservation types
  ReservationStatus,
  ReservationSource,
  type GuestInfo,
  type TimeSlot,
  type Slot,
  type Reservation,
  type ReservationSummary,
  type WaitlistEntry,
  type CreateReservationDto,
  type UpdateReservationDto,
  type CancelReservationDto,
  type ConfirmReservationDto,
  type SeatGuestDto,
  type CheckAvailabilityDto,
  type AvailabilityResponse,
  type HoldSlotDto,
  type HoldSlotResponse,
  type ReservationFilters,

  // API types
  WSMessageType,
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
  type HttpMethod,

  // Error types
  ErrorCode,
  ERROR_HTTP_STATUS,
  ERROR_MESSAGES,
  type ValidationErrorDetail,
  type ValidationErrorResponse,
  isValidationError,
  getHttpStatus,
  getErrorMessage,
} from '../src';

describe('@repo/shared-types exports', () => {
  describe('Common types', () => {
    it('exports DayOfWeek enum', () => {
      expect(DayOfWeek.MONDAY).toBe(1);
      expect(DayOfWeek.SUNDAY).toBe(0);
      expect(DayOfWeek.SATURDAY).toBe(6);
    });

    it('exports type aliases', () => {
      // Type-level tests - these verify the types compile correctly
      const uuid: UUID = '123e4567-e89b-12d3-a456-426614174000';
      const isoDate: ISODateString = '2025-12-04T12:00:00Z';
      const priceRange: PriceRange = 3;
      const sortDir: SortDirection = 'asc';

      expect(uuid).toBeDefined();
      expect(isoDate).toBeDefined();
      expect(priceRange).toBe(3);
      expect(sortDir).toBe('asc');
    });
  });

  describe('User types', () => {
    it('exports UserRole enum with 6 roles', () => {
      expect(Object.keys(UserRole)).toHaveLength(6);
      expect(UserRole.GUEST).toBe('guest');
      expect(UserRole.USER).toBe('user');
      expect(UserRole.STAFF).toBe('staff');
      expect(UserRole.MANAGER).toBe('manager');
      expect(UserRole.ADMIN).toBe('admin');
      expect(UserRole.SUPER_ADMIN).toBe('super_admin');
    });

    it('exports DEFAULT_USER_PREFERENCES', () => {
      expect(DEFAULT_USER_PREFERENCES).toEqual({
        cuisine: [],
        priceRange: 2,
        notifications: {
          email: true,
          sms: false,
          push: true,
        },
      });
    });

    it('User type includes role field', () => {
      const user: User = {
        id: '123',
        email: 'test@example.com',
        phone: null,
        name: 'Test User',
        avatarUrl: null,
        preferences: DEFAULT_USER_PREFERENCES,
        emailVerifiedAt: null,
        role: UserRole.USER,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };
      expect(user.role).toBe(UserRole.USER);
    });

    it('DbUser type includes passwordHash', () => {
      const dbUser: DbUser = {
        id: '123',
        email: 'test@example.com',
        phone: null,
        name: 'Test User',
        avatarUrl: null,
        preferences: DEFAULT_USER_PREFERENCES,
        emailVerifiedAt: null,
        role: UserRole.USER,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        passwordHash: 'hashed_password_here',
      };
      expect(dbUser.passwordHash).toBe('hashed_password_here');
    });
  });

  describe('Restaurant types', () => {
    it('exports RestaurantStatus enum', () => {
      expect(RestaurantStatus.ACTIVE).toBe('active');
      expect(RestaurantStatus.CLOSED).toBe('closed');
    });

    it('exports TableStatus enum', () => {
      expect(TableStatus.AVAILABLE).toBe('available');
      expect(TableStatus.OCCUPIED).toBe('occupied');
    });

    it('exports DEFAULT_RESTAURANT_SETTINGS', () => {
      expect(DEFAULT_RESTAURANT_SETTINGS.minPartySize).toBe(1);
      expect(DEFAULT_RESTAURANT_SETTINGS.maxPartySize).toBe(10);
      expect(DEFAULT_RESTAURANT_SETTINGS.defaultDuration).toBe(90);
    });

    it('OperatingHours is an array of DayOperatingHours', () => {
      const hours: OperatingHours = [
        { day: DayOfWeek.MONDAY, isOpen: true, hours: [{ open: '09:00', close: '17:00' }] },
      ];
      expect(hours).toHaveLength(1);
      expect(hours[0].day).toBe(DayOfWeek.MONDAY);
    });
  });

  describe('Reservation types', () => {
    it('exports ReservationStatus enum with 6 statuses', () => {
      expect(Object.keys(ReservationStatus)).toHaveLength(6);
      expect(ReservationStatus.PENDING).toBe('pending');
      expect(ReservationStatus.CONFIRMED).toBe('confirmed');
      expect(ReservationStatus.CANCELLED).toBe('cancelled');
    });

    it('exports ReservationSource enum', () => {
      expect(ReservationSource.WEB).toBe('web');
      expect(ReservationSource.PHONE).toBe('phone');
    });

    it('Slot is an alias for TimeSlot', () => {
      const slot: Slot = {
        startTime: new Date(),
        endTime: new Date(),
        availableTables: 5,
        isAvailable: true,
      };
      const timeSlot: TimeSlot = slot;
      expect(timeSlot.isAvailable).toBe(true);
    });
  });

  describe('API types', () => {
    it('exports WSMessageType enum', () => {
      expect(WSMessageType.CONNECTED).toBe('connected');
      expect(WSMessageType.RESERVATION_CREATED).toBe('reservation_created');
    });

    it('ApiResponse can be success or failure', () => {
      const success: ApiResponse<{ id: string }> = {
        success: true,
        data: { id: '123' },
      };

      const failure: ApiResponse<{ id: string }> = {
        success: false,
        error: {
          code: 'ERR_1000',
          message: 'Error',
          timestamp: new Date().toISOString(),
          path: '/test',
        },
      };

      expect(success.success).toBe(true);
      expect(failure.success).toBe(false);
    });
  });

  describe('Error types', () => {
    it('exports ErrorCode enum with 40+ codes', () => {
      expect(Object.keys(ErrorCode).length).toBeGreaterThanOrEqual(40);
      expect(ErrorCode.UNKNOWN_ERROR).toBe('ERR_1000');
      expect(ErrorCode.UNAUTHORIZED).toBe('ERR_2000');
    });

    it('exports ERROR_HTTP_STATUS mapping', () => {
      expect(ERROR_HTTP_STATUS[ErrorCode.UNAUTHORIZED]).toBe(401);
      expect(ERROR_HTTP_STATUS[ErrorCode.NOT_FOUND]).toBe(404);
      expect(ERROR_HTTP_STATUS[ErrorCode.VALIDATION_ERROR]).toBe(400);
    });

    it('exports ERROR_MESSAGES mapping', () => {
      expect(ERROR_MESSAGES[ErrorCode.UNAUTHORIZED]).toBe('Authentication required');
      expect(ERROR_MESSAGES[ErrorCode.NOT_FOUND]).toBe('Resource not found');
    });

    it('isValidationError type guard works', () => {
      const validationError: ValidationErrorResponse = {
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Validation failed',
        errors: [],
      };

      expect(isValidationError(validationError)).toBe(true);
      expect(isValidationError({ code: 'OTHER' })).toBe(false);
      expect(isValidationError(null)).toBe(false);
    });

    it('getHttpStatus returns correct status', () => {
      expect(getHttpStatus(ErrorCode.UNAUTHORIZED)).toBe(401);
      expect(getHttpStatus(ErrorCode.NOT_FOUND)).toBe(404);
    });

    it('getErrorMessage returns correct message', () => {
      expect(getErrorMessage(ErrorCode.UNAUTHORIZED)).toBe('Authentication required');
      expect(getErrorMessage(ErrorCode.NOT_FOUND)).toBe('Resource not found');
    });
  });
});
