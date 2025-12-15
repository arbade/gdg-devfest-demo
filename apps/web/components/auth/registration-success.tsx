'use client';

import { CheckCircle2, Mail } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface RegistrationSuccessProps {
  onClose: () => void;
}

/**
 * Registration Success Component (AC5)
 *
 * Features:
 * - Checkmark icon with success styling
 * - Success message "Account Created!"
 * - Email verification instruction
 * - Close button
 */
export function RegistrationSuccess({ onClose }: RegistrationSuccessProps) {
  return (
    <div className="flex flex-col items-center text-center py-4" role="alert" aria-live="polite">
      {/* Success Icon */}
      <div className="mb-4 relative">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center animate-in zoom-in-50 duration-300">
          <CheckCircle2
            className="w-10 h-10 text-green-600"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Success Message */}
      <h2 className="text-xl font-semibold text-gray-900 mb-2">
        Account Created!
      </h2>

      {/* Email Verification Instruction */}
      <div className="flex items-center gap-2 text-gray-600 mb-6">
        <Mail className="w-4 h-4" aria-hidden="true" />
        <p className="text-sm">
          Check your email to verify your account
        </p>
      </div>

      {/* Additional Info */}
      <p className="text-xs text-gray-500 mb-6 max-w-xs">
        We&apos;ve sent a verification link to your email address.
        Click the link to activate your account.
      </p>

      {/* Close Button */}
      <Button onClick={onClose} className="w-full sm:w-auto min-w-32">
        Got it
      </Button>
    </div>
  );
}
