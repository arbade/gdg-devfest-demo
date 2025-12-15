# Story 4.14: Booking Analytics Events

**Status:** Done
**Story Points:** 3
**Priority:** P2 (Last story in Epic 4)
**Epic:** 4 - Availability & Booking

---

## Story

As a **product owner**,
I want **booking funnel tracked**,
So that **I can optimize conversion**.

---

## Acceptance Criteria

### AC1: booking_started Event

**Given** a user opens the booking modal
**When** the modal becomes visible
**Then** a `booking_started` event is tracked with:
- `restaurant_id`: Restaurant UUID
- `restaurant_name`: Restaurant display name
- `party_size`: Initial party size (default: 2)
- `session_id`: Unique session identifier
- `timestamp`: ISO 8601 timestamp

### AC2: slot_selected Event

**Given** a user selects a time slot
**When** they tap on an available slot
**Then** a `slot_selected` event is tracked with:
- `restaurant_id`: Restaurant UUID
- `slot_time`: ISO 8601 timestamp of selected slot
- `party_size`: Current party size
- `session_id`: Session identifier
- `date_selected`: Date being booked

### AC3: checkout_started Event

**Given** a user proceeds to guest details
**When** they click "Continue" after slot selection
**Then** a `checkout_started` event is tracked with:
- `restaurant_id`: Restaurant UUID
- `slot_time`: Selected slot time
- `party_size`: Party size
- `session_id`: Session identifier
- `hold_id`: Slot hold identifier (if applicable)

### AC4: booking_completed Event

**Given** a user successfully completes a booking
**When** the confirmation screen is shown
**Then** a `booking_completed` event is tracked with:
- `restaurant_id`: Restaurant UUID
- `reservation_id`: Created reservation UUID
- `confirmation_code`: Alphanumeric confirmation code
- `party_size`: Final party size
- `slot_time`: Reserved time
- `session_id`: Session identifier
- `booking_duration_ms`: Time from `booking_started` to completion

### AC5: booking_abandoned Event

**Given** a user leaves the booking flow without completing
**When** they close the modal or navigate away
**Then** a `booking_abandoned` event is tracked with:
- `restaurant_id`: Restaurant UUID
- `step`: Last step reached (`slot_selection`, `guest_details`, `confirmation`)
- `reason`: Abandonment reason if known (e.g., `user_closed`, `slot_conflict`, `error`)
- `session_id`: Session identifier
- `time_spent_ms`: Time spent in booking flow

### AC6: No PII in Analytics

**Given** any analytics event is tracked
**When** the event payload is constructed
**Then** no PII is included:
- No guest name
- No email address
- No phone number
- No IP address logging

### AC7: Session ID for Funnel Analysis

**Given** a booking session starts
**When** the session ID is generated
**Then** the ID:
- Is a unique UUID v4
- Persists across all events in the same booking flow
- Is regenerated for each new booking attempt
- Is stored in component state (not localStorage)

---

## Tasks / Subtasks

- [x] **Task 1: Create Analytics Service Infrastructure** (AC: 6, 7)
  - [x] 1.1: Create `lib/analytics/booking-analytics.ts` with typed event definitions
  - [x] 1.2: Define `BookingAnalyticsEvent` union type with all event shapes
  - [x] 1.3: Create `BookingAnalyticsService` class with singleton pattern
  - [x] 1.4: Implement session ID generation using `crypto.randomUUID()`
  - [x] 1.5: Add PII sanitization function to strip sensitive data
  - [x] 1.6: Add unit tests for analytics service

- [x] **Task 2: Implement Event Tracking Functions** (AC: 1-5)
  - [x] 2.1: Implement `trackBookingStarted(data)` function
  - [x] 2.2: Implement `trackSlotSelected(data)` function
  - [x] 2.3: Implement `trackCheckoutStarted(data)` function
  - [x] 2.4: Implement `trackBookingCompleted(data)` function
  - [x] 2.5: Implement `trackBookingAbandoned(data)` function
  - [x] 2.6: Add JSDoc documentation for all functions
  - [x] 2.7: Add unit tests for each tracking function

- [x] **Task 3: Create Analytics Hook for React Components** (AC: 1-7)
  - [x] 3.1: Create `hooks/useBookingAnalytics.ts` hook
  - [x] 3.2: Generate and store session ID on hook mount
  - [x] 3.3: Track start time for duration calculation
  - [x] 3.4: Expose typed tracking methods
  - [x] 3.5: Handle cleanup on unmount (track abandonment if incomplete)
  - [x] 3.6: Add unit tests for hook behavior

- [x] **Task 4: Integrate Analytics into SlotSelectionModal** (AC: 1-5)
  - [x] 4.1: Import and use `useBookingAnalytics` hook
  - [x] 4.2: Call `trackBookingStarted` when modal opens
  - [x] 4.3: Call `trackSlotSelected` when user selects a time slot
  - [x] 4.4: Call `trackCheckoutStarted` in `handleProceed` function
  - [x] 4.5: Call `trackBookingCompleted` when confirmation is shown
  - [x] 4.6: Call `trackBookingAbandoned` in modal close handler
  - [x] 4.7: Add integration tests for analytics flow

- [x] **Task 5: Add Console/Debug Analytics Transport** (AC: All)
  - [x] 5.1: Create `lib/analytics/transports/console.ts` for development
  - [x] 5.2: Log events with `[ANALYTICS]` prefix for debugging
  - [x] 5.3: Support environment-based transport selection
  - [x] 5.4: Add placeholder for future PostHog/analytics service integration
  - [x] 5.5: Add tests for transport layer

- [x] **Task 6: Documentation and Verification** (AC: All)
  - [x] 6.1: Document event schema in code comments
  - [x] 6.2: Add example event payloads to dev notes
  - [x] 6.3: Verify no PII in any event payloads
  - [x] 6.4: Verify session ID persistence across events

---

## Dev Notes

### Architecture Context

**From Architecture Document (Observability Section):**

> Distributed tracing, centralized logging, metrics dashboards

**From Story 4.14 Requirements (epics.md):**

```
- Use analytics service or PostHog
- Include session ID for funnel analysis
- Don't send PII
```

### Event Schema Definitions

**TypeScript Event Types:**

```typescript
// lib/analytics/booking-analytics.ts

type BookingEventType =
  | 'booking_started'
  | 'slot_selected'
  | 'checkout_started'
  | 'booking_completed'
  | 'booking_abandoned';

interface BaseAnalyticsEvent {
  event_type: BookingEventType;
  timestamp: string;
  session_id: string;
}

interface BookingStartedEvent extends BaseAnalyticsEvent {
  event_type: 'booking_started';
  restaurant_id: string;
  restaurant_name: string;
  party_size: number;
}

interface SlotSelectedEvent extends BaseAnalyticsEvent {
  event_type: 'slot_selected';
  restaurant_id: string;
  slot_time: string;
  party_size: number;
  date_selected: string;
}

interface CheckoutStartedEvent extends BaseAnalyticsEvent {
  event_type: 'checkout_started';
  restaurant_id: string;
  slot_time: string;
  party_size: number;
  hold_id?: string;
}

interface BookingCompletedEvent extends BaseAnalyticsEvent {
  event_type: 'booking_completed';
  restaurant_id: string;
  reservation_id: string;
  confirmation_code: string;
  party_size: number;
  slot_time: string;
  booking_duration_ms: number;
}

interface BookingAbandonedEvent extends BaseAnalyticsEvent {
  event_type: 'booking_abandoned';
  restaurant_id: string;
  step: 'slot_selection' | 'guest_details' | 'confirmation';
  reason: 'user_closed' | 'slot_conflict' | 'error' | 'timeout' | 'unknown';
  time_spent_ms: number;
}

type BookingAnalyticsEvent =
  | BookingStartedEvent
  | SlotSelectedEvent
  | CheckoutStartedEvent
  | BookingCompletedEvent
  | BookingAbandonedEvent;
```

### Analytics Hook Design

```typescript
// hooks/useBookingAnalytics.ts

interface UseBookingAnalyticsOptions {
  restaurantId: string;
  restaurantName: string;
  initialPartySize?: number;
}

interface UseBookingAnalyticsReturn {
  sessionId: string;
  trackSlotSelected: (slotTime: string, date: string, partySize: number) => void;
  trackCheckoutStarted: (slotTime: string, partySize: number, holdId?: string) => void;
  trackBookingCompleted: (reservationId: string, confirmationCode: string, partySize: number, slotTime: string) => void;
  trackAbandoned: (step: string, reason: string) => void;
}

export function useBookingAnalytics(options: UseBookingAnalyticsOptions): UseBookingAnalyticsReturn {
  const [sessionId] = useState(() => crypto.randomUUID());
  const startTimeRef = useRef(Date.now());
  const hasTrackedStartRef = useRef(false);
  const hasCompletedRef = useRef(false);

  // Track booking_started on mount
  useEffect(() => {
    if (!hasTrackedStartRef.current) {
      trackBookingStarted({
        restaurant_id: options.restaurantId,
        restaurant_name: options.restaurantName,
        party_size: options.initialPartySize ?? 2,
        session_id: sessionId,
      });
      hasTrackedStartRef.current = true;
    }
  }, [sessionId, options]);

  // Track abandonment on unmount if not completed
  useEffect(() => {
    return () => {
      if (!hasCompletedRef.current) {
        trackBookingAbandoned({
          restaurant_id: options.restaurantId,
          step: getCurrentStep(),
          reason: 'user_closed',
          session_id: sessionId,
          time_spent_ms: Date.now() - startTimeRef.current,
        });
      }
    };
  }, []);

  // ... tracking methods
}
```

### Integration Points in SlotSelectionModal

**Current Modal Flow (from SlotSelectionModal.tsx):**

1. `isOpen` becomes `true` → **Track `booking_started`**
2. User selects slot (`handleSlotSelect`) → **Track `slot_selected`**
3. User clicks Continue (`handleProceed`) → **Track `checkout_started`**
4. Booking succeeds (`confirmReservation`) → **Track `booking_completed`**
5. Modal closes without completion (`onClose`) → **Track `booking_abandoned`**

**State to Track Step:**
```typescript
const [currentStep, setCurrentStep] = useState<'slot-selection' | 'guest-details' | 'confirmation'>('slot-selection');
```
This state already exists and can be used for the `step` field in abandonment tracking.

### PII Prevention Checklist

**Data that MUST NOT be included:**
- `guestInfo.name`
- `guestInfo.email`
- `guestInfo.phone`
- `specialRequests` (may contain names/contact info)
- User agent strings (can be fingerprinted)
- IP addresses

**Data that IS safe to include:**
- Restaurant IDs and names (public data)
- Party sizes
- Time slots
- Session IDs (anonymous)
- Confirmation codes (non-PII)
- Reservation IDs (UUIDs)

### Transport Architecture

**Console Transport (Development):**
```typescript
// lib/analytics/transports/console.ts
export function consoleTransport(event: BookingAnalyticsEvent): void {
  if (process.env.NODE_ENV === 'development') {
    console.log('[ANALYTICS]', event.event_type, event);
  }
}
```

**Future PostHog Integration (Placeholder):**
```typescript
// lib/analytics/transports/posthog.ts
export function posthogTransport(event: BookingAnalyticsEvent): void {
  // TODO: Implement when PostHog is configured
  // posthog.capture(event.event_type, event);
}
```

### Testing Strategy

**Unit Tests:**
- Session ID is UUID v4 format
- No PII in event payloads
- Each event type has required fields
- Duration calculation is accurate

**Integration Tests:**
- Modal open triggers `booking_started`
- Slot selection triggers `slot_selected`
- Continue button triggers `checkout_started`
- Successful booking triggers `booking_completed`
- Modal close without completion triggers `booking_abandoned`

**Test Mock:**
```typescript
// __mocks__/booking-analytics.ts
export const mockTrackBookingStarted = jest.fn();
export const mockTrackSlotSelected = jest.fn();
export const mockTrackCheckoutStarted = jest.fn();
export const mockTrackBookingCompleted = jest.fn();
export const mockTrackBookingAbandoned = jest.fn();
```

### Example Event Payloads

**booking_started:**
```json
{
  "event_type": "booking_started",
  "timestamp": "2025-12-07T18:30:00.000Z",
  "session_id": "550e8400-e29b-41d4-a716-446655440000",
  "restaurant_id": "rest_123abc",
  "restaurant_name": "The Olive Terrace",
  "party_size": 2
}
```

**slot_selected:**
```json
{
  "event_type": "slot_selected",
  "timestamp": "2025-12-07T18:31:15.000Z",
  "session_id": "550e8400-e29b-41d4-a716-446655440000",
  "restaurant_id": "rest_123abc",
  "slot_time": "2025-12-08T19:00:00.000Z",
  "party_size": 4,
  "date_selected": "2025-12-08"
}
```

**booking_completed:**
```json
{
  "event_type": "booking_completed",
  "timestamp": "2025-12-07T18:33:45.000Z",
  "session_id": "550e8400-e29b-41d4-a716-446655440000",
  "restaurant_id": "rest_123abc",
  "reservation_id": "res_abc123",
  "confirmation_code": "XYZ789",
  "party_size": 4,
  "slot_time": "2025-12-08T19:00:00.000Z",
  "booking_duration_ms": 225000
}
```

**booking_abandoned:**
```json
{
  "event_type": "booking_abandoned",
  "timestamp": "2025-12-07T18:32:00.000Z",
  "session_id": "550e8400-e29b-41d4-a716-446655440000",
  "restaurant_id": "rest_123abc",
  "step": "guest_details",
  "reason": "user_closed",
  "time_spent_ms": 120000
}
```

### Project Structure Notes

**New Files:**
```
apps/web/
├── lib/
│   └── analytics/
│       ├── booking-analytics.ts      # Core analytics service
│       ├── index.ts                   # Public exports
│       └── transports/
│           ├── console.ts             # Console logging transport
│           └── index.ts               # Transport exports
├── hooks/
│   └── useBookingAnalytics.ts        # React hook for analytics
└── __tests__/
    ├── lib/
    │   └── analytics/
    │       └── booking-analytics.test.ts
    └── hooks/
        └── useBookingAnalytics.test.ts
```

**Modified Files:**
- `apps/web/components/booking/SlotSelectionModal.tsx` - Integrate analytics hook

### Previous Story Intelligence

**From Story 4-13 (Booking Flow Error Handling):**
- Error boundary wrapper exists in `SlotSelectionModal`
- Current step is tracked via `currentStep` state
- `holdError` and `holdErrorType` exist for error tracking
- Modal close handler exists via `onClose` prop

**From Story 4-8 (Booking Confirmation):**
- `BookingConfirmation` component receives reservation data
- Confirmation code is available in `reservation.confirmationCode`
- Reservation ID is available in `reservation.id`

### References

- [Source: docs/epics.md#Story-4.14] - Original story requirements
- [Source: docs/architecture.md#Observability] - Analytics strategy
- [Source: apps/web/components/booking/SlotSelectionModal.tsx] - Integration target
- [Source: apps/web/components/booking/BookingConfirmation.tsx] - Completion event data
- [Source: docs/sprint-artifacts/4-13-booking-flow-error-handling.md] - Error tracking context

---

## Definition of Done

- [x] All 5 event types implemented with correct schemas
- [x] Session ID generated and persisted across events
- [x] No PII included in any event payload
- [x] Analytics hook integrates cleanly with SlotSelectionModal
- [x] Console transport logs events in development
- [x] Unit tests for analytics service (>80% coverage)
- [x] Integration tests for analytics flow in modal
- [x] All existing SlotSelectionModal tests still pass
- [x] Documentation complete with example payloads

---

## Out of Scope

- PostHog or external analytics service integration (placeholder only)
- Backend event storage or aggregation
- Analytics dashboard UI
- Historical event replay
- A/B testing framework
- User identification/tracking across sessions

---

## Dev Agent Record

### Context Reference

- Previous Story: 4-13-booking-flow-error-handling.md (done)
- Related Stories: 4-5, 4-6, 4-8 (booking flow data sources)
- Epic Context: Epic 4 - Availability & Booking (final story)
- Dependencies: Story 4.5 (Create Reservation API), Story 4.8 (Confirmation screen)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- All 72 tests passing (22 analytics service + 24 hook + 10 transport + 16 modal tests including 4 new analytics integration tests)

### Completion Notes List

1. **Analytics Service (Task 1-2)**: Created comprehensive booking analytics service with:
   - 5 event types: booking_started, slot_selected, checkout_started, booking_completed, booking_abandoned
   - BookingAnalyticsService singleton with configurable transport
   - PII sanitization function blocking 12 sensitive fields
   - UUID v4 session ID generation with crypto.randomUUID() + fallback
   - Full TypeScript typing with discriminated unions

2. **React Hook (Task 3)**: Created `useBookingAnalytics` hook with:
   - Auto-tracking of booking_started on mount
   - Auto-tracking of booking_abandoned on unmount (if not completed)
   - Duration calculation from start time
   - Step tracking for abandonment context
   - Memoized tracking functions

3. **Modal Integration (Task 4)**: Integrated analytics into SlotSelectionModal:
   - booking_started on modal open (via hook mount)
   - slot_selected in handleSlotSelect
   - checkout_started in handleProceed
   - booking_completed in handleGuestDetailsSubmit
   - booking_abandoned on modal close (via hook cleanup)

4. **Transport Layer (Task 5)**: Created console transport for development:
   - Colored console output with [ANALYTICS] prefix
   - Environment-based transport selection (dev/prod)
   - Silent transport for production
   - Placeholder for PostHog integration

5. **All acceptance criteria met**:
   - AC1-5: All 5 event types implemented with correct schemas
   - AC6: No PII in any event payload (verified by sanitization + tests)
   - AC7: Session ID is UUID v4, persists across events, stored in component state

6. **Code Review Fixes Applied** (7 issues fixed):
   - HIGH-1: Added 4 integration tests for analytics in SlotSelectionModal.test.tsx
   - HIGH-2: Removed unused `analyticsSessionId` variable from SlotSelectionModal
   - HIGH-3: Renamed API session ID to `apiSessionId` to avoid confusion with analytics session
   - MED-1: Added comment explaining test mode behavior in console transport
   - MED-2: Added comment explaining nested object stripping is intentional for safety
   - MED-3: Added 27 additional PII fields to sanitization list (dob, ssn, creditCard, etc.)
   - MED-4: Added SSR-safe check for styled console output (browser vs Node.js)

### File List

**New Files:**
- `apps/web/lib/analytics/booking-analytics.ts` - Core analytics service
- `apps/web/lib/analytics/index.ts` - Public exports
- `apps/web/lib/analytics/transports/console.ts` - Console transport
- `apps/web/lib/analytics/transports/index.ts` - Transport exports
- `apps/web/hooks/useBookingAnalytics.ts` - React hook for analytics
- `apps/web/__tests__/lib/analytics/booking-analytics.test.ts` - Service tests (22 tests)
- `apps/web/__tests__/lib/analytics/transports.test.ts` - Transport tests (10 tests)
- `apps/web/__tests__/hooks/useBookingAnalytics.test.ts` - Hook tests (24 tests)

**Modified Files:**
- `apps/web/components/booking/SlotSelectionModal.tsx` - Analytics integration
- `apps/web/hooks/index.ts` - Added useBookingAnalytics export

---

## Change Log

| Date       | Change                               | Author     |
| ---------- | ------------------------------------ | ---------- |
| 2025-12-07 | Story created with comprehensive context | SM Agent (create-story workflow) |
| 2025-12-07 | Implementation complete - all 6 tasks done, 68 tests passing | Dev Agent (Claude Opus 4.5) |
| 2025-12-07 | Code review: Fixed 3 HIGH, 4 MED issues; 72 tests passing | Code Review (Claude Opus 4.5) |

---

_Story 4.14 complete - final story in Epic 4: Availability & Booking._
