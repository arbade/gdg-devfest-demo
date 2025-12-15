/**
 * Console Transport for Booking Analytics (Story 4.14)
 *
 * Logs analytics events to the console in development mode.
 * Useful for debugging and verifying event tracking.
 *
 * @module lib/analytics/transports/console
 */

import type { BookingAnalyticsEvent } from '../booking-analytics';

/**
 * Console transport for development debugging
 *
 * Logs events with [ANALYTICS] prefix for easy filtering.
 * Only logs in development mode (NODE_ENV === 'development').
 * Test mode and production mode are intentionally silent to prevent
 * test output noise and production console pollution.
 *
 * @param event - The analytics event to log
 */
export function consoleTransport(event: BookingAnalyticsEvent): void {
  // Only log in development - test and production modes are silent
  if (process.env.NODE_ENV === 'development') {
    const timestamp = new Date().toLocaleTimeString();
    const eventType = event.event_type.toUpperCase().replace(/_/g, ' ');

    // Use styled console only in browser (SSR-safe)
    // Node.js doesn't support %c CSS styling, so use plain format server-side
    const isBrowser = typeof window !== 'undefined';

    if (isBrowser) {
      console.log(
        `%c[ANALYTICS] %c${eventType}%c @ ${timestamp}`,
        'color: #6366f1; font-weight: bold',
        'color: #10b981; font-weight: bold',
        'color: #6b7280'
      );
    } else {
      console.log(`[ANALYTICS] ${eventType} @ ${timestamp}`);
    }
    console.log('  Session:', event.session_id);
    console.log('  Data:', JSON.stringify(event, null, 2));
  }
}

/**
 * Silent transport for production
 *
 * Placeholder that does nothing - used when no analytics service is configured.
 *
 * @param _event - The analytics event (ignored)
 */
export function silentTransport(_event: BookingAnalyticsEvent): void {
  // No-op in production without analytics service
}

/**
 * Get the appropriate transport based on environment
 *
 * @returns Console transport in development, silent in production
 */
export function getDefaultTransport(): (event: BookingAnalyticsEvent) => void {
  if (process.env.NODE_ENV === 'development') {
    return consoleTransport;
  }
  return silentTransport;
}
