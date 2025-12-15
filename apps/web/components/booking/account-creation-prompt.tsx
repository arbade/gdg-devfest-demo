'use client';

import { useState, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

/**
 * Local storage key for tracking if user has dismissed the prompt
 */
const PROMPT_DISMISSED_KEY = 'guest-account-prompt-dismissed';

/**
 * Props for AccountCreationPrompt component
 */
interface AccountCreationPromptProps {
  /** Pre-filled email for account creation */
  email: string;
  /** Guest name for personalization */
  guestName?: string;
  /** Optional callback when "Create Account" is clicked */
  onCreateAccount?: () => void;
  /** Optional callback when "No thanks" is clicked */
  onDismiss?: () => void;
  /** Whether to show the prompt (useful for external control) */
  visible?: boolean;
  /** Base URL for the registration page */
  registrationUrl?: string;
}

/**
 * AccountCreationPrompt Component (AC7)
 *
 * Displays after a successful guest booking to encourage
 * users to create an account for easier future bookings.
 *
 * Features:
 * - Pre-filled email in "Create Account" link
 * - "No thanks" dismisses with local storage preference
 * - Track prompt_shown and prompt_accepted analytics events
 * - Accessible with proper ARIA attributes
 */
export function AccountCreationPrompt({
  email,
  guestName,
  onCreateAccount,
  onDismiss,
  visible = true,
  registrationUrl = '/register',
}: AccountCreationPromptProps) {
  const [isDismissed, setIsDismissed] = useState(false);
  const [hasTrackedView, setHasTrackedView] = useState(false);

  // Check if user has previously dismissed the prompt
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const dismissed = localStorage.getItem(PROMPT_DISMISSED_KEY);
      if (dismissed === 'true') {
        setIsDismissed(true);
      }
    }
  }, []);

  // Track prompt shown event (once per render)
  useEffect(() => {
    if (!isDismissed && visible && !hasTrackedView) {
      // Analytics: Track prompt shown
      trackEvent('guest_account_prompt_shown', { email: maskEmail(email) });
      setHasTrackedView(true);
    }
  }, [isDismissed, visible, hasTrackedView, email]);

  // Handle create account click
  const handleCreateAccount = () => {
    // Analytics: Track prompt accepted
    trackEvent('guest_account_prompt_accepted', { email: maskEmail(email) });

    // Call optional callback
    onCreateAccount?.();

    // Redirect to registration with pre-filled email
    const url = `${registrationUrl}?email=${encodeURIComponent(email)}`;
    window.location.href = url;
  };

  // Handle dismiss click
  const handleDismiss = () => {
    // Analytics: Track prompt dismissed
    trackEvent('guest_account_prompt_dismissed', { email: maskEmail(email) });

    // Save preference to local storage
    if (typeof window !== 'undefined') {
      localStorage.setItem(PROMPT_DISMISSED_KEY, 'true');
    }

    setIsDismissed(true);
    onDismiss?.();
  };

  // Don't render if not visible or dismissed
  if (!visible || isDismissed) {
    return null;
  }

  return (
    <Card className="border-dashed" role="complementary" aria-label="Account creation suggestion">
      <CardContent className="p-6 text-center">
        <h3 className="font-semibold mb-2">Create an Account</h3>
        <p className="text-sm text-muted-foreground mb-4">
          {guestName
            ? `Hi ${guestName}! Create an account to easily manage all your reservations and get personalized recommendations.`
            : 'Create an account to easily manage all your reservations and get personalized recommendations.'}
        </p>
        <div className="flex gap-3 justify-center">
          <Button
            variant="outline"
            onClick={handleCreateAccount}
            data-testid="create-account-button"
          >
            Create Account
          </Button>
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={handleDismiss}
            data-testid="dismiss-prompt-button"
          >
            No thanks
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-4">
          Your email <strong>{email}</strong> will be pre-filled.
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * Mask email for analytics (privacy)
 * Example: john@example.com -> j***@example.com
 */
function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***@***';
  const maskedLocal = local.charAt(0) + '***';
  return `${maskedLocal}@${domain}`;
}

/**
 * Track analytics event
 * This is a placeholder that should integrate with your analytics service
 */
function trackEvent(eventName: string, data?: Record<string, unknown>) {
  // In production, this would send to your analytics service
  // For example: analytics.track(eventName, data);
  if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
    console.log('[Analytics]', eventName, data);
  }

  // Dispatch custom event for testing
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('analytics', {
        detail: { eventName, data },
      })
    );
  }
}

/**
 * Reset the dismissed state (useful for testing)
 */
export function resetAccountPromptDismissed() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(PROMPT_DISMISSED_KEY);
  }
}
