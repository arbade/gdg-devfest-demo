'use client';

import { Check, X } from 'lucide-react';
import { useMemo } from 'react';
import zxcvbn from 'zxcvbn';

import { cn } from '@/lib/utils';
import { checkPasswordRequirements } from '@/lib/validations/auth';

interface PasswordStrengthMeterProps {
  password: string;
  className?: string;
}

/**
 * Password Strength Meter Component (AC3)
 *
 * Displays:
 * - Strength bar with color (Weak/Fair/Good/Strong)
 * - Requirements checklist with checkmarks
 */
export function PasswordStrengthMeter({ password, className }: PasswordStrengthMeterProps) {
  // Calculate password strength using zxcvbn
  const strength = useMemo(() => {
    if (!password) return null;
    return zxcvbn(password);
  }, [password]);

  // Check individual requirements
  const requirements = useMemo(() => checkPasswordRequirements(password), [password]);

  // Don't render anything if no password
  if (!password) return null;

  // Map zxcvbn score (0-4) to labels and colors
  const strengthConfig = {
    0: { label: 'Very Weak', color: 'bg-red-500', textColor: 'text-red-600', width: '20%' },
    1: { label: 'Weak', color: 'bg-red-500', textColor: 'text-red-600', width: '40%' },
    2: { label: 'Fair', color: 'bg-orange-500', textColor: 'text-orange-600', width: '60%' },
    3: { label: 'Good', color: 'bg-yellow-500', textColor: 'text-yellow-600', width: '80%' },
    4: { label: 'Strong', color: 'bg-green-500', textColor: 'text-green-600', width: '100%' },
  } as const;

  const currentStrength = strengthConfig[strength?.score ?? 0];

  const requirementsList = [
    { key: 'minLength', label: 'At least 8 characters', met: requirements.minLength },
    { key: 'hasUppercase', label: 'One uppercase letter', met: requirements.hasUppercase },
    { key: 'hasLowercase', label: 'One lowercase letter', met: requirements.hasLowercase },
    { key: 'hasNumber', label: 'One number', met: requirements.hasNumber },
  ];

  return (
    <div className={cn('space-y-3', className)} aria-live="polite">
      {/* Strength Bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between items-center">
          <span className="text-xs text-gray-500">Password strength</span>
          <span className={cn('text-xs font-medium', currentStrength.textColor)}>
            {currentStrength.label}
          </span>
        </div>
        <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            className={cn('h-full rounded-full transition-all duration-300', currentStrength.color)}
            style={{ width: currentStrength.width }}
            role="progressbar"
            aria-valuenow={strength?.score ?? 0}
            aria-valuemin={0}
            aria-valuemax={4}
            aria-label={`Password strength: ${currentStrength.label}`}
          />
        </div>
      </div>

      {/* Requirements Checklist */}
      <ul className="space-y-1" aria-label="Password requirements">
        {requirementsList.map(({ key, label, met }) => (
          <li key={key} className="flex items-center gap-2 text-xs">
            {met ? (
              <Check className="h-3.5 w-3.5 text-green-500" aria-hidden="true" />
            ) : (
              <X className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
            )}
            <span className={cn(met ? 'text-green-600' : 'text-gray-500')}>
              {label}
            </span>
            <span className="sr-only">{met ? '(met)' : '(not met)'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
