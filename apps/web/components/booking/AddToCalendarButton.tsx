'use client';

import { Calendar, ChevronDown, ExternalLink } from 'lucide-react';
import { useState, useCallback, useRef, useEffect, KeyboardEvent, forwardRef } from 'react';

import { Button } from '@/components/ui/button';
import {
  createCalendarEvent,
  addToCalendar,
  type CalendarProvider,
  type ReservationCalendarData,
} from '@/lib/calendar-export';
import { cn } from '@/lib/utils';

/**
 * Calendar provider options - defined outside component to avoid recreation on every render (ISSUE #4 fix)
 */
const CALENDAR_PROVIDERS: { id: CalendarProvider; label: string; icon: typeof Calendar }[] = [
  { id: 'google', label: 'Google Calendar', icon: ExternalLink },
  { id: 'apple', label: 'Apple Calendar', icon: Calendar },
  { id: 'outlook', label: 'Outlook', icon: Calendar },
];

/**
 * Restaurant address structure for AddToCalendarButton
 */
interface RestaurantAddress {
  street: string;
  city: string;
  state: string;
  postalCode: string;
}

/**
 * Common requests structure for calendar (Story 4.11)
 */
interface CalendarCommonRequests {
  highChair?: boolean;
  wheelchairAccessible?: boolean;
  celebration?: {
    type: 'birthday' | 'anniversary' | 'engagement' | 'other';
    details?: string;
  };
  dietaryRestrictions?: {
    vegetarian?: boolean;
    vegan?: boolean;
    glutenFree?: boolean;
    nutAllergy?: boolean;
    other?: string;
  };
}

/**
 * Reservation data for calendar export
 */
export interface AddToCalendarReservation {
  confirmationCode: string;
  restaurant: {
    name: string;
    address?: RestaurantAddress;
    phone?: string;
  };
  slotStart: string;
  slotEnd: string;
  partySize: number;
  guestName?: string;
  specialRequests?: string;
  /** Common/quick-select requests (Story 4.11) */
  commonRequests?: CalendarCommonRequests | null;
}

/**
 * Props for AddToCalendarButton component
 */
export interface AddToCalendarButtonProps {
  /** Reservation data for calendar event */
  reservation: AddToCalendarReservation;
  /** Optional custom trigger element */
  trigger?: React.ReactNode;
  /** Size variant */
  size?: 'sm' | 'default' | 'lg';
  /** Additional className for the button */
  className?: string;
  /** Callback when calendar export succeeds */
  onSuccess?: (provider: CalendarProvider) => void;
  /** Callback when calendar export fails */
  onError?: (error: string) => void;
}

/**
 * Format address to single line string
 */
function formatAddress(address?: RestaurantAddress): string {
  if (!address) return '';
  return `${address.street}, ${address.city}, ${address.state} ${address.postalCode}`;
}

/**
 * AddToCalendarButton Component (Story 4.10)
 *
 * A reusable button component for adding reservations to calendar applications.
 * Supports Google Calendar (opens in new tab) and Apple/Outlook (ICS download).
 *
 * Features:
 * - Dropdown menu with 3 calendar options (AC1)
 * - Full keyboard navigation (AC6)
 * - Proper ARIA attributes for accessibility (AC6)
 * - Error handling with callbacks (AC7)
 * - Customizable size and trigger
 *
 * @example
 * ```tsx
 * <AddToCalendarButton
 *   reservation={reservationData}
 *   size="default"
 *   onSuccess={(provider) => console.log(`Added to ${provider}`)}
 * />
 * ```
 */
export function AddToCalendarButton({
  reservation,
  trigger,
  size = 'default',
  className,
  onSuccess,
  onError,
}: AddToCalendarButtonProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuItemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
        setFocusedIndex(0);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus menu item when menu opens or focus changes
  useEffect(() => {
    if (showMenu && menuItemRefs.current[focusedIndex]) {
      menuItemRefs.current[focusedIndex]?.focus();
    }
  }, [showMenu, focusedIndex]);

  // Return focus to trigger when menu closes (ISSUE #3 fix)
  const closeMenuAndReturnFocus = useCallback(() => {
    setShowMenu(false);
    setFocusedIndex(0);
    // Return focus to trigger button
    triggerRef.current?.focus();
  }, []);

  // Handle calendar export
  const handleAddToCalendar = useCallback(
    (provider: CalendarProvider) => {
      const address = formatAddress(reservation.restaurant.address);

      const calendarData: ReservationCalendarData = {
        restaurantName: reservation.restaurant.name,
        address: address || 'Address not available',
        phone: reservation.restaurant.phone || '',
        confirmationCode: reservation.confirmationCode,
        slotStart: reservation.slotStart,
        slotEnd: reservation.slotEnd,
        partySize: reservation.partySize,
        guestName: reservation.guestName || 'Guest',
        specialRequests: reservation.specialRequests,
        commonRequests: reservation.commonRequests, // Story 4.11
      };

      const event = createCalendarEvent(calendarData);
      const result = addToCalendar(event, provider);

      if (result.success) {
        setError(null);
        onSuccess?.(provider);
      } else if (result.error) {
        setError(result.error);
        onError?.(result.error);
        // Clear error after 3 seconds
        setTimeout(() => setError(null), 3000);
      }

      setShowMenu(false);
      setFocusedIndex(0);
    },
    [reservation, onSuccess, onError]
  );

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          setFocusedIndex((prev) => (prev + 1) % CALENDAR_PROVIDERS.length);
          break;
        case 'ArrowUp':
          event.preventDefault();
          setFocusedIndex((prev) => (prev - 1 + CALENDAR_PROVIDERS.length) % CALENDAR_PROVIDERS.length);
          break;
        case 'Escape':
          event.preventDefault();
          closeMenuAndReturnFocus();
          break;
        case 'Enter':
        case ' ':
          event.preventDefault();
          handleAddToCalendar(CALENDAR_PROVIDERS[focusedIndex].id);
          break;
        case 'Tab':
          setShowMenu(false);
          setFocusedIndex(0);
          break;
      }
    },
    [focusedIndex, handleAddToCalendar, closeMenuAndReturnFocus]
  );

  // Toggle menu
  const toggleMenu = useCallback(() => {
    setShowMenu((prev) => !prev);
    setFocusedIndex(0);
  }, []);

  // Button size classes
  const sizeClasses = {
    sm: 'h-8 text-sm px-3',
    default: 'h-10 px-4',
    lg: 'h-12 text-lg px-6',
  };

  return (
    <div className={cn('relative', className)} ref={menuRef}>
      {/* Error display */}
      {error && (
        <div
          className="absolute -top-12 left-0 right-0 rounded-lg bg-red-50 p-2 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-400"
          role="alert"
        >
          {error}
        </div>
      )}

      {/* Trigger button */}
      {trigger ? (
        <div
          onClick={toggleMenu}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && toggleMenu()}
          aria-expanded={showMenu}
          aria-haspopup="menu"
          aria-label="Add to Calendar"
        >
          {trigger}
        </div>
      ) : (
        <Button
          ref={triggerRef}
          variant="outline"
          className={cn('w-full justify-between', sizeClasses[size])}
          onClick={toggleMenu}
          aria-expanded={showMenu}
          aria-haspopup="menu"
          aria-label="Add to Calendar"
        >
          <span className="flex items-center gap-2">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            Add to Calendar
          </span>
          <ChevronDown
            className={cn('h-4 w-4 transition-transform', showMenu && 'rotate-180')}
            aria-hidden="true"
          />
        </Button>
      )}

      {/* Dropdown menu */}
      {showMenu && (
        <div
          className="absolute top-full z-10 mt-1 w-full min-w-[200px] rounded-lg border bg-white py-1 shadow-lg dark:border-gray-700 dark:bg-gray-800"
          role="menu"
          aria-label="Calendar options"
          onKeyDown={handleKeyDown}
        >
          {CALENDAR_PROVIDERS.map((provider, index) => {
            const Icon = provider.icon;
            return (
              <button
                key={provider.id}
                ref={(el) => {
                  menuItemRefs.current[index] = el;
                }}
                className={cn(
                  'flex w-full items-center gap-2 px-4 py-2 text-left text-sm',
                  'hover:bg-gray-100 dark:hover:bg-gray-700',
                  'focus:bg-gray-100 focus:outline-none dark:focus:bg-gray-700',
                  focusedIndex === index && 'bg-gray-100 dark:bg-gray-700'
                )}
                onClick={() => handleAddToCalendar(provider.id)}
                role="menuitem"
                tabIndex={focusedIndex === index ? 0 : -1}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {provider.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default AddToCalendarButton;
