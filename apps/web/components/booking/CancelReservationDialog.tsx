'use client';

import type { Reservation } from '@repo/shared-types';
import { format } from 'date-fns';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export interface CancelReservationDialogProps {
  reservation: Reservation;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason?: string) => Promise<void>;
  isLoading?: boolean;
}

export function CancelReservationDialog({
  reservation,
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
}: CancelReservationDialogProps) {
  const [reason, setReason] = useState('');

  const handleConfirm = async () => {
    await onConfirm(reason.trim() || undefined);
    setReason(''); // Clear reason on success
  };

  const handleClose = () => {
    if (!isLoading) {
      setReason('');
      onClose();
    }
  };

  // Format restaurant name from reservation data
  const restaurantName = reservation.restaurant?.name || 'Restaurant Name';

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Cancel Reservation
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to cancel this reservation? This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Reservation Details */}
          <div className="rounded-md bg-muted p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="font-medium">Restaurant:</span>
              <span>{restaurantName}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="font-medium">Date:</span>
              <span>{format(new Date(reservation.slotStart), 'EEEE, MMMM d, yyyy')}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="font-medium">Time:</span>
              <span>{format(new Date(reservation.slotStart), 'h:mm a')}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="font-medium">Party Size:</span>
              <span>{reservation.partySize} {reservation.partySize === 1 ? 'guest' : 'guests'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="font-medium">Confirmation Code:</span>
              <span className="font-mono">{reservation.confirmationCode}</span>
            </div>
          </div>

          {/* Optional Cancellation Reason */}
          <div className="space-y-2">
            <Label htmlFor="cancel-reason" className="text-sm font-medium">
              Cancellation Reason (Optional)
            </Label>
            <Textarea
              id="cancel-reason"
              placeholder="Let us know why you're cancelling (optional)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              disabled={isLoading}
              className="resize-none"
            />
          </div>

          {/* Cancellation Policy Notice */}
          <div className="rounded-md bg-amber-50 dark:bg-amber-950/20 p-3 border border-amber-200 dark:border-amber-800">
            <p className="text-sm text-amber-800 dark:text-amber-200">
              <strong>Cancellation Policy:</strong> Free cancellation up to 2 hours before your reservation time.
              Late cancellations may be subject to a fee.
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isLoading}
          >
            Keep Reservation
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Cancelling...
              </>
            ) : (
              'Confirm Cancellation'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
