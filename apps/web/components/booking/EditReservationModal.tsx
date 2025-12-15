'use client';

import type { Reservation } from '@repo/shared-types';
import { format } from 'date-fns';
import { Loader2, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAvailability } from '@/hooks/useAvailability';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { updateReservation, getReservationErrorMessage, type UpdateReservationInput } from '@/lib/api/reservation';
import { useAuth } from '@/lib/auth/auth-context';


export interface EditReservationModalProps {
  reservation: Reservation;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedReservation: Reservation) => void;
}

/**
 * Edit Reservation Modal Component (Story 6.3)
 *
 * Allows logged-in users to edit their reservation details with real-time
 * availability checking, change diff display, and confirmation flow.
 *
 * Features:
 * - Form validation with current values pre-filled
 * - Real-time availability checking (debounced)
 * - Change diff display highlighting modifications
 * - Confirmation dialog before saving
 * - Comprehensive error handling
 */
export function EditReservationModal({
  reservation,
  isOpen,
  onClose,
  onSave,
}: EditReservationModalProps) {
  const { accessToken } = useAuth();

  // Form state
  const [formData, setFormData] = useState({
    date: '',
    time: '',
    partySize: reservation.partySize,
  });

  // Original data for diff comparison
  const [originalData, setOriginalData] = useState(formData);

  // UI state
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  // Initialize form data when modal opens
  useEffect(() => {
    if (isOpen && reservation) {
      const reservationDate = new Date(reservation.slotStart);
      const dateString = reservationDate.toISOString().split('T')[0];
      const timeString = reservationDate.toTimeString().slice(0, 5); // HH:MM format

      const newFormData = {
        date: dateString,
        time: timeString,
        partySize: reservation.partySize,
      };

      setFormData(newFormData);
      setOriginalData(newFormData);
      setIsAvailable(null);
      setError(null);
      setShowConfirmDialog(false);
    }
  }, [isOpen, reservation]);

  // Debounce availability checking
  const debouncedPartySize = useDebouncedValue(formData.partySize, 500);
  const debouncedDate = useDebouncedValue(formData.date, 500);

  // Check availability when form data changes
  const { data: availabilityData, isLoading: isLoadingAvailability } = useAvailability({
    restaurantId: reservation.restaurantId,
    date: debouncedDate,
    partySize: debouncedPartySize,
    enabled: isOpen && !!debouncedDate && debouncedPartySize > 0,
  });

  // Update availability status when availability data changes
  useEffect(() => {
    if (!isOpen) return;

    setIsCheckingAvailability(isLoadingAvailability);

    if (availabilityData && !isLoadingAvailability) {
      // Check if the selected time slot is available
      const selectedSlotStart = `${formData.date}T${formData.time}:00`;
      const isSlotAvailable = availabilityData.slots.some(slot =>
        slot.startTime.startsWith(selectedSlotStart) && slot.isAvailable
      );
      setIsAvailable(isSlotAvailable);
    }
  }, [availabilityData, isLoadingAvailability, formData.date, formData.time, isOpen]);

  // Handle form input changes
  const handleInputChange = (field: keyof typeof formData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null); // Clear error when user starts typing
  };

  // Validate form data
  const validateForm = (): string | null => {
    if (!formData.date) return 'Please select a date.';
    if (!formData.time) return 'Please select a time.';
    if (formData.partySize < 1 || formData.partySize > 20) return 'Party size must be between 1 and 20.';
    if (isAvailable === false) return 'The selected time slot is not available. Please choose a different time.';

    const selectedDateTime = new Date(`${formData.date}T${formData.time}`);
    const now = new Date();
    if (selectedDateTime <= now) return 'Cannot schedule reservations for past times.';

    return null;
  };

  // Calculate changes for diff display
  const getChanges = useCallback(() => {
    const changes: string[] = [];

    if (formData.date !== originalData.date) {
      const originalDate = new Date(originalData.date);
      const newDate = new Date(formData.date);
      changes.push(`Date: ${format(originalDate, 'MMM d, yyyy')} → ${format(newDate, 'MMM d, yyyy')}`);
    }

    if (formData.time !== originalData.time) {
      changes.push(`Time: ${originalData.time} → ${formData.time}`);
    }

    if (formData.partySize !== originalData.partySize) {
      changes.push(`Party size: ${originalData.partySize} → ${formData.partySize}`);
    }

    return changes;
  }, [formData, originalData]);

  const hasChanges = getChanges().length > 0;

  // Handle save button click
  const handleSaveClick = () => {
    if (!hasChanges) return;

    // Validate form before showing confirmation
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setShowConfirmDialog(true);
  };

  // Handle confirmed save
  const handleConfirmedSave = async () => {
    if (!accessToken) {
      setError('Authentication required. Please log in to continue.');
      setShowConfirmDialog(false);
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      // Construct the new slotStart
      const newSlotStart = `${formData.date}T${formData.time}:00`;

      const updateInput: UpdateReservationInput = {
        slotStart: newSlotStart,
        partySize: formData.partySize,
      };

      const response = await updateReservation(reservation.id, updateInput, accessToken);

      // Update the reservation data
      onSave(response.data);

      // Close modal and show success
      setShowConfirmDialog(false);
      onClose();
    } catch (err) {
      const errorMessage = getReservationErrorMessage(err);
      setError(errorMessage);
      setShowConfirmDialog(false);
    } finally {
      setIsSaving(false);
    }
  };

  // Handle modal close
  const handleClose = () => {
    if (isSaving) return; // Don't close while saving
    setShowConfirmDialog(false);
    setError(null);
    onClose();
  };

  const changes = getChanges();

  return (
    <>
      {/* Main Edit Modal */}
      <Dialog open={isOpen && !showConfirmDialog} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Reservation</DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            {/* Current Reservation Info */}
            <div className="p-4 bg-muted rounded-lg">
              <h3 className="font-medium mb-2">Current Reservation</h3>
              <p className="text-sm text-muted-foreground">
                {format(new Date(reservation.slotStart), 'EEEE, MMMM d, yyyy \'at\' h:mm a')} • {reservation.partySize} guests
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {reservation.restaurant.name}
              </p>
            </div>

            {/* Edit Form */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-date">Date</Label>
                  <Input
                    id="edit-date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => handleInputChange('date', e.target.value)}
                    disabled={isSaving}
                    min={new Date().toISOString().split('T')[0]} // Prevent past dates
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-time">Time</Label>
                  <Input
                    id="edit-time"
                    type="time"
                    value={formData.time}
                    onChange={(e) => handleInputChange('time', e.target.value)}
                    disabled={isSaving}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-party-size">Party Size</Label>
                <Input
                  id="edit-party-size"
                  type="number"
                  min={1}
                  max={20}
                  value={formData.partySize}
                  onChange={(e) => handleInputChange('partySize', Number(e.target.value))}
                  disabled={isSaving}
                />
              </div>
            </div>

            {/* Availability Status */}
            {(isCheckingAvailability || isAvailable !== null) && (
              <div className="flex items-center gap-2">
                {isCheckingAvailability ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm text-muted-foreground">Checking availability...</span>
                  </>
                ) : isAvailable ? (
                  <>
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm text-green-600">Available</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-red-600" />
                    <span className="text-sm text-red-600">Not available</span>
                  </>
                )}
              </div>
            )}

            {/* Changes Summary */}
            {hasChanges && (
              <div className="space-y-2">
                <h4 className="font-medium text-sm">Changes:</h4>
                <ul className="space-y-1">
                  {changes.map((change, index) => (
                    <li key={index} className="text-sm text-muted-foreground">
                      • {change}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!hasChanges && (
              <p className="text-sm text-muted-foreground italic">No changes made</p>
            )}

            {/* Error Display */}
            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {/* Action Buttons */}
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={handleClose} disabled={isSaving}>
                Cancel
              </Button>
              <Button
                onClick={handleSaveClick}
                disabled={!hasChanges || isAvailable === false || isSaving}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Confirm Changes</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to update your reservation? This will send a confirmation email with the changes.
            </p>

            {changes.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-medium text-sm">Changes:</h4>
                <ul className="space-y-1">
                  {changes.map((change, index) => (
                    <li key={index} className="text-sm text-muted-foreground">
                      • {change}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => setShowConfirmDialog(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button onClick={handleConfirmedSave} disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  'Confirm Changes'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
