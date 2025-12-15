# Story 5.3: SMS Confirmation Notification

**Status:** Done
**Story Points:** 5
**Priority:** P1 (Core notification feature)
**Epic:** 5 - Booking Notifications

---

## Story

As a **diner**,
I want **SMS confirmation when I make a reservation**,
So that **I get instant notification on my phone**.

---

## Acceptance Criteria

### AC1: SMS Sent on Reservation Created

**Given** a reservation is created
**And** the guest has provided a phone number
**When** the `ReservationCreated` Kafka event is received
**Then** a confirmation SMS is sent to the guest's phone number
**And** the notification status is updated to `SENT`
**And** the `sentAt` timestamp is recorded

### AC2: SMS Content Requirements

**Given** the confirmation SMS is generated
**When** it is sent
**Then** it includes:
- "Confirmed:" prefix for immediate recognition
- Restaurant name
- Date (formatted short: "Dec 8")
- Time (formatted: "7:00 PM")
- Confirmation code
- Short link to manage reservation (optional, space permitting)

**And** the total message is **under 160 characters** (single SMS segment)

**Example Format:**
```
Confirmed: The Italian Place on Dec 8 at 7:00 PM. Party of 4. Code: ABC123. Manage: https://rsv.io/ABC123
```

### AC3: Twilio Integration

**Given** the notification service processes a pending SMS notification
**When** it sends via Twilio API
**Then** it:
- Uses the Twilio Programmable Messaging API
- Includes proper authentication (Account SID + Auth Token)
- Uses E.164 phone number format (+1234567890)
- Handles rate limiting gracefully (429 responses)
- Records the Twilio Message SID for tracking

### AC4: Error Handling and Retry

**Given** an SMS fails to send
**When** Twilio returns an error
**Then** the notification:
- Is marked as `FAILED` with error message
- Is scheduled for retry (using existing retry queue)
- Logs the error with context (no PII)
- Respects the 3-retry max limit from Story 5.1
- Distinguishes retryable errors (network, rate limit) from non-retryable (invalid number)

### AC5: Phone Number Validation

**Given** a phone number is provided in the reservation
**When** the SMS processor validates it
**Then** it:
- Validates E.164 format before sending
- Logs invalid numbers as warnings (without exposing PII)
- Marks notification as `FAILED` with "Invalid phone format" for invalid numbers
- Does NOT retry for validation failures

### AC6: SMS Opt-Out Compliance

**Given** an SMS is sent
**When** the recipient receives it
**Then** the message:
- Does NOT include opt-out text in confirmation (keeps message short)
- Relies on Twilio's built-in STOP/HELP handling for compliance

---

## Tasks / Subtasks

- [x] **Task 1: Twilio Integration Module** (AC: 3)
  - [x] 1.1: Install `twilio` package
  - [x] 1.2: Create `sms/sms.module.ts` with Twilio configuration
  - [x] 1.3: Create `sms/sms.service.ts` with send functionality
  - [x] 1.4: Add Twilio credentials to environment configuration
  - [x] 1.5: Implement rate limiting handler (429 responses)
  - [x] 1.6: Extract Message SID from response for tracking
  - [x] 1.7: Add unit tests for SMS service

- [x] **Task 2: Phone Number Validation** (AC: 5)
  - [x] 2.1: Create `sms/validators/phone.validator.ts` with E.164 validation
  - [x] 2.2: Implement regex validation for E.164 format
  - [x] 2.3: Create helper to normalize phone numbers (optional enhancement)
  - [x] 2.4: Add unit tests for phone validation

- [x] **Task 3: SMS Message Formatting** (AC: 2, 6)
  - [x] 3.1: Create `sms/formatters/sms-message.formatter.ts`
  - [x] 3.2: Implement confirmation message template (under 160 chars)
  - [x] 3.3: Implement cancellation message template
  - [x] 3.4: Create character counting utility
  - [x] 3.5: Add date/time formatting helpers (short format)
  - [x] 3.6: Add unit tests for message formatting

- [x] **Task 4: SMS Processor Implementation** (AC: 1, 4)
  - [x] 4.1: Create `sms/sms.processor.ts` for processing SMS notifications
  - [x] 4.2: Integrate with existing NotificationsService
  - [x] 4.3: Update reservation-events.consumer to trigger SMS sending
  - [x] 4.4: Implement provider message ID (SID) tracking
  - [x] 4.5: Add error handling with retry scheduling
  - [x] 4.6: Handle non-retryable errors (invalid numbers)
  - [x] 4.7: Add unit tests for SMS processor

- [x] **Task 5: Environment and Configuration** (AC: 3)
  - [x] 5.1: Add TWILIO_ACCOUNT_SID to `.env.example`
  - [x] 5.2: Add TWILIO_AUTH_TOKEN to `.env.example`
  - [x] 5.3: Add TWILIO_FROM_NUMBER configuration
  - [x] 5.4: Update configuration.ts with SMS config validation

- [x] **Task 6: Integration Testing** (AC: 1-6)
  - [x] 6.1: Create integration test for SMS flow
  - [x] 6.2: Mock Twilio API in tests
  - [x] 6.3: Test full flow: Kafka event → SMS notification → Twilio call → Status update
  - [x] 6.4: Test phone number validation scenarios
  - [x] 6.5: Test message character limit enforcement
  - [x] 6.6: Update sprint-status.yaml

---

## Dev Notes

### Architecture Context

**From Architecture Document (External Services):**

```
| Channel | Provider | Use Case |
|---------|----------|----------|
| SMS | Twilio | Confirmations, reminders |
```

**Environment Variables from Architecture:**
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`

**From Epic 5 Requirements (Story 5.3):**
- Use Twilio API (Architecture section 7)
- Implement SMS opt-out
- Track delivery status

### Existing Service Foundation (Stories 5.1, 5.2)

**From `apps/services/notification/src/notifications/notifications.service.ts`:**

The `createConfirmationNotifications()` method already:
- Creates `SMS_CONFIRMATION` notifications (alongside EMAIL_CONFIRMATION)
- Stores notification records in database
- Populates template variables (guestName, confirmationCode, restaurantName, slotStart, partySize)

**From Story 5.2 Pattern:**
- Email processor pattern in `email/email.processor.ts`
- Provider message ID tracking (adapt for Twilio SID)
- Error handling with retry scheduling

**Current flow (incomplete):**
1. Kafka consumer receives `reservations.reservation.created`
2. `NotificationsService.createConfirmationNotifications()` creates SMS notification record
3. **MISSING:** Actual SMS sending via Twilio

### Twilio Integration Best Practices (2025)

**From Web Research:**
- Use `twilio` npm package (v5.x with TypeScript support)
- Singleton client instantiation for efficiency
- Use async/await for I/O operations
- Validate phone numbers before sending
- Store credentials in environment variables (never commit)
- Handle specific Twilio error codes (20003=auth, 21211=invalid number)
- Consider using Twilio Messaging Service for bulk sends (optional)

**NPM Package:** `nestjs-twilio` available for DI integration, but standard `twilio` package works fine with NestJS.

### Twilio API Pattern

```typescript
// Twilio Programmable Messaging API
import { Twilio } from 'twilio';

const client = new Twilio(accountSid, authToken);

const message = await client.messages.create({
  body: 'Confirmed: The Italian Place on Dec 8 at 7:00 PM. Code: ABC123',
  from: '+15551234567', // Twilio phone number
  to: '+15559876543'    // Recipient E.164 format
});

// message.sid contains the Message SID for tracking
// message.status: 'queued', 'sent', 'delivered', 'failed', etc.
```

### SMS Message Templates

**Confirmation (must be under 160 characters):**
```
Confirmed: {restaurantName} on {date} at {time}. Party of {partySize}. Code: {confirmationCode}
```

**Cancellation (must be under 160 characters):**
```
Cancelled: Your {restaurantName} reservation for {date} at {time} has been cancelled.
```

**Character Budget Analysis:**
- "Confirmed: " = 11 chars
- Restaurant name (max 30) = 30 chars
- " on Dec 8 at 7:00 PM. " = 22 chars
- "Party of 4. " = 12 chars
- "Code: ABC123" = 12 chars
- Total base: ~87 chars, leaving ~73 for restaurant name variations

### Phone Number Validation

**E.164 Format Requirements:**
- Starts with + (plus sign)
- Country code (1-3 digits)
- National number (max 15 digits total including country code)
- No spaces, dashes, or other characters
- Examples: `+14155551234`, `+442071234567`

**Validation Regex:**
```typescript
const E164_REGEX = /^\+[1-9]\d{1,14}$/;
```

### Error Code Handling

**Twilio Error Codes to Handle:**
| Code | Description | Retry? |
|------|-------------|--------|
| 20003 | Authentication failed | No |
| 21211 | Invalid 'To' phone number | No |
| 21212 | Invalid 'From' phone number | No |
| 21408 | Account suspended | No |
| 21610 | Unsubscribed recipient | No |
| 30001 | Queue overflow | Yes |
| 30002 | Account suspended | No |
| 30003 | Unreachable destination | Yes |
| 30004 | Message blocked | No |
| 30005 | Unknown destination | No |
| 30006 | Landline or unreachable carrier | Yes |
| 30007 | Message filtering | No |
| 429 | Rate limited | Yes (with backoff) |

**Non-Retryable Pattern:**
```typescript
const NON_RETRYABLE_CODES = [20003, 21211, 21212, 21408, 21610, 30002, 30004, 30005, 30007];
```

### Project Structure After This Story

```
apps/services/notification/src/
├── sms/
│   ├── sms.module.ts              # NEW
│   ├── sms.service.ts             # NEW - Twilio integration
│   ├── sms.processor.ts           # NEW - SMS sending processor
│   ├── formatters/
│   │   └── sms-message.formatter.ts  # NEW - Message templates
│   ├── validators/
│   │   └── phone.validator.ts     # NEW - E.164 validation
│   └── __tests__/
│       ├── sms.service.spec.ts
│       ├── sms.processor.spec.ts
│       ├── sms-message.formatter.spec.ts
│       └── phone.validator.spec.ts
├── email/                          # EXISTING (from 5.2)
├── templates/                      # EXISTING (from 5.2)
├── notifications/                  # EXISTING (from 5.1)
├── kafka/                          # EXISTING (from 5.1)
├── queue/                          # EXISTING (from 5.1)
└── ...
```

### Environment Variables

```bash
# .env.example additions
# SMS (Twilio)
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_FROM_NUMBER=+15551234567
```

### Testing Strategy

**Unit Tests:**
- SmsService: Twilio API calls, error handling, authentication
- PhoneValidator: E.164 format validation, edge cases
- SmsMessageFormatter: Message generation, character limits
- SmsProcessor: Flow coordination, status updates

**Integration Tests:**
- Mock Twilio API with jest.mock
- Full flow: Kafka event → SMS notification → Twilio call → Status update
- Phone validation rejection flow
- Rate limiting with retry scheduling

**Manual Testing:**
- Use Twilio test credentials for sandbox testing
- Send test SMS to verified number
- Verify message content and delivery

### Previous Story Patterns to Follow

**From Story 5.2 (Email):**
1. Create module structure matching `email/` folder
2. Service singleton pattern for Twilio client (like SendGrid)
3. Processor pattern for coordinating validation → send → status update
4. Provider message ID tracking in `providerMessageId` field
5. Error handling: distinguish retryable vs non-retryable
6. Integration with `ReservationEventsConsumer` in Kafka module

**Code Review Issues from 5.2 to Avoid:**
- DO NOT forget to call SMS processor in BOTH `processReservationCreated` AND `processReservationCancelled`
- DO NOT expose PII (phone numbers) in logs
- DO pass all required data (restaurant info) through event handler

### Out of Scope

- SMS delivery webhooks/callbacks (future enhancement)
- Two-way SMS (STOP/HELP responses handled by Twilio)
- Lookup API phone validation (optional enhancement)
- SMS character set encoding (GSM-7 vs UTF-16)
- MMS/multimedia messages
- Short link URL shortening service

### References

- [Source: docs/epics.md#Story-5.3] - Original story requirements
- [Source: docs/architecture.md#Notification-Service] - Service specification
- [Source: docs/sprint-artifacts/5-1-notification-service-setup.md] - Foundation infrastructure
- [Source: docs/sprint-artifacts/5-2-email-confirmation-notification.md] - Email pattern to follow
- [Twilio Node.js SDK](https://www.twilio.com/docs/libraries/node)
- [Twilio Programmable Messaging](https://www.twilio.com/docs/messaging/api)
- [E.164 Phone Number Format](https://en.wikipedia.org/wiki/E.164)

---

## Definition of Done

- [x] Twilio integration module with Account SID + Auth Token authentication
- [x] Phone number validation (E.164 format) before sending
- [x] SMS message formatter with confirmation/cancellation templates
- [x] All messages under 160 characters (single segment)
- [x] SMS processor sends SMS on notification creation
- [x] Provider Message SID tracked for delivery status
- [x] Error handling distinguishes retryable vs non-retryable
- [x] Non-retryable errors (invalid number) don't trigger retry
- [x] Unit tests >80% coverage for SMS modules (72 SMS tests)
- [x] Integration test for full SMS flow
- [x] All existing tests pass (194 total tests)
- [x] Code reviewed and approved

---

## Dev Agent Record

### Context Reference

- Previous Story: 5-2-email-confirmation-notification (complete, code reviewed)
- Related Stories: 5.1 (Service infrastructure), 5.4 (Reminders), 5.6 (Preferences)
- Epic Context: Epic 5 - Booking Notifications (third story)
- Dependencies: Story 5.1 complete (notification service infrastructure)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

None

### Completion Notes List

- **Task 1 (Twilio Integration):** Created `sms/sms.module.ts`, `sms/sms.service.ts` with Twilio client singleton pattern. Implements dev mode fallback when credentials not configured. Rate limiting (429) handled with retry scheduling.
- **Task 2 (Phone Validation):** Created `sms/validators/phone.validator.ts` with E.164 regex validation, normalization helper, and PII-safe phone masking for logs.
- **Task 3 (Message Formatting):** Created `sms/formatters/sms-message.formatter.ts` with templates for confirmation ("Confirmed: ...") and cancellation ("Cancelled: ..."). Automatic restaurant name truncation ensures all messages under 160 chars.
- **Task 4 (SMS Processor):** Created `sms/sms.processor.ts` following email processor pattern. Validates phone before sending, tracks Message SID, handles retryable vs non-retryable errors per AC4.
- **Task 5 (Configuration):** Added TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER to env schema and configuration factory.
- **Task 6 (Integration):** Updated `reservation-events.consumer.ts` to send SMS for both created and cancelled events. 72 new SMS tests, 194 total tests passing.

### File List

**New Files:**
- `apps/services/notification/src/sms/sms.module.ts` - SMS module with DI configuration
- `apps/services/notification/src/sms/sms.service.ts` - Twilio API integration service
- `apps/services/notification/src/sms/sms.processor.ts` - SMS notification processor
- `apps/services/notification/src/sms/validators/phone.validator.ts` - E.164 validation utilities
- `apps/services/notification/src/sms/formatters/sms-message.formatter.ts` - SMS message templates
- `apps/services/notification/src/sms/__tests__/phone.validator.spec.ts` - Phone validation tests
- `apps/services/notification/src/sms/__tests__/sms-message.formatter.spec.ts` - Formatter tests
- `apps/services/notification/src/sms/__tests__/sms.service.spec.ts` - SMS service tests
- `apps/services/notification/src/sms/__tests__/sms.processor.spec.ts` - Processor tests
- `apps/services/notification/src/sms/__tests__/sms-flow.integration.spec.ts` - Integration tests

**Modified Files:**
- `apps/services/notification/package.json` - Added `twilio` dependency
- `apps/services/notification/src/app.module.ts` - Added SmsModule import
- `apps/services/notification/src/config/configuration.ts` - Added SMS configuration schema
- `apps/services/notification/src/kafka/kafka.module.ts` - Added SmsModule import
- `apps/services/notification/src/kafka/reservation-events.consumer.ts` - Added SMS sending for created/cancelled events
- `apps/services/notification/src/kafka/__tests__/reservation-events.consumer.spec.ts` - Added SmsProcessor mock
- `apps/services/notification/.env.example` - Added TWILIO_* environment variables

---

## Change Log

| Date       | Change                               | Author     |
| ---------- | ------------------------------------ | ---------- |
| 2025-12-08 | Story created with comprehensive context | SM Agent (create-story workflow) |
| 2025-12-08 | Implementation complete - 72 SMS tests, 194 total tests passing | Dev Agent (dev-story workflow) |
| 2025-12-08 | Code review complete - 2 HIGH, 2 MEDIUM issues fixed, all tests passing | Code Review Agent |

---

## Code Review Record

**Reviewer:** Claude Opus 4.5 (adversarial code-review workflow)
**Review Date:** 2025-12-08
**Review Status:** Approved with fixes applied

### Issues Found and Fixed

| ID | Severity | Issue | Fix Applied |
|----|----------|-------|-------------|
| HIGH-1 | High | DRY violation - `maskPhone` duplicated in sms.service.ts and phone.validator.ts | Removed duplicate from sms.service.ts, imported from phone.validator.ts |
| HIGH-3 | High | Timezone bug - `formatTime()` used local time methods instead of UTC | Changed `getHours()`/`getMinutes()` to `getUTCHours()`/`getUTCMinutes()` |
| MEDIUM-3 | Medium | Race condition risk - `fromNumber` not initialized in class declaration | Initialized `fromNumber = ''` in declaration |
| MEDIUM-4 | Medium | Poor error messages - didn't specify which fields were missing | Added specific field names to error messages |

### Verified Non-Issues

| ID | Initial Assessment | Verification |
|----|-------------------|--------------|
| HIGH-2 | Missing SMS_CANCELLATION type | FALSE POSITIVE - Schema uses shared `CANCELLATION` type for both email and SMS (verified in Prisma schema) |

### LOW Priority Items (Not Fixed)

| ID | Issue | Reason Not Fixed |
|----|-------|------------------|
| LOW-1 | Dead code - `manageUrl` property in ConfirmationSmsData not used | Optional field for future enhancement, acceptable |
| LOW-2 | Missing index.ts barrel export for SMS module | Minor organization issue, not blocking |
| LOW-3 | `formatSmsMessage()` function unused in production code | Test helper function, acceptable |

### Test Results After Fixes

- **Tests:** 194 passed, 0 failed
- **Test Suites:** 15 passed
- All SMS formatter tests updated to use UTC timestamps (Z suffix)

### Files Modified During Review

1. `sms/sms.service.ts` - Removed duplicate maskPhone, initialized fromNumber
2. `sms/formatters/sms-message.formatter.ts` - Changed to UTC methods
3. `sms/sms.processor.ts` - Better error messages with specific field names, added non-null assertions after validation
4. `sms/__tests__/sms-message.formatter.spec.ts` - Updated to use UTC dates
5. `sms/__tests__/sms-flow.integration.spec.ts` - Updated to use UTC dates

---

_Story 5.3 implementation complete and code review passed._
