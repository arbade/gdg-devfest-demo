'use client';

import type { CommonRequests } from '@repo/shared-types';
import confetti from 'canvas-confetti';
import { format } from 'date-fns';
import {
  Check,
  Copy,
  Calendar,
  MapPin,
  Phone,
  Users,
  Clock,
  Share2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useCallback, useRef } from 'react';

import { Button } from '@/components/ui/button';
import {
  formatShareText,
  type ReservationCalendarData,
} from '@/lib/calendar-export';
import { cn } from '@/lib/utils';

import { AddToCalendarButton, type AddToCalendarReservation } from './AddToCalendarButton';


/**
 * Restaurant address structure
 */
interface RestaurantAddress {
  street: string;
  city: string;
  state: string;
  postalCode: string;
}

/**
 * Restaurant data in confirmation
 */
interface ConfirmationRestaurant {
  id: string;
  name: string;
  address?: RestaurantAddress;
  phone?: string;
}

/**
 * Guest information
 */
interface GuestInfo {
  name: string;
  email: string;
  phone: string;
}

/**
 * Reservation data for confirmation display
 */
export interface ConfirmationReservation {
  id: string;
  confirmationCode: string;
  status: string;
  restaurant: ConfirmationRestaurant;
  slotStart: string;
  slotEnd: string;
  partySize: number;
  guestInfo: GuestInfo;
  specialRequests?: string | null;
  /** Common/quick-select requests (Story 4.11) */
  commonRequests?: CommonRequests | null;
}

/**
 * Format common requests as display text badges (Story 4.11)
 */
function formatCommonRequestsBadges(requests?: CommonRequests | null): string[] {
  if (!requests) return [];

  const badges: string[] = [];

  if (requests.highChair) {
    badges.push('High chair');
  }
  if (requests.wheelchairAccessible) {
    badges.push('Wheelchair accessible');
  }
  if (requests.celebration) {
    const celebrationType = {
      birthday: 'Birthday celebration',
      anniversary: 'Anniversary celebration',
      engagement: 'Engagement celebration',
      other: requests.celebration.details
        ? `Celebrating: ${requests.celebration.details}`
        : 'Special occasion',
    };
    badges.push(celebrationType[requests.celebration.type]);
  }
  if (requests.dietaryRestrictions) {
    const dr = requests.dietaryRestrictions;
    if (dr.vegetarian) badges.push('Vegetarian');
    if (dr.vegan) badges.push('Vegan');
    if (dr.glutenFree) badges.push('Gluten-free');
    if (dr.nutAllergy) badges.push('Nut allergy');
    if (dr.other) badges.push(dr.other);
  }

  return badges;
}

/**
 * Props for BookingConfirmation component
 */
export interface BookingConfirmationProps {
  /** Reservation data from API response */
  reservation: ConfirmationReservation;
  /** Callback when user closes confirmation */
  onClose: () => void;
  /** Callback when user wants to view reservations */
  onViewReservations?: () => void;
  /** Whether to skip animations (for testing) */
  skipAnimations?: boolean;
}

/**
 * Format address to single line string
 */
function formatAddress(address?: RestaurantAddress): string {
  if (!address) return 'Address not available';
  return `${address.street}, ${address.city}, ${address.state} ${address.postalCode}`;
}

/**
 * Trigger confetti animation (respects prefers-reduced-motion)
 */
function triggerConfetti(): void {
  // Check for reduced motion preference (AC8)
  if (typeof window === 'undefined') return;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) return;

  // Brand colors for confetti (AC5)
  confetti({
    particleCount: 100,
    spread: 70,
    origin: { y: 0.6 },
    colors: ['#e85d04', '#f48c06', '#10b981', '#3b82f6'],
    disableForReducedMotion: true,
  });
}

/**
 * BookingConfirmation Component (Story 4.8)
 *
 * Displays booking confirmation with celebratory feedback after successful reservation.
 *
 * Features:
 * - Success animation (confetti + checkmark) (AC1, AC5)
 * - Prominent confirmation code with copy functionality (AC2)
 * - Full reservation details (AC1)
 * - Add to Calendar (Google, Apple, Outlook) (AC3)
 * - View My Reservations link (AC4)
 * - Share functionality (AC6)
 * - Close/Done action (AC7)
 * - Accessible design with screen reader support (AC8)
 */
export function BookingConfirmation({
  reservation,
  onClose,
  onViewReservations,
  skipAnimations = false,
}: BookingConfirmationProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'copied'>('idle');
  const [showCheckmark, setShowCheckmark] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const announcementRef = useRef<HTMLDivElement>(null);

  // Format date and time for display
  const startDate = new Date(reservation.slotStart);
  const formattedDate = format(startDate, 'EEEE, MMMM d, yyyy');
  const formattedTime = format(startDate, 'h:mm a');
  const restaurantAddress = formatAddress(reservation.restaurant.address);

  // Trigger confetti and checkmark animation on mount (AC5)
  useEffect(() => {
    if (skipAnimations) return;

    // Trigger confetti after a brief delay
    const confettiTimer = setTimeout(() => {
      triggerConfetti();
    }, 300);

    // Show checkmark animation
    const checkmarkTimer = setTimeout(() => {
      setShowCheckmark(true);
    }, 100);

    return () => {
      clearTimeout(confettiTimer);
      clearTimeout(checkmarkTimer);
    };
  }, [skipAnimations]);

  // Copy confirmation code to clipboard (AC2) - ISSUE 4 fix: improved fallback
  const handleCopyCode = useCallback(async () => {
    try {
      // Try modern Clipboard API first
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(reservation.confirmationCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return;
      }
      // If clipboard API not available, show manual copy instructions
      // This is better than using deprecated execCommand
      window.prompt('Copy this confirmation code:', reservation.confirmationCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // If all else fails, show the code in a prompt for manual copy
      window.prompt('Copy this confirmation code:', reservation.confirmationCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [reservation.confirmationCode]);

  // Handle calendar error from AddToCalendarButton
  const handleCalendarError = useCallback((error: string) => {
    setCalendarError(error);
    setTimeout(() => setCalendarError(null), 3000);
  }, []);

  // Handle share (AC6) - ISSUE 4 fix: improved fallback without deprecated execCommand
  const handleShare = useCallback(async () => {
    const calendarData: ReservationCalendarData = {
      restaurantName: reservation.restaurant.name,
      address: restaurantAddress,
      phone: reservation.restaurant.phone || '',
      confirmationCode: reservation.confirmationCode,
      slotStart: reservation.slotStart,
      slotEnd: reservation.slotEnd,
      partySize: reservation.partySize,
      guestName: reservation.guestInfo.name,
    };

    const shareText = formatShareText(calendarData);

    // Try native share API first (mobile)
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Reservation at ${reservation.restaurant.name}`,
          text: shareText,
        });
        setShareStatus('shared');
        setTimeout(() => setShareStatus('idle'), 2000);
        return;
      } catch (err) {
        // User cancelled or share failed, fall back to copy
        if ((err as Error).name === 'AbortError') return;
      }
    }

    // Fallback: copy to clipboard using modern API
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
        setShareStatus('copied');
        setTimeout(() => setShareStatus('idle'), 2000);
        return;
      }
      // If clipboard API not available, show in prompt for manual copy
      window.prompt('Copy this reservation info:', shareText);
      setShareStatus('copied');
      setTimeout(() => setShareStatus('idle'), 2000);
    } catch {
      // If all else fails, show in prompt for manual copy
      window.prompt('Copy this reservation info:', shareText);
      setShareStatus('copied');
      setTimeout(() => setShareStatus('idle'), 2000);
    }
  }, [reservation, restaurantAddress]);

  // Handle view reservations (AC4)
  const handleViewReservations = useCallback(() => {
    if (onViewReservations) {
      onViewReservations();
    } else {
      router.push('/reservations');
    }
  }, [onViewReservations, router]);

  // Handle close/done (AC7)
  const handleDone = useCallback(() => {
    onClose();
  }, [onClose]);

  return (
    <div className="flex flex-col items-center px-4 py-6 sm:px-6">
      {/* Screen reader announcement (AC8) */}
      <div
        ref={announcementRef}
        role="status"
        aria-live="polite"
        className="sr-only"
      >
        Reservation confirmed! Your confirmation code is {reservation.confirmationCode}.
        Reservation at {reservation.restaurant.name} for {reservation.partySize}{' '}
        {reservation.partySize === 1 ? 'guest' : 'guests'} on {formattedDate} at {formattedTime}.
      </div>

      {/* Success Animation (AC5) */}
      <div
        className={cn(
          'mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30',
          'transition-all duration-500',
          showCheckmark || skipAnimations ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
        )}
        aria-hidden="true"
      >
        <Check
          className={cn(
            'h-10 w-10 text-green-600 dark:text-green-400',
            'transition-all duration-300 delay-200',
            showCheckmark || skipAnimations ? 'scale-100' : 'scale-0'
          )}
          strokeWidth={3}
        />
      </div>

      {/* Success Message */}
      <h2 className="mb-2 text-center text-2xl font-bold text-gray-900 dark:text-gray-100">
        Reservation Confirmed!
      </h2>
      <p className="mb-6 text-center text-muted-foreground">
        All set, we've got you covered
      </p>

      {/* Confirmation Code Card (AC2) */}
      <div className="mb-6 w-full max-w-sm rounded-xl bg-orange-50 p-4 dark:bg-orange-900/20">
        <p className="mb-1 text-center text-sm font-medium text-orange-800 dark:text-orange-300">
          Confirmation Code
        </p>
        <div className="flex items-center justify-center gap-2">
          <span className="font-mono text-2xl font-bold tracking-wider text-orange-600 dark:text-orange-400">
            {reservation.confirmationCode}
          </span>
          <button
            onClick={handleCopyCode}
            className={cn(
              'rounded-md p-2 transition-colors',
              'hover:bg-orange-100 dark:hover:bg-orange-800/30',
              'focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2'
            )}
            aria-label={copied ? 'Copied!' : 'Copy confirmation code'}
          >
            {copied ? (
              <Check className="h-5 w-5 text-green-600" />
            ) : (
              <Copy className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            )}
          </button>
        </div>
        {copied && (
          <p className="mt-1 text-center text-xs text-green-600 dark:text-green-400">
            Copied to clipboard!
          </p>
        )}
      </div>

      {/* Reservation Details Card (AC1) */}
      <div className="mb-6 w-full max-w-sm space-y-4 rounded-xl border bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        {/* Restaurant Name */}
        <div className="border-b pb-3 dark:border-gray-800">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            {reservation.restaurant.name}
          </h3>
        </div>

        {/* Details Grid */}
        <div className="space-y-3">
          {/* Date & Time */}
          <div className="flex items-start gap-3">
            <Calendar className="mt-0.5 h-5 w-5 text-gray-400" aria-hidden="true" />
            <div>
              <p className="font-medium text-gray-900 dark:text-gray-100">{formattedDate}</p>
              <p className="text-sm text-muted-foreground">{formattedTime}</p>
            </div>
          </div>

          {/* Party Size */}
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-gray-400" aria-hidden="true" />
            <p className="text-gray-900 dark:text-gray-100">
              {reservation.partySize} {reservation.partySize === 1 ? 'guest' : 'guests'}
            </p>
          </div>

          {/* Guest Name */}
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-gray-400" aria-hidden="true" />
            <p className="text-gray-900 dark:text-gray-100">
              Reserved by {reservation.guestInfo.name}
            </p>
          </div>

          {/* Address */}
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 text-gray-400" aria-hidden="true" />
            <p className="text-gray-900 dark:text-gray-100">{restaurantAddress}</p>
          </div>

          {/* Phone */}
          {reservation.restaurant.phone && (
            <div className="flex items-center gap-3">
              <Phone className="h-5 w-5 text-gray-400" aria-hidden="true" />
              <a
                href={`tel:${reservation.restaurant.phone}`}
                className="text-orange-600 hover:underline dark:text-orange-400"
              >
                {reservation.restaurant.phone}
              </a>
            </div>
          )}
        </div>

        {/* Special Requests (Story 4.11 - enhanced with badges) */}
        {(reservation.commonRequests || reservation.specialRequests) && (
          <div className="border-t pt-3 dark:border-gray-800">
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Special Requests</p>

            {/* Common Requests Badges */}
            {reservation.commonRequests && formatCommonRequestsBadges(reservation.commonRequests).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {formatCommonRequestsBadges(reservation.commonRequests).map((badge, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-medium text-orange-800 dark:bg-orange-900/30 dark:text-orange-300"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            )}

            {/* Free-text Requests */}
            {reservation.specialRequests && (
              <p className="mt-2 text-sm text-gray-900 dark:text-gray-100">
                {reservation.specialRequests}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="w-full max-w-sm space-y-3">
        {/* Calendar Error Display (ISSUE 3 fix) */}
        {calendarError && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-400">
            {calendarError}
          </div>
        )}

        {/* Add to Calendar (AC3) - Refactored to use AddToCalendarButton (Story 4.10) */}
        <AddToCalendarButton
          reservation={{
            confirmationCode: reservation.confirmationCode,
            restaurant: {
              name: reservation.restaurant.name,
              address: reservation.restaurant.address,
              phone: reservation.restaurant.phone,
            },
            slotStart: reservation.slotStart,
            slotEnd: reservation.slotEnd,
            partySize: reservation.partySize,
            guestName: reservation.guestInfo.name,
            specialRequests: reservation.specialRequests || undefined,
            commonRequests: reservation.commonRequests, // Story 4.11
          }}
          onError={handleCalendarError}
        />

        {/* Share Button (AC6) */}
        <Button variant="outline" className="w-full" onClick={handleShare}>
          <Share2 className="mr-2 h-4 w-4" />
          {shareStatus === 'shared'
            ? 'Shared!'
            : shareStatus === 'copied'
              ? 'Copied to clipboard!'
              : 'Share Reservation'}
        </Button>

        {/* View Reservations (AC4) */}
        <Button variant="outline" className="w-full" onClick={handleViewReservations}>
          View My Reservations
        </Button>

        {/* Done Button (AC7) */}
        <Button className="w-full" onClick={handleDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
