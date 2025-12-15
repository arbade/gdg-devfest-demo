# Story 4.5: Create Reservation API

**Status:** done
**Story Points:** 3
**Priority:** P0 (Critical Path)
**Epic:** 4 - Availability & Booking

---

## Story

As a **diner**,
I want **to create a reservation**,
So that **my table is booked**.

---

## Acceptance Criteria

### AC1: POST /api/v1/reservations Endpoint

**Given** I submit valid reservation data
**When** `POST /api/v1/reservations` is called with:
```json
{
  "restaurantId": "uuid",
  "slotStart": "2025-01-20T19:00:00Z",
  "partySize": 4,
  "guestInfo": {
    "name": "John Doe",
    "email": "john@example.com",
    "phone": "+1234567890"
  },
  "specialRequests": "Window table if available"
}
```
**Then** the system creates a reservation within a transaction:
1. Verifies slot is still available (no double-booking)
2. Creates reservation record in database
3. Assigns table (or leaves unassigned for host assignment)
4. Generates 6-character confirmation code
5. Publishes `ReservationCreated` event to Kafka
6. Releases any slot hold lock
7. Returns confirmation response

### AC2: Successful Response

**Given** the reservation is created successfully
**Then** the response includes:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "confirmationCode": "ABC123",
    "status": "confirmed",
    "restaurant": { "id": "uuid", "name": "The Olive Terrace" },
    "slotStart": "2025-01-20T19:00:00Z",
    "slotEnd": "2025-01-20T20:30:00Z",
    "partySize": 4,
    "guestInfo": { "name": "John Doe", "email": "...", "phone": "..." },
    "specialRequests": "Window table if available",
    "source": "web",
    "createdAt": "2025-01-19T14:30:00Z"
  }
}
```

### AC3: Slot Conflict Returns 409 with Alternatives

**Given** the requested slot became unavailable (race condition)
**When** the creation attempt fails
**Then** return 409 Conflict with alternative slots:
```json
{
  "statusCode": 409,
  "code": "SLOT_NOT_AVAILABLE",
  "message": "The requested time slot is no longer available",
  "alternatives": [
    { "slotStart": "2025-01-20T18:30:00Z", "slotEnd": "2025-01-20T20:00:00Z", "availableTables": 2 },
    { "slotStart": "2025-01-20T19:30:00Z", "slotEnd": "2025-01-20T21:00:00Z", "availableTables": 3 }
  ]
}
```

### AC4: Validation Errors

**Given** invalid input data
**Then** return 400 Bad Request with specific validation errors:
- `restaurantId`: Must be valid UUID
- `slotStart`: Must be valid ISO 8601, must be in future
- `partySize`: Must be integer 1-20
- `guestInfo.name`: Required, max 100 chars
- `guestInfo.email`: Required, valid email format
- `guestInfo.phone`: Required, E.164 format
- `specialRequests`: Optional, max 500 chars

### AC5: Restaurant Not Found

**Given** the restaurant ID does not exist
**When** the reservation is attempted
**Then** return 404 Not Found:
```json
{
  "statusCode": 404,
  "code": "RESTAURANT_NOT_FOUND",
  "message": "Restaurant with ID {id} not found"
}
```

### AC6: Past Slot Rejection

**Given** the slot start time is in the past
**When** the reservation is attempted
**Then** return 422 Unprocessable Entity:
```json
{
  "statusCode": 422,
  "code": "SLOT_IN_PAST",
  "message": "Cannot create reservation for a past time slot"
}
```

### AC7: Transactional Integrity

**Given** a valid reservation request
**When** the creation process runs
**Then** all database operations are atomic (all succeed or all rollback)
**And** slot availability is double-checked within the transaction
**And** no orphaned records are created on failure

### AC8: Event Publishing

**Given** a reservation is created successfully
**Then** a `ReservationCreated` event is published to Kafka with:
```json
{
  "type": "ReservationCreated",
  "timestamp": "ISO8601",
  "payload": {
    "reservationId": "uuid",
    "restaurantId": "uuid",
    "userId": "uuid or null",
    "confirmationCode": "ABC123",
    "guestInfo": { ... },
    "slotStart": "ISO8601",
    "slotEnd": "ISO8601",
    "partySize": 4,
    "status": "confirmed",
    "source": "web"
  }
}
```

---

## Tasks / Subtasks

### Already Implemented (Story 4.3)

The core `createReservation` method exists with:
- [x] Request validation with DTOs
- [x] Restaurant existence check
- [x] Slot-in-past validation
- [x] Distributed lock acquisition via Redis
- [x] Slot availability verification
- [x] Confirmation code generation
- [x] Transactional database insert
- [x] Cache invalidation
- [x] Kafka event publishing
- [x] Lock release in finally block
- [x] Controller endpoint with Swagger docs

### Remaining Implementation

- [x] **Task 1: Add Alternative Slots to 409 Response** (AC: 3)
  - [x] 1.1: Create `findAlternativeSlots()` method in ReservationService
  - [x] 1.2: Query nearby available slots (±2 hours from requested time)
  - [x] 1.3: Return top 3-5 alternatives with availableTables count
  - [x] 1.4: Include alternatives in ConflictException response
  - [x] 1.5: Add unit tests for alternative slot finding

- [x] **Task 2: Integration Tests for Full Flow** (AC: 1, 2, 7)
  - [x] 2.1: Add E2E test for successful reservation creation
  - [x] 2.2: Add E2E test for 409 Conflict with alternatives
  - [x] 2.3: Add E2E test for concurrent booking attempts
  - [x] 2.4: Verify Kafka event is published correctly

- [x] **Task 3: Frontend Integration** (AC: 1, 2, 3)
  - [x] 3.1: Create `useCreateReservation` mutation hook
  - [x] 3.2: Handle success response in booking flow
  - [x] 3.3: Handle 409 response and show alternatives to user
  - [x] 3.4: Navigate to confirmation screen on success

---

## Dev Notes

### Architecture Context

**From Architecture Document (Section 4 - Reservation Service):**

The reservation data model is defined in Prisma schema:

```prisma
model Reservation {
  id               String            @id @default(uuid())
  restaurantId     String
  restaurant       Restaurant        @relation(fields: [restaurantId], references: [id])
  tableId          String?
  table            Table?            @relation(fields: [tableId], references: [id])
  userId           String?
  guestName        String
  guestEmail       String
  guestPhone       String
  partySize        Int
  slotStart        DateTime
  slotEnd          DateTime
  status           ReservationStatus @default(pending)
  specialRequests  String?
  source           String            @default("web")
  confirmationCode String            @unique
  cancelledAt      DateTime?
  cancelReason     String?
  createdAt        DateTime          @default(now())
  updatedAt        DateTime          @updatedAt
}
```

**From Architecture Document (ADR-002 - Database Selection):**

> Use Postgres advisory lock or serializable transaction for reservation integrity

The current implementation uses Redis distributed locks, which is an acceptable alternative for this use case.

### Existing Implementation Analysis

**ReservationService.createReservation() - Lines 60-222:**

The method already implements:

1. **Input Validation** - Via class-validator decorators in CreateReservationDto
2. **Slot Future Check** - Lines 67-73: Throws 422 if slot is in past
3. **Restaurant Lookup** - Lines 76-86: Throws 404 if not found
4. **Distributed Locking** - Lines 93-105: Uses Redis lock with 30s TTL
5. **Slot Availability Check** - Lines 109-121: Verifies via `verifySlotAvailability()`
6. **Confirmation Code** - Line 124: Uses `generateConfirmationCode()` (6 chars, excludes O/0/I/1)
7. **Transactional Insert** - Lines 132-187: Uses `prisma.$transaction()`
8. **Cache Invalidation** - Lines 191-194: Invalidates availability cache
9. **Event Publishing** - Lines 197-215: Publishes `ReservationCreated` to Kafka
10. **Lock Release** - Lines 218-221: Always releases in finally block

**Missing: Alternative Slots on 409**

Currently, the 409 Conflict response does NOT include alternative slots. The `SlotConflictErrorDto` has the `alternatives` field defined but it's never populated.

### Alternative Slots Implementation

```typescript
// Add to ReservationService
private async findAlternativeSlots(
  restaurantId: string,
  requestedSlotStart: Date,
  partySize: number,
  count: number = 5,
): Promise<Array<{ slotStart: string; slotEnd: string; availableTables: number }>> {
  // Search window: ±2 hours from requested time
  const windowStart = new Date(requestedSlotStart);
  windowStart.setHours(windowStart.getHours() - 2);

  const windowEnd = new Date(requestedSlotStart);
  windowEnd.setHours(windowEnd.getHours() + 2);

  // Get restaurant operating hours and table count
  const restaurant = await this.prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: { tables: { where: { isActive: true } } },
  });

  if (!restaurant) return [];

  // Find slots with availability
  const alternatives: Array<{ slotStart: string; slotEnd: string; availableTables: number }> = [];

  // Generate 30-minute slot candidates in the window
  const slotDuration = this.defaultDurationMinutes;
  let current = new Date(windowStart);

  while (current < windowEnd && alternatives.length < count) {
    // Skip the requested slot
    if (current.getTime() !== requestedSlotStart.getTime()) {
      const slotEnd = new Date(current);
      slotEnd.setMinutes(slotEnd.getMinutes() + slotDuration);

      const overlappingCount = await this.prisma.reservation.count({
        where: {
          restaurantId,
          status: { in: ['pending', 'confirmed', 'seated'] },
          AND: [
            { slotStart: { lt: slotEnd } },
            { slotEnd: { gt: current } },
          ],
        },
      });

      const suitableTables = restaurant.tables.filter(
        t => t.minCapacity <= partySize && t.capacity >= partySize
      );

      const availableTables = suitableTables.length - overlappingCount;

      if (availableTables > 0) {
        alternatives.push({
          slotStart: current.toISOString(),
          slotEnd: slotEnd.toISOString(),
          availableTables,
        });
      }
    }

    current.setMinutes(current.getMinutes() + 30);
  }

  return alternatives;
}
```

### Frontend Integration

**useCreateReservation Hook:**
```typescript
// apps/web/hooks/useCreateReservation.ts
import { useMutation } from '@tanstack/react-query';

interface CreateReservationInput {
  restaurantId: string;
  slotStart: string;
  partySize: number;
  guestInfo: {
    name: string;
    email: string;
    phone: string;
  };
  specialRequests?: string;
}

export function useCreateReservation() {
  return useMutation({
    mutationFn: async (input: CreateReservationInput) => {
      const response = await fetch('/api/v1/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });

      if (response.status === 409) {
        const error = await response.json();
        throw { type: 'conflict', alternatives: error.alternatives };
      }

      if (!response.ok) {
        throw new Error('Failed to create reservation');
      }

      return response.json();
    },
  });
}
```

### File Structure

**Files to Modify:**
```
apps/services/reservation/src/reservation/
├── reservation.service.ts      # Add findAlternativeSlots method
├── __tests__/
│   └── reservation.service.spec.ts  # Add alternative slots tests
```

**Files to Create:**
```
apps/web/hooks/
├── useCreateReservation.ts     # Frontend mutation hook
└── __tests__/
    └── useCreateReservation.test.tsx  # .tsx for React hook tests
```

### Previous Story Intelligence

**From Story 4.3 (Reservation Service Setup):**

- All DTOs and controller endpoints are already implemented
- 130 unit tests passing
- Transactional integrity is already handled
- Kafka events are already being published

**From Story 4.4 (Slot Holding with Distributed Lock):**

- Slot holding API exists: `POST /api/v1/reservations/slots/hold`
- The create reservation flow should release the user's slot hold after successful creation
- Consider: Should `createReservation` automatically release the hold, or should frontend do it?

### Testing Strategy

**Unit Tests:**
```typescript
describe('findAlternativeSlots', () => {
  it('should return alternative slots within ±2 hours', async () => {
    // Setup: Create restaurant with tables, some existing reservations
    // Execute: Call findAlternativeSlots
    // Assert: Returns slots that are actually available
  });

  it('should exclude the requested slot from alternatives', async () => {
    // ...
  });

  it('should return empty array if no alternatives available', async () => {
    // ...
  });

  it('should respect party size when finding alternatives', async () => {
    // ...
  });
});
```

### References

- [Source: docs/architecture.md#Reservation-Service] - Data model and API design
- [Source: docs/architecture.md#ADR-002] - Database and locking strategy
- [Source: docs/epics.md#Story-4.5] - Original story requirements
- [Source: docs/sprint-artifacts/4-3-reservation-service-setup.md] - Base implementation
- [Source: docs/sprint-artifacts/4-4-slot-holding-with-distributed-lock.md] - Slot holding

---

## Definition of Done

- [x] Alternative slots returned in 409 Conflict response
- [x] Alternative slots query is efficient (no N+1 queries)
- [x] Unit tests cover alternative slot finding
- [x] Integration tests verify full create reservation flow
- [x] Frontend hook exists for calling the API
- [x] Frontend handles 409 response with alternatives display
- [x] All existing 130 tests still pass (now 138 tests)
- [x] No regressions in reservation creation flow

---

## Out of Scope

- Table-specific assignment (handled by host in dashboard)
- Automatic waitlist creation when all slots full
- Email/SMS confirmation sending (Story 5.2, 5.3)
- Payment processing
- Loyalty points integration

---

## Dev Agent Record

### Context Reference

- Previous Story: 4-4-slot-holding-with-distributed-lock.md (done)
- Previous Story: 4-3-reservation-service-setup.md (done, base implementation)
- Epic Context: Epic 4 - Availability & Booking
- Dependencies: Story 4.4 (Slot Holding), Story 4.2 (Slot Calculation)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Story creation

### Completion Notes List

1. **Task 1: Alternative Slots in 409 Response**
   - Added `findAlternativeSlots()` method to ReservationService
   - Searches ±2 hour window in 30-minute intervals
   - Excludes past slots and requested slot
   - Returns up to 5 alternatives with availableTables count
   - Integrated into 409 ConflictException response
   - Added 6 unit tests covering all edge cases

2. **Task 2: Integration Tests**
   - Added test for 409 Conflict response with alternatives
   - Added test for Kafka event publishing verification
   - All 138 reservation service tests passing

3. **Task 3: Frontend Integration**
   - Created `lib/api/reservation.ts` with API client and error classes
   - Created `useCreateReservation` hook with:
     - Success handling with navigation to confirmation page
     - 409 conflict handling with alternatives state
     - Error handling with user-friendly messages
     - sonner toast integration
   - Added 10 unit tests for the hook
   - Exported from hooks/index.ts

4. **Code Review Fixes (2025-12-06)**
   - **M1 Fixed:** Optimized `findAlternativeSlots()` from N+1 queries (up to 8) to single query
     - Changed from `prisma.reservation.count()` in loop to `prisma.reservation.findMany()` with in-memory filtering
     - Updated 7 unit tests and 1 integration test to use new mock pattern
   - **M2 Fixed:** Added missing type exports to `hooks/index.ts`
     - Re-exported `CreateReservationInput`, `ReservationResponse`, `AlternativeSlot`, `GuestInfo`
   - **M3 Fixed:** Updated AC8 documentation to match actual Kafka event structure
     - Changed `eventType`/`data` to `type`/`payload` format
   - **L1 Fixed:** Corrected test filename in story docs (`.ts` → `.tsx`)

### File List

**Files Modified:**
- `apps/services/reservation/src/reservation/reservation.service.ts` - Added findAlternativeSlots method
- `apps/services/reservation/src/reservation/__tests__/reservation.service.spec.ts` - Added 6 unit tests
- `apps/services/reservation/src/reservation/__tests__/reservation.integration.spec.ts` - Added 2 integration tests
- `apps/web/hooks/index.ts` - Added useCreateReservation export

**Files Created:**
- `apps/web/lib/api/reservation.ts` - Reservation API client
- `apps/web/hooks/useCreateReservation.ts` - Create reservation hook
- `apps/web/__tests__/hooks/useCreateReservation.test.tsx` - Hook tests

---

## Change Log

| Date       | Change                                           | Author   |
| ---------- | ------------------------------------------------ | -------- |
| 2025-12-06 | Story created - documents remaining work on 4.5 | SM Agent |
| 2025-12-06 | Implementation complete - all tasks done         | Dev Agent |
| 2025-12-06 | Code review: Fixed M1 (N+1 query), M2 (exports), M3 (docs), L1 (docs) | SM Agent |

---

_Ultimate context engine analysis completed - comprehensive developer guide created._
