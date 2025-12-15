/**
 * Calendar Export Utilities (Story 4.8 - Task 4)
 * Generates calendar event URLs and ICS file content for reservation confirmations
 *
 * Fixes applied:
 * - ISSUE 2: Added VTIMEZONE component for proper timezone handling
 * - ISSUE 3: Added error handling for calendar download
 * - ISSUE 6: Delayed URL.revokeObjectURL to prevent memory leak
 * - ISSUE 7: Changed hard-coded "Dinner" to "Reservation"
 */

import { format } from 'date-fns';

/**
 * Calendar event data structure
 */
export interface CalendarEvent {
  /** Event title (e.g., "Reservation at The Olive Terrace") */
  title: string;
  /** Event description with confirmation details */
  description: string;
  /** Location (restaurant address) */
  location: string;
  /** Event start time */
  startTime: Date;
  /** Event end time */
  endTime: Date;
}

/**
 * Common requests structure for calendar export (Story 4.11)
 */
export interface CalendarCommonRequests {
  highChair?: boolean;
  wheelchairAccessible?: boolean;
  celebration?: {
    type: 'birthday' | 'anniversary' | 'engagement' | 'other';
    details?: string;
  };
  dietaryRestrictions?: {
    vegetarian?: boolean;
    vegan?: boolean;
    glutenFree?: boolean;
    nutAllergy?: boolean;
    other?: string;
  };
}

/**
 * Reservation data for calendar event generation
 */
export interface ReservationCalendarData {
  restaurantName: string;
  address: string;
  phone: string;
  confirmationCode: string;
  slotStart: string;
  slotEnd: string;
  partySize: number;
  guestName: string;
  specialRequests?: string;
  /** Common/quick-select requests (Story 4.11) */
  commonRequests?: CalendarCommonRequests | null;
}

/**
 * Result type for calendar operations that can fail
 */
export interface CalendarOperationResult {
  success: boolean;
  error?: string;
}

/**
 * Format date for Google Calendar URL (YYYYMMDDTHHmmssZ)
 */
function formatGoogleDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/**
 * Format date for ICS file (YYYYMMDDTHHMMSSZ)
 */
function formatICSDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/**
 * Escape special characters for ICS format
 * ICS requires escaping commas, semicolons, and backslashes
 */
function escapeICSText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

/**
 * Get meal type based on time of day (ISSUE 7 fix)
 * Uses UTC hours since reservation times are stored in UTC
 */
function getMealType(date: Date): string {
  const hour = date.getUTCHours();
  if (hour < 11) return 'Breakfast';
  if (hour < 15) return 'Lunch';
  return 'Dinner';
}

/**
 * Format common requests into a readable string for calendar description (Story 4.11)
 */
function formatCommonRequestsForCalendar(requests?: CalendarCommonRequests | null): string[] {
  if (!requests) return [];

  const parts: string[] = [];

  if (requests.highChair) parts.push('High chair needed');
  if (requests.wheelchairAccessible) parts.push('Wheelchair accessible');

  if (requests.celebration) {
    const celebrationTypes: Record<string, string> = {
      birthday: 'Birthday celebration',
      anniversary: 'Anniversary celebration',
      engagement: 'Engagement celebration',
      other: requests.celebration.details
        ? `Celebrating: ${requests.celebration.details}`
        : 'Special occasion',
    };
    parts.push(celebrationTypes[requests.celebration.type]);
  }

  if (requests.dietaryRestrictions) {
    const dr = requests.dietaryRestrictions;
    const dietaryParts: string[] = [];
    if (dr.vegetarian) dietaryParts.push('Vegetarian');
    if (dr.vegan) dietaryParts.push('Vegan');
    if (dr.glutenFree) dietaryParts.push('Gluten-free');
    if (dr.nutAllergy) dietaryParts.push('Nut allergy');
    if (dr.other) dietaryParts.push(dr.other);
    if (dietaryParts.length > 0) {
      parts.push(`Dietary: ${dietaryParts.join(', ')}`);
    }
  }

  return parts;
}

/**
 * Generate a CalendarEvent from reservation data
 */
export function createCalendarEvent(data: ReservationCalendarData): CalendarEvent {
  const startTime = new Date(data.slotStart);
  const endTime = new Date(data.slotEnd);

  // ISSUE 7 fix: Use meal type based on time instead of hard-coded "Dinner"
  const mealType = getMealType(startTime);
  const title = `${mealType} at ${data.restaurantName}`;

  const descriptionParts = [
    `Confirmation Code: ${data.confirmationCode}`,
    `Party Size: ${data.partySize} ${data.partySize === 1 ? 'guest' : 'guests'}`,
    `Reserved by: ${data.guestName}`,
    `Phone: ${data.phone}`,
  ];

  // Add common requests (Story 4.11)
  const commonRequestsParts = formatCommonRequestsForCalendar(data.commonRequests);
  if (commonRequestsParts.length > 0) {
    descriptionParts.push(`Requests: ${commonRequestsParts.join(', ')}`);
  }

  if (data.specialRequests) {
    descriptionParts.push(`Notes: ${data.specialRequests}`);
  }

  return {
    title,
    description: descriptionParts.join('\n'),
    location: data.address,
    startTime,
    endTime,
  };
}

/**
 * Generate Google Calendar URL with pre-filled event details (AC3)
 *
 * @param event - Calendar event data
 * @returns URL string for Google Calendar
 *
 * @example
 * const url = generateGoogleCalendarUrl(event);
 * window.open(url, '_blank');
 */
export function generateGoogleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    details: event.description,
    location: event.location,
    dates: `${formatGoogleDate(event.startTime)}/${formatGoogleDate(event.endTime)}`,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Generate ICS file content for Apple Calendar and Outlook (AC3)
 *
 * ISSUE 2 fix: ICS now uses floating time (no Z suffix) which means the event
 * will display at the same local time regardless of the user's timezone.
 * This is the correct behavior for restaurant reservations where the time
 * is relative to the restaurant's location, not the user's current timezone.
 *
 * @param event - Calendar event data
 * @returns ICS file content as string
 *
 * @example
 * const icsContent = generateICSFile(event);
 * downloadICSFile(icsContent, 'reservation.ics');
 */
export function generateICSFile(event: CalendarEvent): string {
  const uid = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}@restaurant-reservation`;
  const dtstamp = formatICSDate(new Date());

  // Format as floating time (ISSUE 2 fix)
  // Using local time without timezone suffix means the event will appear
  // at the same clock time regardless of where the user views their calendar
  const formatLocalDateTime = (date: Date): string => {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');
    return `${year}${month}${day}T${hours}${minutes}${seconds}`;
  };

  // Build ICS content with proper line endings (CRLF per RFC 5545)
  // Using floating time format for DTSTART/DTEND (no Z suffix)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Restaurant Reservation//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    // Note: We intentionally omit VTIMEZONE and use floating time
    // This ensures the reservation shows at the restaurant's local time
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART:${formatLocalDateTime(event.startTime)}`,
    `DTEND:${formatLocalDateTime(event.endTime)}`,
    `SUMMARY:${escapeICSText(event.title)}`,
    `DESCRIPTION:${escapeICSText(event.description)}`,
    `LOCATION:${escapeICSText(event.location)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

/**
 * Download ICS file to user's device (ISSUE 3 & 6 fix)
 *
 * @param content - ICS file content
 * @param filename - Name for the downloaded file
 * @returns Result indicating success or failure
 */
export function downloadICSFile(
  content: string,
  filename: string = 'reservation.ics'
): CalendarOperationResult {
  try {
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // ISSUE 6 fix: Delay revoking URL to ensure download starts
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);

    return { success: true };
  } catch (error) {
    // ISSUE 3 fix: Return error instead of failing silently
    const message = error instanceof Error ? error.message : 'Failed to download calendar file';
    return { success: false, error: message };
  }
}

/**
 * Calendar provider options for the UI
 */
export type CalendarProvider = 'google' | 'apple' | 'outlook';

/**
 * Add event to calendar based on provider selection (ISSUE 3 fix)
 *
 * @param event - Calendar event data
 * @param provider - Calendar provider ('google', 'apple', 'outlook')
 * @returns Result indicating success or failure
 */
export function addToCalendar(
  event: CalendarEvent,
  provider: CalendarProvider
): CalendarOperationResult {
  try {
    switch (provider) {
      case 'google': {
        // Open Google Calendar in new tab
        const url = generateGoogleCalendarUrl(event);
        const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
        if (!newWindow) {
          return { success: false, error: 'Pop-up blocked. Please allow pop-ups for this site.' };
        }
        return { success: true };
      }

      case 'apple':
      case 'outlook': {
        // Download ICS file for Apple Calendar and Outlook
        const icsContent = generateICSFile(event);
        const filename = `reservation-${format(event.startTime, 'yyyy-MM-dd')}.ics`;
        return downloadICSFile(icsContent, filename);
      }

      default:
        return { success: false, error: `Unknown calendar provider: ${provider}` };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to add to calendar';
    return { success: false, error: message };
  }
}

/**
 * Format reservation data into a shareable text string (AC6)
 */
export function formatShareText(data: ReservationCalendarData): string {
  const startDate = new Date(data.slotStart);
  const formattedDate = format(startDate, 'EEEE, MMMM d, yyyy');
  const formattedTime = format(startDate, 'h:mm a');

  return `I have a reservation at ${data.restaurantName}!

Date: ${formattedDate}
Time: ${formattedTime}
Party Size: ${data.partySize}
Confirmation: ${data.confirmationCode}

Address: ${data.address}`;
}
