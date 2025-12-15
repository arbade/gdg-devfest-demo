'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { ReservationSource } from '@repo/shared-types';
import { format } from 'date-fns';
import { Loader2, Calendar, Clock, Users, Phone, Mail, FileText, Table as TableIcon } from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAvailability } from '@/hooks/useAvailability';
import { useTableSelection } from '@/hooks/useTableSelection';
import { createStaffReservation, getReservationErrorMessage } from '@/lib/api/reservation';
import { useAuth } from '@/lib/auth/auth-context';
import { cn } from '@/lib/utils';

import { TimeSlotGrid } from '../booking/TimeSlotGrid';

/**
 * Manual Booking Form Schema
 */
const manualBookingSchema = z.object({
  // Guest Information
  guestName: z.string().min(1, 'Guest name is required').min(2, 'Name must be at least 2 characters').max(100, 'Name must be less than 100 characters'),
  guestPhone: z.string().min(1, 'Phone number is required').refine(
    (val) => {
      const cleaned = val.replace(/[\s()\-\.]/g, '');
      return /^\+?[1-9]\d{7,14}$/.test(cleaned);
    },
    { message: 'Please enter a valid phone number (e.g., +1234567890)' }
  ),
  guestEmail: z.string().email('Please enter a valid email address').optional().or(z.literal('')),

  // Booking Details
  partySize: z.number().min(1, 'Party size must be at least 1').max(20, 'Party size cannot exceed 20'),
  date: z.date({ required_error: 'Please select a date' }),
  timeSlot: z.string().min(1, 'Please select a time slot'),

  // Optional Details
  specialRequests: z.string().max(500, 'Special requests must be 500 characters or less').optional(),
  tableId: z.string().optional(),
});

type ManualBookingFormValues = z.infer<typeof manualBookingSchema>;

export interface ManualBookingModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal should close */
  onClose: () => void;
  /** Callback when reservation is successfully created */
  onSuccess: (reservation: any) => void;
  /** Restaurant ID (from staff context) */
  restaurantId: string;
}

/**
 * Manual Booking Modal Component (Story 7.11)
 *
 * Allows staff to create reservations manually for phone bookings.
 *
 * Features:
 * - Guest information collection (name, phone, email)
 * - Party size selection (1-20)
 * - Date and time slot selection with availability checking
 * - Special requests textarea
 * - Optional table assignment
 * - Real-time form validation
 * - Integration with reservation API
 * - Error handling and loading states
 */
export function ManualBookingModal({
  isOpen,
  onClose,
  onSuccess,
  restaurantId,
}: ManualBookingModalProps) {
  const { accessToken } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Form state
  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    watch,
    setValue,
    reset,
    trigger,
  } = useForm<ManualBookingFormValues>({
    resolver: zodResolver(manualBookingSchema),
    mode: 'onChange',
    defaultValues: {
      partySize: 2,
      guestEmail: '',
      specialRequests: '',
    },
  });

  // Rate limiting for form submissions (max 3 per minute)
  const [submissionCount, setSubmissionCount] = useState(0);
  const [lastSubmissionTime, setLastSubmissionTime] = useState(0);

  const watchedDate = watch('date');
  const watchedPartySize = watch('partySize');

  // Availability checking
  const {
    slots,
    isLoading: isLoadingAvailability,
    error: availabilityError,
  } = useAvailability({
    restaurantId,
    date: watchedDate,
    partySize: watchedPartySize,
    enabled: !!watchedDate && !!watchedPartySize,
  });

  // Table selection
  const {
    tables,
    isLoading: isLoadingTables,
    error: tablesError,
  } = useTableSelection({
    restaurantId,
    partySize: watchedPartySize,
    checkFrom: watchedDate,
    durationMinutes: 120, // Default 2-hour duration
    enabled: !!watchedDate && !!watchedPartySize,
  });

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      reset({
        partySize: 2,
        guestEmail: '',
        specialRequests: '',
      });
      setSubmitError(null);
      // Clear time slot selection when reopening
      setValue('timeSlot', '');
    }
  }, [isOpen, reset, setValue]);

  // Handle form submission
  const onSubmit = useCallback(async (data: ManualBookingFormValues) => {
    if (!accessToken) return;

    // Rate limiting check
    const now = Date.now();
    const oneMinute = 60 * 1000;

    if (now - lastSubmissionTime < oneMinute) {
      if (submissionCount >= 3) {
        setSubmitError('Too many submissions. Please wait before trying again.');
        return;
      }
      setSubmissionCount(prev => prev + 1);
    } else {
      setSubmissionCount(1);
      setLastSubmissionTime(now);
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      // Parse the selected time slot to get start/end times
      const selectedSlot = slots.find(slot => slot.startTime === data.timeSlot);
      if (!selectedSlot) {
        throw new Error('Selected time slot not found');
      }

      // Prepare reservation data
      const reservationData = {
        restaurantId,
        guestName: data.guestName,
        guestPhone: data.guestPhone,
        guestEmail: data.guestEmail || undefined,
        partySize: data.partySize,
        slotStart: selectedSlot.startTime,
        slotEnd: selectedSlot.endTime,
        specialRequests: data.specialRequests || undefined,
        tableId: data.tableId || undefined,
        source: 'phone' as ReservationSource,
      };

      // Create reservation via staff endpoint
      const response = await createStaffReservation(reservationData, accessToken);

      if (response.error) {
        throw new Error(getReservationErrorMessage(response.error));
      }

      // Success - call onSuccess callback
      onSuccess(response.data);
      onClose();
    } catch (error) {
      console.error('Manual booking error:', error);
      setSubmitError(error instanceof Error ? error.message : 'Failed to create reservation');
    } finally {
      setIsSubmitting(false);
    }
  }, [accessToken, slots, restaurantId, onSuccess, onClose]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
        aria-labelledby="manual-booking-title"
        aria-describedby="manual-booking-description"
      >
        <DialogHeader>
          <DialogTitle id="manual-booking-title" className="flex items-center gap-2">
            <Phone className="h-5 w-5" aria-hidden="true" />
            Manual Booking
          </DialogTitle>
          <p id="manual-booking-description" className="text-sm text-muted-foreground">
            Create a reservation manually for phone bookings or walk-ins.
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Guest Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Guest Information</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="guestName">Guest Name *</Label>
                <Input
                  id="guestName"
                  {...register('guestName')}
                  placeholder="Enter guest name"
                  className={cn(errors.guestName && 'border-red-500')}
                />
                {errors.guestName && (
                  <p className="text-sm text-red-500">{errors.guestName.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="guestPhone">Phone Number *</Label>
                <Input
                  id="guestPhone"
                  {...register('guestPhone')}
                  placeholder="+1234567890"
                  className={cn(errors.guestPhone && 'border-red-500')}
                />
                {errors.guestPhone && (
                  <p className="text-sm text-red-500">{errors.guestPhone.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="guestEmail">Email (Optional)</Label>
              <Input
                id="guestEmail"
                type="email"
                {...register('guestEmail')}
                placeholder="guest@example.com"
                className={cn(errors.guestEmail && 'border-red-500')}
              />
              {errors.guestEmail && (
                <p className="text-sm text-red-500">{errors.guestEmail.message}</p>
              )}
            </div>
          </div>

          {/* Booking Details */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Booking Details</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="partySize">Party Size *</Label>
                <Select
                  value={watch('partySize')?.toString()}
                  onValueChange={(value) => setValue('partySize', parseInt(value), { shouldValidate: true })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select party size" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 20 }, (_, i) => i + 1).map((size) => (
                      <SelectItem key={size} value={size.toString()}>
                        {size} {size === 1 ? 'person' : 'people'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.partySize && (
                  <p className="text-sm text-red-500">{errors.partySize.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Date *</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        'w-full justify-start text-left font-normal',
                        !watchedDate && 'text-muted-foreground',
                        errors.date && 'border-red-500'
                      )}
                    >
                      <Calendar className="mr-2 h-4 w-4" />
                      {watchedDate ? format(watchedDate, 'PPP') : 'Select date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <CalendarComponent
                      mode="single"
                      selected={watchedDate}
                      onSelect={(date) => {
                        setValue('date', date!, { shouldValidate: true });
                        setValue('timeSlot', ''); // Clear time slot when date changes
                      }}
                      disabled={(date) => date < new Date()}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.date && (
                  <p className="text-sm text-red-500">{errors.date.message}</p>
                )}
              </div>
            </div>

            {/* Time Slot Selection */}
            {watchedDate && (
              <div className="space-y-2">
                <Label>Time Slot *</Label>
                {isLoadingAvailability ? (
                  <div className="flex items-center justify-center p-4">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Loading available times...
                  </div>
                ) : availabilityError ? (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      Failed to load available times. Please try again.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <TimeSlotGrid
                    slots={slots}
                    selectedSlot={watch('timeSlot')}
                    onSlotSelect={(slot) => setValue('timeSlot', slot.startTime, { shouldValidate: true })}
                    className="max-h-48 overflow-y-auto"
                  />
                )}
                {errors.timeSlot && (
                  <p className="text-sm text-red-500">{errors.timeSlot.message}</p>
                )}
              </div>
            )}

            {/* Table Assignment */}
            {watchedDate && watchedPartySize && (
              <div className="space-y-2">
                <Label htmlFor="tableId">Table Assignment (Optional)</Label>
                {isLoadingTables ? (
                  <div className="flex items-center justify-center p-2">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Loading tables...
                  </div>
                ) : tablesError ? (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      Failed to load available tables.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Select
                    value={watch('tableId') || ''}
                    onValueChange={(value) => setValue('tableId', value || undefined)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select table (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">No specific table</SelectItem>
                      {tables.map((table) => (
                        <SelectItem key={table.id} value={table.id}>
                          <div className="flex items-center gap-2">
                            <TableIcon className="h-4 w-4" />
                            Table {table.name} (Capacity: {table.minCapacity}-{table.capacity})
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {/* Special Requests */}
            <div className="space-y-2">
              <Label htmlFor="specialRequests">Special Requests (Optional)</Label>
              <Textarea
                id="specialRequests"
                {...register('specialRequests')}
                placeholder="Any special requests or notes..."
                className="min-h-[80px]"
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground">
                {watch('specialRequests')?.length || 0}/500 characters
              </p>
              {errors.specialRequests && (
                <p className="text-sm text-red-500">{errors.specialRequests.message}</p>
              )}
            </div>
          </div>

          {/* Error Display */}
          {submitError && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!isValid || isSubmitting || isLoadingAvailability}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating Reservation...
                </>
              ) : (
                'Create Reservation'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
