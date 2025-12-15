'use client';

import { useState, useCallback } from 'react';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

import { RegistrationForm } from './registration-form';
import { RegistrationSuccess } from './registration-success';

interface RegistrationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLoginClick?: () => void;
}

/**
 * Registration Modal Component (AC1, AC7)
 *
 * Features:
 * - shadcn/ui Dialog component (Radix UI)
 * - Focus management handled by Radix
 * - Escape key closes modal (Radix default)
 * - Switches between form and success state
 * - Accessible with proper ARIA attributes
 */
export function RegistrationModal({
  open,
  onOpenChange,
  onLoginClick,
}: RegistrationModalProps) {
  const [showSuccess, setShowSuccess] = useState(false);

  const handleSuccess = useCallback(() => {
    setShowSuccess(true);
  }, []);

  const handleClose = useCallback(() => {
    onOpenChange(false);
    // Reset to form state after modal closes (with delay for animation)
    setTimeout(() => setShowSuccess(false), 200);
  }, [onOpenChange]);

  const handleLoginClick = useCallback(() => {
    handleClose();
    onLoginClick?.();
  }, [handleClose, onLoginClick]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {showSuccess ? (
          <RegistrationSuccess onClose={handleClose} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Create Account</DialogTitle>
              <DialogDescription>
                Join us to start making reservations at your favorite restaurants
              </DialogDescription>
            </DialogHeader>
            <RegistrationForm
              onSuccess={handleSuccess}
              onLoginClick={handleLoginClick}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
