'use client';

import { useState, useCallback } from 'react';

/**
 * Restaurant info needed to open booking modal
 */
export interface BookingModalRestaurant {
  id: string;
  name: string;
}

/**
 * Booking modal state and controls
 */
export interface UseBookingModalReturn {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Currently selected restaurant (null if modal closed) */
  restaurant: BookingModalRestaurant | null;
  /** Open the booking modal for a restaurant */
  openBooking: (restaurant: BookingModalRestaurant) => void;
  /** Close the booking modal */
  closeBooking: () => void;
}

/**
 * useBookingModal Hook
 *
 * Manages the state of the booking modal from any component.
 *
 * @example
 * ```tsx
 * const { isOpen, restaurant, openBooking, closeBooking } = useBookingModal();
 *
 * // In a restaurant card:
 * <Button onClick={() => openBooking({ id: '123', name: 'Bella Italia' })}>
 *   Book Now
 * </Button>
 *
 * // In the layout:
 * {restaurant && (
 *   <SlotSelectionModal
 *     restaurantId={restaurant.id}
 *     restaurantName={restaurant.name}
 *     isOpen={isOpen}
 *     onClose={closeBooking}
 *   />
 * )}
 * ```
 */
export function useBookingModal(): UseBookingModalReturn {
  const [isOpen, setIsOpen] = useState(false);
  const [restaurant, setRestaurant] = useState<BookingModalRestaurant | null>(null);

  const openBooking = useCallback((restaurantInfo: BookingModalRestaurant) => {
    setRestaurant(restaurantInfo);
    setIsOpen(true);
  }, []);

  const closeBooking = useCallback(() => {
    setIsOpen(false);
    // Clear restaurant after animation completes
    setTimeout(() => setRestaurant(null), 300);
  }, []);

  return {
    isOpen,
    restaurant,
    openBooking,
    closeBooking,
  };
}
