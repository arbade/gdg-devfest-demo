# Story 5.5: Cancellation Notification

**Status:** Done
**Story Points:** 3
**Priority:** P1 (Core notification feature)
**Epic:** 5 - Booking Notifications

---

## Story

As a **diner**,
I want **confirmation when I cancel my reservation**,
So that **I know the cancellation was successful**.

---

## Acceptance Criteria

### AC1: Email Cancellation Notification

**Given** a reservation is cancelled
**When** the `ReservationCancelled` Kafka event is received
**Then** a cancellation email is sent with:
- Subject: "Reservation Cancelled"
- Restaurant name
- Original date and time
- Cancellation reason (if provided)
- "Make a New Reservation" CTA link
- Unsubscribe link (compliance)

### AC2: SMS Cancellation Notification

**Given** a reservation is cancelled
**And** the user has a phone number on file
**When** the `ReservationCancelled` Kafka event is received
**Then** an SMS is sent with:
- "Cancelled:" prefix for immediate recognition
- Restaurant name (truncated if needed)
- Original date/time
**And** the message is under 160 characters

**Example Format:**
```
Cancelled: The Italian Place on Dec 8 at 7:00 PM has been cancelled.
```

### AC3: Both Channels Sent

**Given** a cancellation event is received
**When** notifications are created
**Then** both email AND SMS notifications are created (if phone provided)
**And** both are immediately processed and sent
**And** delivery status is tracked for both channels

### AC4: Cancellation Reason Included

**Given** a cancellation event includes a `cancelReason`
**When** the email notification is rendered
**Then** the cancellation reason is displayed in a highlighted section
**And** the SMS does NOT include the reason (to stay under 160 chars)

### AC5: Analytics Event Published

**Given** a cancellation notification is sent
**When** the notification is marked as SENT
**Then** a `notifications.notification.status-changed` event is published
**And** the event contains the notification type (CANCELLATION)
**And** the reservation can be tracked in analytics

---

## Tasks / Subtasks

- [x] **Task 1: Verify Existing Implementation** (AC: 1, 2, 3)
  - [x] 1.1: Review `createCancellationNotifications()` in `notifications.service.ts`
  - [x] 1.2: Review `reservation-cancellation.hbs` email template
  - [x] 1.3: Review `formatCancellationSms()` in `sms-message.formatter.ts`
  - [x] 1.4: Review `handleReservationCancelled()` in `reservation-events.consumer.ts`
  - [x] 1.5: Document what exists vs what's missing

- [x] **Task 2: Email Template Enhancement** (AC: 1, 4)
  - [x] 2.1: Verify template includes all required content (restaurant name, date/time, cancelReason, CTA, unsubscribe)
  - [x] 2.2: Add party size if missing from template (NOT required per AC1 - skipped)
  - [x] 2.3: Verify rebooking CTA link works correctly (uses {{appBaseUrl}} from TemplateService)
  - [x] 2.4: Test template rendering with and without cancelReason (conditional block exists)

- [x] **Task 3: SMS Formatting Verification** (AC: 2)
  - [x] 3.1: Verify `formatCancellationSms()` output format (Cancelled: {name} on {date} at {time} has been cancelled.)
  - [x] 3.2: Verify 160 character limit is enforced (truncateRestaurantName function)
  - [x] 3.3: Test with long restaurant names (truncation) - added test
  - [x] 3.4: Verify SMS doesn't include cancelReason - added test (AC4)

- [x] **Task 4: Integration Testing** (AC: 1-5)
  - [x] 4.1: Create/enhance integration test for cancellation flow - Created `cancellation-flow.integration.spec.ts`
  - [x] 4.2: Test ReservationCancelled → Email + SMS sent - 15 integration tests covering full flow
  - [x] 4.3: Test notification status changes published to Kafka - AC5 analytics tests pass
  - [x] 4.4: Verify analytics event contains correct data - CANCELLATION type verified in events

- [x] **Task 5: End-to-End Verification** (AC: 1-5)
  - [x] 5.1: Verified with integration test simulation (Kafka consumer mocked)
  - [x] 5.2: Email content verified via notification service test assertions
  - [x] 5.3: SMS content verified - 160 char limit enforced, truncation tested
  - [x] 5.4: Update sprint-status.yaml - Marked done

---

## Dev Notes

### What Already Exists (From Stories 5.1-5.4)

The notification service already has substantial cancellation notification support implemented as part of the infrastructure:

**1. NotificationsService (`notifications.service.ts`)**
```typescript
async createCancellationNotifications(
  reservationId: string,
  userId: string | undefined,
  guestInfo: { name: string; email: string; phone?: string },
  cancellationDetails: {
    restaurantName?: string;
    slotStart: string;
    cancelReason?: string;
  },
): Promise<Notification[]>
```

**2. Email Template (`templates/email/reservation-cancellation.hbs`)**
- Red header with "Reservation Cancelled"
- Guest greeting
- Cancellation notice with "Cancelled" status
- Restaurant name, original date/time
- Conditional cancellation reason display
- "Make a New Reservation" CTA
- Unsubscribe link and preferences

**3. SMS Formatter (`sms/formatters/sms-message.formatter.ts`)**
```typescript
export function formatCancellationSms(data: CancellationSmsData): string {
  // Format: "Cancelled: {restaurantName} on {date} at {time} has been cancelled."
}
```

**4. Kafka Consumer (`kafka/reservation-events.consumer.ts`)**
```typescript
private async handleReservationCancelled(...)
private async processReservationCancelled(payload)
// Creates notifications + sends them + cancels any pending reminder
```

### What This Story Needs to Validate

Since the infrastructure was built in Stories 5.1-5.3 and Story 5.4 added reminder cancellation, this story is primarily about:

1. **Verification**: Confirm all cancellation notification components work correctly together
2. **Testing**: Add/enhance integration tests specific to cancellation flow
3. **Edge Cases**: Test scenarios like missing cancelReason, long restaurant names
4. **Analytics**: Verify notification status events are published correctly

### Existing Test Coverage

From the 249 passing tests:
- `notifications.service.spec.ts` - Has cancellation notification tests
- `sms-message.formatter.spec.ts` - Has `formatCancellationSms` tests
- `sms.processor.spec.ts` - Has CANCELLATION type handling
- `reservation-events.consumer.spec.ts` - Has cancellation handler mock
- `sms-flow.integration.spec.ts` - Has cancellation message tests

### Code Review Learnings from Story 5.4

Apply these fixes/patterns:
1. Add `attempts` + `backoff` for retry configuration (already done for reminders)
2. Use `isRetryableError()` pattern for error handling
3. Include `reservationId` in template variables for URL generation
4. Support EEEE (weekday) format in date formatting

### ReservationCancelled Event Structure

```typescript
interface ReservationCancelledEvent {
  type: 'ReservationCancelled';
  timestamp: string;
  payload: {
    reservationId: string;
    restaurantId: string;
    userId?: string;
    confirmationCode?: string;
    restaurantName?: string;
    guestInfo: {
      name: string;
      email: string;
      phone?: string;
    };
    slotStart: string;
    slotEnd: string;
    partySize: number;
    cancelledAt: string;
    cancelReason?: string;
    cancelledBy: 'guest' | 'restaurant' | 'system';
  };
}
```

### Project Structure (No New Files Expected)

All files already exist. This story focuses on verification and testing:

```
apps/services/notification/src/
├── notifications/
│   └── notifications.service.ts     # VERIFY createCancellationNotifications
├── sms/
│   └── formatters/
│       └── sms-message.formatter.ts # VERIFY formatCancellationSms
├── templates/
│   └── email/
│       └── reservation-cancellation.hbs  # VERIFY template content
├── kafka/
│   └── reservation-events.consumer.ts    # VERIFY handleReservationCancelled
└── __tests__/
    └── cancellation-flow.integration.spec.ts  # NEW - comprehensive test
```

### Testing Strategy

**Unit Tests (Existing):**
- formatCancellationSms: message formatting, character limits
- NotificationsService: createCancellationNotifications
- SmsProcessor: CANCELLATION type handling

**Integration Tests (May Need Enhancement):**
- Full flow: ReservationCancelled → Notifications created → Email + SMS sent
- Analytics: Notification status change events published
- Edge cases: No phone (email only), no cancelReason, long names

### Out of Scope

- User preference checking (Story 5.6 - not implemented yet)
- Cancellation by restaurant/system (different templates)
- Refund notifications (separate feature)
- Push notifications (future story)

### References

- [Source: docs/epics.md#Story-5.5] - Original story requirements
- [Source: docs/architecture.md#Notification-Service] - Service specification
- [Source: docs/sprint-artifacts/5-1-notification-service-setup.md] - Service infrastructure
- [Source: docs/sprint-artifacts/5-2-email-confirmation-notification.md] - Email template pattern
- [Source: docs/sprint-artifacts/5-3-sms-confirmation-notification.md] - SMS formatting pattern
- [Source: docs/sprint-artifacts/5-4-reservation-reminder.md] - Reminder flow (includes cancellation)

---

## Definition of Done

- [x] Existing cancellation notification code reviewed and documented
- [x] Email template renders correctly with all required content
- [x] SMS formatter produces messages under 160 characters
- [x] Kafka consumer correctly processes ReservationCancelled events
- [x] Both email and SMS notifications sent on cancellation
- [x] Notification status events published for analytics
- [x] Integration tests cover full cancellation flow
- [x] All existing tests continue to pass (266 tests, up from 249)
- [x] Code reviewed and approved (2025-12-08)

---

## Dev Agent Record

### Context Reference

- Previous Story: 5-4-reservation-reminder (complete, code reviewed)
- Related Stories: 5.1 (Service infrastructure), 5.2 (Email), 5.3 (SMS), 5.6 (Preferences)
- Epic Context: Epic 5 - Booking Notifications (fifth story)
- Dependencies: Stories 5.1-5.4 complete (most functionality exists)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Initial analysis: Most cancellation infrastructure already existed from Stories 5.1-5.4
- Task 1 finding: Missing `reservationId` in cancellation email template variables (fixed)
- Task 3: Added 2 new SMS formatter tests for cancelReason exclusion and truncation
- Task 4: Created comprehensive integration test with 15 test cases

### Completion Notes List

1. **Task 1**: Verified existing implementation - found and fixed missing `reservationId` in cancellation notification template variables (required for URL generation in emails)
2. **Task 2**: Email template verified complete with all AC1 requirements - party size NOT required per AC1
3. **Task 3**: SMS formatter verified - added tests for AC4 (cancelReason NOT in SMS) and truncation
4. **Task 4**: Created `cancellation-flow.integration.spec.ts` with 15 tests covering all ACs
5. **Task 5**: All tests pass (266 total), verification complete

### Code Review Fixes (2025-12-08)

- **M1**: Fixed SMS format to match AC2 example ("Cancelled: {name} on {date} at {time} has been cancelled.")
- **M2**: Added `partySize` and `cancelReason` to cancellation debug log for consistency
- **M3**: Fixed non-deterministic test IDs by using counter instead of `Date.now()`
- **L1**: Updated File List to include verified email template
- **L2**: Added story reference comments to SMS formatter header

### File List

**Modified:**
- `apps/services/notification/src/notifications/notifications.service.ts` - Added `reservationId` to cancellation notification variables
- `apps/services/notification/src/sms/__tests__/sms-message.formatter.spec.ts` - Added 2 tests for cancelReason exclusion and truncation
- `apps/services/notification/src/sms/formatters/sms-message.formatter.ts` - Fixed SMS format to match AC2 example (code review fix)
- `apps/services/notification/src/kafka/reservation-events.consumer.ts` - Added partySize to debug log (code review fix)

**Verified (no changes needed):**
- `apps/services/notification/src/templates/email/reservation-cancellation.hbs` - Email template verified complete with all AC1 requirements

**Created:**
- `apps/services/notification/src/kafka/__tests__/cancellation-flow.integration.spec.ts` - 15 comprehensive integration tests

---

## Change Log

| Date       | Change                               | Author     |
| ---------- | ------------------------------------ | ---------- |
| 2025-12-08 | Story created with comprehensive context | SM Agent (create-story workflow) |
| 2025-12-08 | Implementation complete, all tests pass | Dev Agent (dev-story workflow) |
| 2025-12-08 | Code review passed - 3 MED, 2 LOW issues fixed | SM Agent (code-review workflow) |

---

_Story 5.5 complete. Cancellation notification system verified and tested with 266 passing tests._
