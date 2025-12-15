export { useGeolocation } from './useGeolocation';
export type { GeoCoordinates, GeolocationState, UseGeolocationOptions } from './useGeolocation';

export { useViewPreference } from './useViewPreference';
export type { ViewMode } from './useViewPreference';

export { useFavorites } from './useFavorites';

export { useSwipe } from './useSwipe';

export { useRestaurantSearch, restaurantSearchKeys } from './useRestaurantSearch';
export type { SearchFilters, RestaurantSearchResult } from './useRestaurantSearch';

export { useDiscoveryFilters } from './useDiscoveryFilters';
export type { DiscoveryFilters, LocationData } from './useDiscoveryFilters';

export { useCreateReservation } from './useCreateReservation';
export type {
  CreateReservationState,
  UseCreateReservationReturn,
} from './useCreateReservation';

export { useAvailability, getAvailabilityErrorMessage } from './useAvailability';
export type {
  AvailabilityResponse,
  UseAvailabilityOptions,
} from './useAvailability';

export { useBookingModal } from './useBookingModal';
export type {
  BookingModalRestaurant,
  UseBookingModalReturn,
} from './useBookingModal';

export { useDebouncedValue } from './useDebouncedValue';

export { useBookingAnalytics } from './useBookingAnalytics';
export type {
  UseBookingAnalyticsOptions,
  UseBookingAnalyticsReturn,
} from './useBookingAnalytics';

// Re-export API types for consumer convenience
export type {
  CreateReservationInput,
  ReservationResponse,
  AlternativeSlot,
  GuestInfo,
} from '@/lib/api/reservation';
