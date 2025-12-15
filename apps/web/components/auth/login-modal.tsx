'use client';

import { useCallback } from 'react';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

import { LoginForm } from './login-form';

interface LoginModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (accessToken: string) => void;
  onSwitchToRegister?: () => void;
  onForgotPassword?: () => void;
}

/**
 * Login Modal Component (AC1, AC6, AC7)
 *
 * Features:
 * - shadcn/ui Dialog component (Radix UI)
 * - Focus management handled by Radix
 * - Escape key closes modal (Radix default)
 * - Accessible with proper ARIA attributes
 * - Integration with registration modal switching
 */
export function LoginModal({
  open,
  onOpenChange,
  onSuccess,
  onSwitchToRegister,
  onForgotPassword,
}: LoginModalProps) {
  const handleClose = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  const handleSuccess = useCallback((accessToken: string) => {
    onSuccess(accessToken);
    handleClose();
  }, [onSuccess, handleClose]);

  const handleSwitchToRegister = useCallback(() => {
    handleClose();
    onSwitchToRegister?.();
  }, [handleClose, onSwitchToRegister]);

  const handleForgotPassword = useCallback(() => {
    handleClose();
    onForgotPassword?.();
  }, [handleClose, onForgotPassword]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Welcome Back</DialogTitle>
          <DialogDescription>
            Log in to your account to manage your reservations
          </DialogDescription>
        </DialogHeader>
        <LoginForm
          onSuccess={handleSuccess}
          onSwitchToRegister={handleSwitchToRegister}
          onForgotPassword={handleForgotPassword}
        />
      </DialogContent>
    </Dialog>
  );
}
