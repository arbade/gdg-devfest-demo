'use client';

import { format, addDays, isBefore, startOfDay } from 'date-fns';
import { CalendarIcon, AlertCircle, RefreshCw, X } from 'lucide-react';
import { useState, useCallback, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useAvailability, getAvailabilityErrorMessage } from '@/hooks/useAvailability';
import { useBookingAnalytics } from '@/hooks/useBookingAnalytics';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { ApiError, NetworkError } from '@/lib/api/auth';
import { createReservation, type CreateReservationInput, type AlternativeSlot } from '@/lib/api/reservation';
import { isNetworkError, isServerError } from '@/lib/types/booking-errors';
import { cn } from '@/lib/utils';
import type { GuestDetails } from '@/lib/validations/booking';

import { BookingConfirmation, type ConfirmationReservation } from './BookingConfirmation';
import { BookingErrorBoundary } from './errors/BookingErrorBoundary';
import { NetworkErrorAlert } from './errors/NetworkErrorAlert';
import { ServerErrorAlert } from './errors/ServerErrorAlert';
import { SlotConflictAlert } from './errors/SlotConflictAlert';
import { GuestDetailsForm } from './GuestDetailsForm';
import { PartySize } from './PartySize';
import { SlotHoldCountdown, useSlotHold } from './SlotHoldCountdown';
import { TimeSlotGrid } from './TimeSlotGrid';

/**
 * API base URL for reservation service
 */
const RESERVATION_API_BASE =
  process.env.NEXT_PUBLIC_RESERVATION_API_URL || 'http://localhost:3005';

/**
 * Slot hold API response
 */
interface HoldSlotResponse {
  holdId: string;
  expiresAt: string;
  slot: {
    startTime: string;
    endTime: string;
  };
}

/**
 * Restaurant address structure for confirmation display
 */
export interface RestaurantAddress {
  street: string;
  city: string;
  state: string;
  postalCode: string;
}

/**
 * Restaurant details for confirmation display (Story 4.8 - ISSUE 1 fix)
 */
export interface RestaurantDetails {
  address?: RestaurantAddress;
  phone?: string;
}

/**
 * Props for SlotSelectionModal
 */
export interface SlotSelectionModalProps {
  /** Restaurant ID */
  restaurantId: string;
  /** Restaurant name for display */
  restaurantName: string;
  /** Restaurant details for confirmation display (address, phone) */
  restaurantDetails?: RestaurantDetails;
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal closes */
  onClose: () => void;
  /** Callback when booking is complete with slot and guest data */
  onBookingComplete?: (data: {
    startTime: string;
    endTime: string;
    partySize: number;
    guestDetails: GuestDetails;
    holdId?: string;
  }) => void;
}

/**
 * Modal step type
 */
type ModalStep = 'slot-selection' | 'guest-details' | 'confirmation';

/**
 * SlotSelectionModal Component (Story 4.6 - Task 1)
 *
 * Main booking modal that guides users through slot selection and guest details.
 *
 * Features:
 * - Date picker (today default, 30 days max) (AC1, AC2)
 * - Party size selector (+/- buttons, 1-20 range) (AC3)
 * - Visual time slot grid (not dropdowns!) (AC4)
 * - Single slot selection with feedback (AC5)
 * - Slot hold creation on proceed (AC6)
 * - Responsive layout (full screen on mobile) (AC7)
 * - Error states with retry (AC8)
 * - Focus trap and ESC to close
 */
export function SlotSelectionModal({
  restaurantId,
  restaurantName,
  restaurantDetails,
  isOpen,
  onClose,
  onBookingComplete,
}: SlotSelectionModalProps) {
  // Current step in the flow
  const [currentStep, setCurrentStep] = useState<ModalStep>('slot-selection');

  // Booking analytics (Story 4.14)
  // Note: sessionId from analytics hook is used internally by the hook for event tracking
  const {
    trackSlotSelected: trackAnalyticsSlotSelected,
    trackCheckoutStarted,
    trackBookingCompleted,
    trackAbandoned,
    setCurrentStep: setAnalyticsStep,
  } = useBookingAnalytics({
    restaurantId,
    restaurantName,
    initialPartySize: 2,
  });

  // Booking state
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [partySize, setPartySize] = useState(2);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [selectedSlotEnd, setSelectedSlotEnd] = useState<string | null>(null);

  // API session ID for slot hold tracking (prevents seeing own held slots as held)
  // Note: This is different from the analytics session ID used for funnel tracking
  const [apiSessionId] = useState(
    () => `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
  );

  // Hold state
  const { expiresAt, isHolding, startHold, releaseHold, handleExpire } = useSlotHold();
  const [holdId, setHoldId] = useState<string | null>(null);

  // Loading/error states
  const [isHoldingSlot, setIsHoldingSlot] = useState(false);
  const [holdError, setHoldError] = useState<string | null>(null);
  const [holdErrorType, setHoldErrorType] = useState<'network' | 'server' | 'generic' | null>(null);

  // Offline detection state (Story 4.13 - AC3)
  const [isOffline, setIsOffline] = useState(false);

  // Slot conflict state (Story 4.13 - AC2)
  const [conflictAlternatives, setConflictAlternatives] = useState<AlternativeSlot[]>([]);

  // Confirmation state (Story 4.8)
  const [confirmedReservation, setConfirmedReservation] = useState<ConfirmationReservation | null>(null);
  const [isCreatingReservation, setIsCreatingReservation] = useState(false);
  const [reservationError, setReservationError] = useState<string | null>(null);

  // Preserved guest details state (Story 4.13 - AC6)
  const [preservedGuestDetails, setPreservedGuestDetails] = useState<GuestDetails | null>(null);

  // Date picker popover state
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  // Format date for API call
  const formattedDate = format(selectedDate, 'yyyy-MM-dd');

  // Debounce party size changes to prevent rapid API calls (300ms delay)
  const debouncedPartySize = useDebouncedValue(partySize, 300);

  // Track if inputs are "pending" (changed but not yet debounced)
  const isInputPending = partySize !== debouncedPartySize;

  // Fetch availability with debounced party size
  const {
    data: availability,
    isLoading: isLoadingAvailability,
    isFetching: isFetchingAvailability,
    error: availabilityError,
    refetch,
  } = useAvailability({
    restaurantId,
    date: formattedDate,
    partySize: debouncedPartySize,
    sessionId: apiSessionId,
    enabled: isOpen && currentStep === 'slot-selection',
  });

  // Combined loading state: actual loading OR input pending debounce
  const isLoadingSlots = isLoadingAvailability || isFetchingAvailability || isInputPending;

  // Date picker constraints
  const today = startOfDay(new Date());
  const maxDate = addDays(today, 30);

  // Disable dates outside range
  const isDateDisabled = useCallback(
    (date: Date) => {
      const normalizedDate = startOfDay(date);
      return isBefore(normalizedDate, today) || normalizedDate > maxDate;
    },
    [today, maxDate]
  );

  // Handle date change
  const handleDateChange = useCallback((date: Date | undefined) => {
    if (date) {
      setSelectedDate(date);
      setSelectedSlot(null);
      setSelectedSlotEnd(null);
      setHoldError(null);
      setHoldErrorType(null);
      setIsCalendarOpen(false);
    }
  }, []);

  // Handle party size change
  const handlePartySizeChange = useCallback((size: number) => {
    setPartySize(size);
    setSelectedSlot(null);
    setSelectedSlotEnd(null);
    setHoldError(null);
    setHoldErrorType(null);
  }, []);

  // Handle slot selection
  const handleSlotSelect = useCallback(
    (startTime: string) => {
      const slot = availability?.slots.find((s) => s.startTime === startTime);
      if (slot) {
        setSelectedSlot(startTime);
        setSelectedSlotEnd(slot.endTime);
        setHoldError(null);
        setHoldErrorType(null);
        setConflictAlternatives([]); // Clear conflict state on new selection

        // Story 4.14: Track slot selection (AC2)
        trackAnalyticsSlotSelected(startTime, formattedDate, partySize);
      }
    },
    [availability, trackAnalyticsSlotSelected, formattedDate, partySize]
  );

  // Handle alternative slot selection (Story 4.13 - AC2)
  const handleSelectAlternative = useCallback(
    (alternative: AlternativeSlot) => {
      setSelectedSlot(alternative.slotStart);
      setSelectedSlotEnd(alternative.slotEnd);
      setConflictAlternatives([]);
      setHoldError(null);
      setHoldErrorType(null);
      // Story 4.13 MED-3 fix: Clear preserved details when selecting new slot
      // to avoid stale data if user changes booking parameters
      setPreservedGuestDetails(null);
    },
    []
  );

  // Dismiss conflict alert
  const handleDismissConflict = useCallback(() => {
    setConflictAlternatives([]);
  }, []);

  // Dismiss hold error
  const handleDismissHoldError = useCallback(() => {
    setHoldError(null);
    setHoldErrorType(null);
  }, []);

  // Create slot hold and proceed to guest details
  const handleProceed = useCallback(async () => {
    if (!selectedSlot || !selectedSlotEnd) return;

    setIsHoldingSlot(true);
    setHoldError(null);

    try {
      const response = await fetch(`${RESERVATION_API_BASE}/api/v1/reservations/slots/hold`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          restaurantId,
          date: formattedDate,
          time: format(new Date(selectedSlot), 'HH:mm'),
          partySize,
          sessionId: apiSessionId,
        }),
      });

      const data = await response.json();

      // Handle 409 Conflict (slot taken) - Story 4.13 AC2
      if (response.status === 409) {
        const alternatives = data.alternatives || [];
        setConflictAlternatives(alternatives);
        if (alternatives.length === 0) {
          setHoldError('This time was just taken. Please choose another slot.');
          setHoldErrorType('generic');
        } else {
          setHoldError(null);
          setHoldErrorType(null);
        }
        setSelectedSlot(null);
        setSelectedSlotEnd(null);
        // Refetch availability to update slot states
        refetch();
        return;
      }

      if (!response.ok) {
        const errorMessage = data.message || data.error?.message || 'Failed to hold slot';
        throw new ApiError(data.code || 'HOLD_FAILED', errorMessage);
      }

      const holdData = data as HoldSlotResponse;
      setHoldId(holdData.holdId);
      startHold(holdData.expiresAt);
      setCurrentStep('guest-details');

      // Story 4.14: Track checkout started (AC3)
      trackCheckoutStarted(selectedSlot, partySize, holdData.holdId);
      setAnalyticsStep('guest_details');
    } catch (error) {
      // Story 4.13: Set error type for specialized error UI
      if (error instanceof NetworkError || isNetworkError(error)) {
        setHoldErrorType('network');
        setHoldError('Connection lost.');
      } else if (isServerError(error)) {
        setHoldErrorType('server');
        setHoldError('Something went wrong on our end.');
      } else if (error instanceof ApiError) {
        setHoldErrorType('generic');
        setHoldError(error.message);
      } else {
        setHoldErrorType('generic');
        setHoldError('Something went wrong. Please try again.');
      }
    } finally {
      setIsHoldingSlot(false);
    }
  }, [
    selectedSlot,
    selectedSlotEnd,
    restaurantId,
    formattedDate,
    partySize,
    apiSessionId,
    refetch,
    startHold,
    trackCheckoutStarted,
    setAnalyticsStep,
  ]);

  // Handle retry from error alerts (Story 4.13 - AC3, AC4)
  const handleErrorRetry = useCallback(() => {
    setHoldError(null);
    setHoldErrorType(null);
    // Re-attempt will happen when user clicks Continue again
  }, []);

  // Handle going back to slot selection
  const handleBack = useCallback(() => {
    setCurrentStep('slot-selection');
  }, []);

  // Handle hold expiration
  const handleHoldExpire = useCallback(() => {
    handleExpire();
    setHoldId(null);
    setCurrentStep('slot-selection');
    setSelectedSlot(null);
    setSelectedSlotEnd(null);
    refetch();
  }, [handleExpire, refetch]);

  // Handle guest details submission - creates reservation and shows confirmation (Story 4.8)
  const handleGuestDetailsSubmit = useCallback(
    async (guestDetails: GuestDetails) => {
      if (!selectedSlot || !selectedSlotEnd) return;

      // Story 4.13 AC6: Preserve form data for recovery on error
      setPreservedGuestDetails(guestDetails);
      setIsCreatingReservation(true);
      setReservationError(null);

      try {
        // Build reservation input
        const input: CreateReservationInput = {
          restaurantId,
          slotStart: selectedSlot,
          partySize,
          guestInfo: {
            name: guestDetails.name,
            email: guestDetails.email,
            phone: guestDetails.phone,
          },
          specialRequests: guestDetails.specialRequests || undefined,
        };

        // Create reservation via API
        const response = await createReservation(input);

        // Build confirmation data from response (Story 4.8 - ISSUE 1 fix)
        // Use restaurantDetails prop for address/phone since API may not include them
        const confirmationData: ConfirmationReservation = {
          id: response.data.id,
          confirmationCode: response.data.confirmationCode,
          status: response.data.status,
          restaurant: {
            id: response.data.restaurant.id,
            name: response.data.restaurant.name,
            address: restaurantDetails?.address,
            phone: restaurantDetails?.phone,
          },
          slotStart: response.data.slotStart,
          slotEnd: response.data.slotEnd,
          partySize: response.data.partySize,
          guestInfo: response.data.guestInfo,
          specialRequests: response.data.specialRequests,
        };

        // Release hold since reservation is confirmed
        releaseHold();

        // Story 4.13 AC6: Clear preserved data on success
        setPreservedGuestDetails(null);

        // Store confirmed reservation and show confirmation step
        setConfirmedReservation(confirmationData);
        setCurrentStep('confirmation');

        // Story 4.14: Track booking completed (AC4)
        trackBookingCompleted(
          response.data.id,
          response.data.confirmationCode,
          partySize,
          selectedSlot
        );
        setAnalyticsStep('confirmation');

        // Also call the optional callback for external handling
        onBookingComplete?.({
          startTime: selectedSlot,
          endTime: selectedSlotEnd,
          partySize,
          guestDetails,
          holdId: holdId || undefined,
        });
      } catch (error) {
        if (error instanceof ApiError) {
          setReservationError(error.message);
        } else if (error instanceof NetworkError) {
          setReservationError('Unable to connect. Please check your connection.');
        } else {
          setReservationError('Something went wrong. Please try again.');
        }
      } finally {
        setIsCreatingReservation(false);
      }
    },
    [selectedSlot, selectedSlotEnd, restaurantId, partySize, holdId, releaseHold, onBookingComplete, trackBookingCompleted, setAnalyticsStep, restaurantDetails]
  );

  // Offline detection (Story 4.13 - AC3, Task 3.4)
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    // Set initial state
    if (typeof navigator !== 'undefined') {
      setIsOffline(!navigator.onLine);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Reset state when modal closes (AC7 - clear booking state on close)
  useEffect(() => {
    if (!isOpen) {
      setCurrentStep('slot-selection');
      setSelectedDate(new Date());
      setPartySize(2);
      setSelectedSlot(null);
      setSelectedSlotEnd(null);
      setHoldError(null);
      setHoldErrorType(null); // Story 4.13: Clear error type
      setConflictAlternatives([]); // Story 4.13: Clear conflict state
      setPreservedGuestDetails(null); // Story 4.13: Clear preserved form data
      releaseHold();
      setHoldId(null);
      // Story 4.8: Clear confirmation state
      setConfirmedReservation(null);
      setReservationError(null);
    }
  }, [isOpen, releaseHold]);

  // Get error message for availability
  const availabilityErrorMessage = availabilityError
    ? getAvailabilityErrorMessage(availabilityError)
    : null;

  // Handle error boundary reset (Story 4.13 - AC5)
  const handleErrorBoundaryReset = useCallback(() => {
    setCurrentStep('slot-selection');
    setSelectedSlot(null);
    setSelectedSlotEnd(null);
    setHoldError(null);
    setHoldErrorType(null);
  }, []);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <BookingErrorBoundary onReset={handleErrorBoundaryReset}>
        <DialogContent
          className={cn(
            'sm:max-w-lg',
            // Full screen on mobile
            'max-h-[100dvh] h-[100dvh] sm:h-auto sm:max-h-[90vh]',
            'p-0 sm:p-6',
            'gap-0'
          )}
        >
        {/* Header */}
        <DialogHeader className="p-4 sm:p-0 border-b sm:border-b-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-semibold">
              {currentStep === 'slot-selection' && <>Book at {restaurantName}</>}
              {currentStep === 'guest-details' && <>Your Details</>}
              {currentStep === 'confirmation' && <>Booking Confirmed</>}
            </DialogTitle>
            <DialogClose className="sm:hidden rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2">
              <X className="h-5 w-5" />
              <span className="sr-only">Close</span>
            </DialogClose>
          </div>
          <DialogDescription className="sr-only">
            {currentStep === 'slot-selection' &&
              `Select a date, party size, and time slot to book a table at ${restaurantName}`}
            {currentStep === 'guest-details' &&
              'Enter your contact details to complete the reservation'}
            {currentStep === 'confirmation' &&
              'Your reservation has been confirmed. View your details and add to calendar.'}
          </DialogDescription>
        </DialogHeader>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-0 sm:pt-4">
          {currentStep === 'slot-selection' ? (
            <div className="space-y-6">
              {/* Date Picker */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Date</label>
                <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        'w-full justify-start text-left font-normal h-11',
                        !selectedDate && 'text-muted-foreground'
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {selectedDate ? (
                        format(selectedDate, 'EEEE, MMMM d, yyyy')
                      ) : (
                        <span>Select a date</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={handleDateChange}
                      disabled={isDateDisabled}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Party Size */}
              <div className="space-y-2">
                <PartySize
                  value={partySize}
                  onChange={handlePartySizeChange}
                  min={1}
                  max={20}
                />
              </div>

              {/* Time Slots */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Select a time</label>

                {/* Error State */}
                {availabilityErrorMessage && (
                  <div className="flex items-center gap-3 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400">
                    <AlertCircle className="h-5 w-5 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm">{availabilityErrorMessage}</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => refetch()}
                      className="flex-shrink-0"
                    >
                      <RefreshCw className="h-4 w-4 mr-1" />
                      Retry
                    </Button>
                  </div>
                )}

                {/* Offline Warning (Story 4.13 - AC3, Task 3.4) */}
                {isOffline && (
                  <NetworkErrorAlert
                    onRetry={() => window.location.reload()}
                    message="You're offline"
                    action="Please check your internet connection to continue booking."
                    showHoldInfo={false}
                  />
                )}

                {/* Slot Conflict with Alternatives (Story 4.13 - AC2) */}
                {conflictAlternatives.length > 0 && (
                  <SlotConflictAlert
                    alternatives={conflictAlternatives}
                    onSelectAlternative={handleSelectAlternative}
                    onDismiss={handleDismissConflict}
                  />
                )}

                {/* Network Error (Story 4.13 - AC3) */}
                {holdError && holdErrorType === 'network' && conflictAlternatives.length === 0 && (
                  <NetworkErrorAlert
                    onRetry={handleErrorRetry}
                    onDismiss={handleDismissHoldError}
                    showHoldInfo={isHolding}
                    holdExpiresAt={expiresAt || undefined}
                  />
                )}

                {/* Server Error (Story 4.13 - AC4) */}
                {holdError && holdErrorType === 'server' && conflictAlternatives.length === 0 && (
                  <ServerErrorAlert
                    onTryAgain={handleErrorRetry}
                    onDismiss={handleDismissHoldError}
                  />
                )}

                {/* Generic Hold Error (when no alternatives available) */}
                {holdError && holdErrorType === 'generic' && conflictAlternatives.length === 0 && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <p className="text-sm">{holdError}</p>
                  </div>
                )}

                {/* Time Slot Grid */}
                {!availabilityErrorMessage && (
                  <TimeSlotGrid
                    slots={availability?.slots || []}
                    selectedSlot={selectedSlot}
                    onSlotSelect={handleSlotSelect}
                    isLoading={isLoadingSlots}
                  />
                )}
              </div>
            </div>
          ) : currentStep === 'guest-details' ? (
            /* Guest Details Step */
            <div className="space-y-4">
              {/* Hold Countdown */}
              {isHolding && expiresAt && (
                <SlotHoldCountdown
                  expiresAt={expiresAt}
                  onExpire={handleHoldExpire}
                  showProgressBar
                />
              )}

              {/* Selected Slot Summary */}
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-sm text-muted-foreground">Your reservation</p>
                <p className="font-medium">
                  {selectedSlot && format(new Date(selectedSlot), 'EEEE, MMMM d')} at{' '}
                  {selectedSlot && format(new Date(selectedSlot), 'h:mm a')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {partySize} {partySize === 1 ? 'guest' : 'guests'}
                </p>
              </div>

              {/* Reservation Error */}
              {reservationError && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  <p className="text-sm">{reservationError}</p>
                </div>
              )}

              {/* Guest Details Form (Story 4.13 AC6: preservedGuestDetails for error recovery) */}
              <GuestDetailsForm
                onSubmit={handleGuestDetailsSubmit}
                onBack={handleBack}
                isLoading={isCreatingReservation}
                defaultValues={preservedGuestDetails || undefined}
              />
            </div>
          ) : (
            /* Confirmation Step (Story 4.8) */
            confirmedReservation && (
              <BookingConfirmation
                reservation={confirmedReservation}
                onClose={onClose}
              />
            )
          )}
        </div>

        {/* Footer (only for slot selection step) */}
        {currentStep === 'slot-selection' && (
          <div className="p-4 sm:p-0 sm:pt-4 border-t sm:border-t-0">
            <Button
              className="w-full h-12 text-base"
              disabled={!selectedSlot || isHoldingSlot || isOffline}
              onClick={handleProceed}
            >
              {isHoldingSlot ? 'Reserving...' : 'Continue'}
            </Button>
          </div>
        )}
        </DialogContent>
      </BookingErrorBoundary>
    </Dialog>
  );
}
