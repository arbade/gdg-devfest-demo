/**
 * SMS message formatting utilities
 *
 * Story references:
 * - Story 5.3: SMS Confirmation Notification (AC2: SMS Content, AC6: Opt-Out)
 * - Story 5.4: Reservation Reminder (AC4: SMS Reminder Content)
 * - Story 5.5: Cancellation Notification (AC2: SMS Cancellation under 160 chars, AC4: No cancelReason in SMS)
 */

/**
 * Maximum SMS segment length (GSM-7 encoding)
 * AC2: Total message must be under 160 characters
 */
export const MAX_SMS_LENGTH = 160;

/**
 * Confirmation SMS data interface
 */
export interface ConfirmationSmsData {
  restaurantName: string;
  date: Date | string;
  partySize: number;
  confirmationCode: string;
  manageUrl?: string;
}

/**
 * Cancellation SMS data interface
 */
export interface CancellationSmsData {
  restaurantName: string;
  date: Date | string;
  cancelReason?: string;
}

/**
 * Reminder SMS data interface
 * Story 5.4: Reservation Reminder
 */
export interface ReminderSmsData {
  restaurantName: string;
  date: Date | string;
  confirmationCode: string;
}

/**
 * Story 6.1: Modification SMS data interface
 */
export interface ModificationSmsData {
  restaurantName: string;
  date: Date | string;
  confirmationCode: string;
}

/**
 * Format date for SMS (short format: "Dec 8")
 * AC2: Date formatted short
 * Note: Uses UTC to ensure consistent formatting regardless of server timezone
 */
export function formatDateShort(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/**
 * Format time for SMS (12-hour format: "7:00 PM")
 * AC2: Time formatted as "7:00 PM"
 * Note: Uses UTC to ensure consistent formatting regardless of server timezone
 */
export function formatTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  let hours = d.getUTCHours();
  const minutes = d.getUTCMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // 0 should be 12
  const minutesStr = minutes < 10 ? `0${minutes}` : minutes.toString();
  return `${hours}:${minutesStr} ${ampm}`;
}

/**
 * Truncate restaurant name to fit within budget
 */
function truncateRestaurantName(name: string, maxLength: number): string {
  if (name.length <= maxLength) return name;
  return name.substring(0, maxLength - 3) + '...';
}

/**
 * Count characters in SMS message
 */
export function countCharacters(message: string): number {
  return message.length;
}

/**
 * Check if message fits in single SMS segment
 * AC2: Total message must be under 160 characters
 */
export function isWithinSmsLimit(message: string): boolean {
  return countCharacters(message) <= MAX_SMS_LENGTH;
}

/**
 * Format confirmation SMS message
 * AC2: SMS Content Requirements
 *
 * Template: "Confirmed: {restaurantName} on {date} at {time}. Party of {partySize}. Code: {confirmationCode}"
 *
 * Character budget:
 * - "Confirmed: " = 11 chars
 * - " on " = 4 chars
 * - " at " = 4 chars
 * - ". Party of X. " = 14 chars (with single digit)
 * - "Code: XXXXXX" = 12 chars
 * - Date (e.g., "Dec 8") = ~5-6 chars
 * - Time (e.g., "7:00 PM") = 7-8 chars
 * - Total fixed: ~57 chars, leaving ~103 for restaurant name
 */
export function formatConfirmationSms(data: ConfirmationSmsData): string {
  const dateStr = formatDateShort(data.date);
  const timeStr = formatTime(data.date);

  // Base message without restaurant name to calculate remaining budget
  const baseWithoutName = `Confirmed:  on ${dateStr} at ${timeStr}. Party of ${data.partySize}. Code: ${data.confirmationCode}`;
  const remainingBudget = MAX_SMS_LENGTH - baseWithoutName.length;

  // Truncate restaurant name if needed
  const restaurantName = truncateRestaurantName(data.restaurantName, remainingBudget);

  const message = `Confirmed: ${restaurantName} on ${dateStr} at ${timeStr}. Party of ${data.partySize}. Code: ${data.confirmationCode}`;

  // Safety check - should always fit now, but truncate if somehow over
  if (message.length > MAX_SMS_LENGTH) {
    return message.substring(0, MAX_SMS_LENGTH);
  }

  return message;
}

/**
 * Format cancellation SMS message
 * AC2 (Story 5.5): SMS Content Requirements
 *
 * Template: "Cancelled: {restaurantName} on {date} at {time} has been cancelled."
 * Example: "Cancelled: The Italian Place on Dec 8 at 7:00 PM has been cancelled."
 */
export function formatCancellationSms(data: CancellationSmsData): string {
  const dateStr = formatDateShort(data.date);
  const timeStr = formatTime(data.date);

  // Base message without restaurant name (matches AC2 example format)
  const baseWithoutName = `Cancelled:  on ${dateStr} at ${timeStr} has been cancelled.`;
  const remainingBudget = MAX_SMS_LENGTH - baseWithoutName.length;

  // Truncate restaurant name if needed
  const restaurantName = truncateRestaurantName(data.restaurantName, remainingBudget);

  const message = `Cancelled: ${restaurantName} on ${dateStr} at ${timeStr} has been cancelled.`;

  // Safety check
  if (message.length > MAX_SMS_LENGTH) {
    return message.substring(0, MAX_SMS_LENGTH);
  }

  return message;
}

/**
 * Format reminder SMS message
 * AC4: SMS Reminder Content (Story 5.4)
 *
 * Template: "Reminder: {restaurantName} tomorrow at {time}. Code: {confirmationCode}. See you soon!"
 *
 * Character budget:
 * - "Reminder: " = 10 chars
 * - " tomorrow at " = 13 chars
 * - Time (e.g., "7:00 PM") = 7-8 chars
 * - ". Code: " = 8 chars
 * - Confirmation code = 6-8 chars
 * - ". See you soon!" = 15 chars
 * - Total fixed: ~59 chars, leaving ~101 for restaurant name
 */
export function formatReminderSms(data: ReminderSmsData): string {
  const timeStr = formatTime(data.date);

  // Base message without restaurant name to calculate remaining budget
  const baseWithoutName = `Reminder:  tomorrow at ${timeStr}. Code: ${data.confirmationCode}. See you soon!`;
  const remainingBudget = MAX_SMS_LENGTH - baseWithoutName.length;

  // Truncate restaurant name if needed
  const restaurantName = truncateRestaurantName(data.restaurantName, remainingBudget);

  const message = `Reminder: ${restaurantName} tomorrow at ${timeStr}. Code: ${data.confirmationCode}. See you soon!`;

  // Safety check - should always fit now, but truncate if somehow over
  if (message.length > MAX_SMS_LENGTH) {
    return message.substring(0, MAX_SMS_LENGTH);
  }

  return message;
}

/**
 * Story 6.1: Format modification SMS message
 *
 * Template: "Updated: {restaurantName} now {date} at {time}. Code: {confirmationCode}"
 *
 * Character budget:
 * - "Updated: " = 9 chars
 * - " now " = 5 chars
 * - Date (e.g., "Dec 8") = ~5-6 chars
 * - " at " = 4 chars
 * - Time (e.g., "7:00 PM") = 7-8 chars
 * - ". Code: " = 8 chars
 * - Confirmation code = 6-8 chars
 * - Total fixed: ~44 chars, leaving ~116 for restaurant name
 */
export function formatModificationSms(data: ModificationSmsData): string {
  const dateStr = formatDateShort(data.date);
  const timeStr = formatTime(data.date);

  // Base message without restaurant name to calculate remaining budget
  const baseWithoutName = `Updated:  now ${dateStr} at ${timeStr}. Code: ${data.confirmationCode}`;
  const remainingBudget = MAX_SMS_LENGTH - baseWithoutName.length;

  // Truncate restaurant name if needed
  const restaurantName = truncateRestaurantName(data.restaurantName, remainingBudget);

  const message = `Updated: ${restaurantName} now ${dateStr} at ${timeStr}. Code: ${data.confirmationCode}`;

  // Safety check
  if (message.length > MAX_SMS_LENGTH) {
    return message.substring(0, MAX_SMS_LENGTH);
  }

  return message;
}

/**
 * Get message type based on notification type
 */
export type SmsMessageType = 'confirmation' | 'cancellation' | 'reminder' | 'modification';

/**
 * Format SMS message based on type
 */
export function formatSmsMessage(
  type: SmsMessageType,
  data: ConfirmationSmsData | CancellationSmsData | ReminderSmsData | ModificationSmsData,
): string {
  switch (type) {
    case 'confirmation':
      return formatConfirmationSms(data as ConfirmationSmsData);
    case 'cancellation':
      return formatCancellationSms(data as CancellationSmsData);
    case 'reminder':
      return formatReminderSms(data as ReminderSmsData);
    case 'modification':
      return formatModificationSms(data as ModificationSmsData);
    default:
      throw new Error(`Unknown SMS message type: ${type}`);
  }
}
