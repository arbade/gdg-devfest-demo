# Story 4.10: Add to Calendar Integration

**Status:** Done
**Story Points:** 2
**Priority:** P1 (Enhancement)
**Epic:** 4 - Availability & Booking

---

## Story

As a **diner**,
I want **to add my reservation to my calendar**,
So that **I don't forget my booking and have all the details readily available**.

---

## Acceptance Criteria

### AC1: Calendar Options Display

**Given** I have a confirmed reservation
**When** I click "Add to Calendar" button
**Then** I see options for:
- Google Calendar (opens in new tab)
- Apple Calendar (.ics download)
- Outlook (.ics download)
**And** the options are displayed in a dropdown or modal

### AC2: Google Calendar Integration

**Given** I select "Google Calendar"
**When** the new tab opens
**Then** Google Calendar shows pre-filled event with:
- Title: "{Meal type} at {Restaurant Name}" (e.g., "Dinner at The Olive Terrace")
- Location: Full restaurant address
- Date/time: Reservation slot with correct timezone
- Description: Confirmation code, party size, restaurant phone
**And** I can save the event to my calendar

### AC3: Apple/Outlook Calendar (.ics) Integration

**Given** I select "Apple Calendar" or "Outlook"
**When** the .ics file downloads
**Then** the file contains:
- Valid VCALENDAR format
- Event title with restaurant name
- Location field with full address
- Correct start/end times (floating local time, not UTC)
- Description with confirmation code and details
**And** the file opens in the default calendar app when clicked

### AC4: Calendar Event Details

**Given** a calendar event is created from any provider
**When** I view the event
**Then** it includes:
- Restaurant name in title
- Full street address in location
- Date and time matching my reservation
- Confirmation code clearly visible in description
- Restaurant phone number for contact
- Party size information

### AC5: Timezone Handling

**Given** I am booking from a different timezone than the restaurant
**When** I add to calendar
**Then** the event shows the correct local time at the restaurant location
**And** timezone is handled correctly (no time shift on calendar)
**And** ICS files use floating local time (not UTC Z suffix)

### AC6: Button Accessibility

**Given** I am using assistive technology
**When** I interact with the calendar button
**Then**:
- Button has accessible label "Add to Calendar"
- Dropdown menu is keyboard navigable (arrow keys, Enter, Escape)
- Focus is properly managed
- Screen reader announces options

### AC7: Error Handling

**Given** the calendar export fails (e.g., download blocked)
**When** an error occurs
**Then** user-friendly error message is displayed
**And** option to retry is provided
**And** error is logged for debugging

---

## Tasks / Subtasks

- [x] **Task 1: Verify Existing Calendar Export Utilities** (AC: 2, 3, 4, 5)
  - [x] 1.1: Review existing `calendar-export.ts` from Story 4.8
  - [x] 1.2: Verify Google Calendar URL generation works correctly
  - [x] 1.3: Verify ICS file generation uses floating local time
  - [x] 1.4: Ensure VTIMEZONE handling is correct (Issue #2 from Story 4.8)
  - [x] 1.5: Add tests for edge cases (DST, timezone boundaries)

- [x] **Task 2: Enhance Calendar Dropdown Component** (AC: 1, 6)
  - [x] 2.1: Review existing calendar dropdown in BookingConfirmation
  - [x] 2.2: Ensure keyboard navigation works (arrow keys, Enter, Escape)
  - [x] 2.3: Verify ARIA roles and labels are correct
  - [x] 2.4: Add focus trap within dropdown
  - [x] 2.5: Style dropdown to match design system

- [x] **Task 3: Implement Standalone Calendar Button** (AC: 1)
  - [x] 3.1: Create reusable `AddToCalendarButton` component
  - [x] 3.2: Accept reservation data as props
  - [x] 3.3: Implement dropdown with three calendar options
  - [x] 3.4: Export component for use outside confirmation screen
  - [x] 3.5: Support use on My Reservations page (Story 6.5)

- [x] **Task 4: Improve Event Description Content** (AC: 4)
  - [x] 4.1: Include confirmation code prominently in description
  - [x] 4.2: Add party size information
  - [x] 4.3: Add restaurant phone number
  - [x] 4.4: Add special requests if present
  - [x] 4.5: Format description for readability

- [x] **Task 5: Implement Error Handling** (AC: 7)
  - [x] 5.1: Add try-catch around calendar operations
  - [x] 5.2: Return CalendarOperationResult with success/error
  - [x] 5.3: Display user-friendly error messages
  - [x] 5.4: Add retry functionality
  - [x] 5.5: Log errors for debugging

- [x] **Task 6: Write Tests** (All ACs)
  - [x] 6.1: Unit tests for Google Calendar URL generation
  - [x] 6.2: Unit tests for ICS file content validation
  - [x] 6.3: Unit tests for timezone handling edge cases
  - [x] 6.4: Unit tests for AddToCalendarButton component
  - [x] 6.5: Integration tests for full calendar flow
  - [x] 6.6: Accessibility tests for keyboard navigation

---

## Dev Notes

### Architecture Context

**From Architecture Document (ADR-005 - Frontend Architecture):**

- Component library: shadcn/ui with custom theming
- State management: TanStack Query for server state
- UI patterns: Dropdown menus from Radix UI primitives

**From Previous Story Intelligence (Story 4.8 - Booking Confirmation):**

- Calendar export utilities already exist in `apps/web/lib/calendar-export.ts`
- Code Review Issue #2 was fixed: ICS now uses floating local time
- Code Review Issue #6 was fixed: URL.revokeObjectURL delayed by 1 second
- Code Review Issue #7 was fixed: Meal type derived from time
- Implementation exists in `BookingConfirmation.tsx:445-476`

### Existing Implementation

**Calendar Export Utility (apps/web/lib/calendar-export.ts):**

```typescript
// Already implemented in Story 4.8
export function generateGoogleCalendarUrl(event: CalendarEvent): string;
export function generateICSContent(event: CalendarEvent): string;
export function downloadICSFile(event: CalendarEvent, filename: string): CalendarOperationResult;
export function getMealTypeFromTime(hour: number): string; // Returns "Breakfast" | "Lunch" | "Dinner"
```

**Calendar Event Interface:**
```typescript
interface CalendarEvent {
  title: string;
  description: string;
  location: string;
  startTime: Date;
  endTime: Date;
}

interface CalendarOperationResult {
  success: boolean;
  error?: string;
}
```

**Current Dropdown Implementation (BookingConfirmation.tsx):**

The calendar dropdown in Story 4.8 already includes:
- Google Calendar URL generation
- ICS download for Apple/Outlook
- Keyboard navigation (Issue #5 fixed)
- Error handling with CalendarOperationResult (Issue #3 fixed)

### What This Story Adds

Story 4.8 implemented calendar export as part of the confirmation screen. This story:

1. **Extracts as Reusable Component** - `AddToCalendarButton` for use elsewhere
2. **Adds to My Reservations Page** - Will be used in Story 6.5
3. **Verifies & Hardens** - Additional edge case testing
4. **Ensures Accessibility** - Full WCAG compliance verification

### Technical Implementation

**Reusable AddToCalendarButton Component:**
```typescript
// apps/web/components/booking/AddToCalendarButton.tsx
interface AddToCalendarButtonProps {
  reservation: {
    confirmationCode: string;
    restaurant: {
      name: string;
      address: {
        street: string;
        city: string;
        state: string;
        postalCode: string;
      };
      phone: string;
    };
    slotStart: string;
    slotEnd: string;
    partySize: number;
    specialRequests?: string;
  };
  /** Optional custom trigger button */
  trigger?: React.ReactNode;
  /** Size variant */
  size?: 'sm' | 'default' | 'lg';
}
```

**Usage Example:**
```tsx
<AddToCalendarButton
  reservation={reservationData}
  size="default"
/>
```

### File Structure

**Files to Create:**
```
apps/web/
├── components/booking/
│   ├── AddToCalendarButton.tsx    # New reusable component
│   └── __tests__/
│       └── AddToCalendarButton.test.tsx
```

**Files to Modify:**
```
apps/web/
├── components/booking/
│   └── BookingConfirmation.tsx    # Refactor to use AddToCalendarButton
├── lib/
│   ├── calendar-export.ts         # Add any missing helpers
│   └── __tests__/
│       └── calendar-export.test.ts # Add edge case tests
```

### Integration Points

1. **Story 4.8 (Confirmation Screen)** - Extracts calendar functionality
2. **Story 6.5 (My Reservations)** - Will use AddToCalendarButton
3. **Story 4.9 (Toast)** - Toast should not block calendar dropdown

### Shared Types Reference

**From packages/shared-types (reservation.ts):**
```typescript
export interface ReservationResponse {
  id: string;
  confirmationCode: string;
  status: ReservationStatus;
  restaurant: {
    id: string;
    name: string;
    address: RestaurantAddress;
    phone: string;
  };
  slotStart: string;
  slotEnd: string;
  partySize: number;
  guestInfo: GuestInfo;
  specialRequests?: string;
}
```

### Error States

| Scenario | Handling |
|----------|----------|
| ICS download blocked | Show error toast, offer Google Calendar alternative |
| Google Calendar popup blocked | Show error with instructions to allow popups |
| Invalid reservation data | Disable button, show tooltip |
| Clipboard access denied (for copy) | Show manual copy instructions |

### Accessibility Requirements

- Dropdown trigger has `aria-haspopup="menu"` and `aria-expanded`
- Menu items have `role="menuitem"`
- Arrow keys navigate menu items
- Enter/Space activates selection
- Escape closes dropdown and returns focus
- Focus trap within open dropdown
- Screen reader announces "3 calendar options available"

### Testing Strategy

**Unit Tests:**
- Google Calendar URL contains correct parameters
- ICS content is valid VCALENDAR format
- ICS uses floating time (no Z suffix)
- Meal type derived correctly from hour
- Event description contains all required info

**Integration Tests:**
- Full flow from button click to file download
- Google Calendar opens in new tab

**Accessibility Tests:**
- Keyboard navigation works
- ARIA attributes are correct
- Focus management is proper

### References

- [Source: docs/architecture.md#ADR-005] - Frontend patterns
- [Source: docs/ux-design-specification.md#Interaction-Patterns] - Calendar interaction
- [Source: docs/epics.md#Story-4.10] - Original story requirements
- [Source: docs/sprint-artifacts/4-8-booking-confirmation-screen.md] - Existing implementation
- [ICS File Format Spec](https://icalendar.org/iCalendar-RFC-5545/) - RFC 5545
- [Google Calendar URL Params](https://github.com/nickvdyck/google-calendar-url) - URL format

---

## Definition of Done

- [x] AddToCalendarButton component is reusable
- [x] Google Calendar URL opens with correct event details
- [x] ICS file downloads and opens in calendar apps
- [x] Timezone handling is correct (floating local time)
- [x] Event description includes confirmation code, phone, party size
- [x] Dropdown is fully keyboard accessible
- [x] Error handling shows user-friendly messages
- [x] Unit tests cover all functionality
- [x] Accessibility tests pass
- [x] Component exported for use in My Reservations (Story 6.5)

---

## Out of Scope

- Native mobile calendar API integration (future enhancement)
- Push notification reminders (Story 5.4)
- Calendar sync/updates when reservation is modified (future)
- Microsoft Outlook native API (uses ICS instead)
- Recurring reservation calendar events

---

## Dev Agent Record

### Context Reference

- Previous Story: 4-9-in-app-confirmation-toast.md (done, toast integration)
- Previous Story: 4-8-booking-confirmation-screen.md (done, calendar already implemented)
- Epic Context: Epic 4 - Availability & Booking
- Dependencies: Story 4.8 (Confirmation Screen - provides base implementation)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Clean implementation

### Completion Notes List

- Verified existing calendar-export.ts utilities from Story 4.8 (Google Calendar URL, ICS file generation)
- Added 4 timezone edge case tests (DST, year boundary, midnight, long reservations)
- Enhanced BookingConfirmation tests with keyboard navigation coverage (4 new tests)
- Created reusable AddToCalendarButton component with full accessibility support
- Component supports custom triggers, size variants, and success/error callbacks
- Created barrel file for booking components export
- Added comprehensive error handling tests
- 105 calendar-related tests passing, 951 total tests passing

### File List

**Files Created:**
- `apps/web/components/booking/AddToCalendarButton.tsx` - Reusable calendar button component
- `apps/web/components/booking/index.ts` - Barrel file for booking components
- `apps/web/__tests__/components/booking/AddToCalendarButton.test.tsx` - 22 tests

**Files Modified:**
- `apps/web/__tests__/lib/calendar-export.test.ts` - Added 10 new tests (timezone edge cases, error handling)
- `apps/web/__tests__/components/booking/BookingConfirmation.test.tsx` - Added 4 keyboard navigation tests

---

## Change Log

| Date       | Change                               | Author     |
| ---------- | ------------------------------------ | ---------- |
| 2025-12-06 | Story created with comprehensive context | SM Agent   |
| 2025-12-06 | Implementation complete - all tasks done, 105 tests passing | Dev Agent  |
| 2025-12-06 | Code review: Fixed 5 issues (1 HIGH, 3 MED, 1 LOW), 90 calendar tests passing | Dev Agent  |

---

_Story complete - code review passed._
