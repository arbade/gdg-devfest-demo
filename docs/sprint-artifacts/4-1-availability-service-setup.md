# Story 4.1: Availability Service Setup

**Status:** completed
**Story Points:** 5
**Priority:** P0 (Critical Path)
**Epic:** 4 - Availability & Booking

---

## Story

As **the system**,
I want **an Availability Service that calculates available time slots**,
So that **diners can see when they can book a table**.

---

## Acceptance Criteria

### AC1: Service Infrastructure

**Given** the monorepo structure exists
**When** the Availability Service is scaffolded
**Then** the following is configured:
- NestJS with TypeScript at `apps/services/availability/`
- Module structure (availability, common, health)
- Health check endpoint at `/health`
- OpenAPI/Swagger documentation at `/api/docs`
- Environment variable validation on startup
- Proper error handling middleware

### AC2: Core Availability Endpoint

**Given** the Availability Service is running
**When** I call `GET /api/v1/availability/:restaurantId?date=YYYY-MM-DD&partySize=4`
**Then** I receive available time slots with:
- Array of slots for the requested date
- Each slot has: startTime, endTime, availableTables, isAvailable
- Only slots within operating hours are returned
- Only future slots are returned (no past times)

**Response Format:**
```json
{
  "restaurantId": "uuid",
  "date": "2024-01-20",
  "partySize": 4,
  "slots": [
    {
      "startTime": "2024-01-20T18:00:00Z",
      "endTime": "2024-01-20T19:30:00Z",
      "availableTables": 3,
      "isAvailable": true
    }
  ]
}
```

### AC3: Operating Hours Consideration

**Given** a restaurant has configured operating hours
**When** availability is calculated
**Then** slots are generated only within operating hours
**And** closed days show no slots
**And** special hours overrides are respected

### AC4: Party Size Filtering

**Given** tables have min/max party size constraints
**When** availability is calculated for a party size
**Then** only tables that accommodate the party size are considered
**And** tables where `minPartySize <= partySize <= maxPartySize` are matched

### AC5: Existing Reservations

**Given** existing reservations on the date
**When** availability is calculated
**Then** reserved time ranges are excluded
**And** buffer time between reservations is respected
**And** soft-deleted reservations are ignored

### AC6: Response Caching

**Given** availability is calculated
**When** the result is returned
**Then** result is cached in Redis for 30 seconds
**And** cache key includes restaurantId, date, partySize
**And** cache is invalidated on new reservation

### AC7: Error Handling

**Given** invalid request parameters
**When** the endpoint is called
**Then** appropriate errors are returned:
- 404 if restaurant doesn't exist
- 400 if date is in the past
- 400 if partySize is invalid (< 1 or > maxPartySize)
- 400 if date format is invalid

---

## Tasks / Subtasks

- [x] **Task 1: Scaffold Availability Service** (AC: 1)
  - [x] 1.1: Initialize NestJS app in `apps/services/availability/` using restaurant service as reference
  - [x] 1.2: Create `package.json` with dependencies (prisma, class-validator, class-transformer, swagger, ioredis)
  - [x] 1.3: Create `src/main.ts` with Swagger, validation pipe, CORS setup (port 4002)
  - [x] 1.4: Create `src/app.module.ts` with ConfigModule, AvailabilityModule, HealthModule
  - [x] 1.5: Create `src/config/configuration.ts` following auth/restaurant service pattern
  - [x] 1.6: Create `src/health/health.module.ts` and `health.controller.ts`
  - [x] 1.7: Create Prisma module (copy from restaurant service)
  - [x] 1.8: Create Redis module for caching
  - [x] 1.9: Add to `turbo.json` pipeline and verify build works

- [x] **Task 2: Create Availability DTOs** (AC: 2, 7)
  - [x] 2.1: Create `src/availability/dto/availability-query.dto.ts` with validation
  - [x] 2.2: Create `src/availability/dto/availability-response.dto.ts` for API responses
  - [x] 2.3: Create `src/availability/dto/time-slot.dto.ts` for slot structure
  - [x] 2.4: Add Swagger decorators to all DTOs
  - [x] 2.5: Export from `dto/index.ts`

- [x] **Task 3: Create Availability Service** (AC: 2, 3, 4, 5, 6)
  - [x] 3.1: Create `src/availability/availability.service.ts`
  - [x] 3.2: Implement `getAvailability(restaurantId, date, partySize)` method
  - [x] 3.3: Implement `generateTimeSlots(operatingHours, date)` helper
  - [x] 3.4: Implement `filterByPartySize(tables, partySize)` helper
  - [x] 3.5: Implement `excludeReservedSlots(slots, reservations)` helper
  - [x] 3.6: Implement Redis caching (30s TTL)
  - [x] 3.7: Implement cache invalidation method `invalidateCache(restaurantId, date)`

- [x] **Task 4: Create Availability Controller** (AC: 2, 7)
  - [x] 4.1: Create `src/availability/availability.controller.ts`
  - [x] 4.2: Implement `GET /availability/:restaurantId` with query params
  - [x] 4.3: Add validation pipe for query parameters
  - [x] 4.4: Add Swagger documentation
  - [x] 4.5: Add rate limiting with ThrottlerModule (60 req/min)

- [x] **Task 5: Create Availability Module** (AC: 1)
  - [x] 5.1: Create `src/availability/availability.module.ts`
  - [x] 5.2: Import PrismaModule, ConfigModule, ThrottlerModule, RedisModule
  - [x] 5.3: Register AvailabilityService and AvailabilityController
  - [x] 5.4: Export AvailabilityService

- [x] **Task 6: Add Unit Tests** (AC: 2-6)
  - [x] 6.1: Create `src/availability/__tests__/availability.service.spec.ts`
  - [x] 6.2: Test slot generation for various operating hours scenarios
  - [x] 6.3: Test party size filtering
  - [x] 6.4: Test reservation exclusion logic
  - [x] 6.5: Test caching behavior (hit/miss)
  - [x] 6.6: Test edge cases (closed days, past dates, no tables)

- [x] **Task 7: Add Integration Tests** (AC: 2-7)
  - [x] 7.1: Create `src/availability/__tests__/availability.integration.spec.ts`
  - [x] 7.2: Test full availability flow via HTTP
  - [x] 7.3: Test error responses (404, 400)
  - [x] 7.4: Test caching headers and behavior
  - [x] 7.5: Test with mock restaurant and reservation data

- [x] **Task 8: Add DTO Validation Tests** (AC: 7)
  - [x] 8.1: Create `src/availability/dto/__tests__/availability-query.dto.spec.ts`
  - [x] 8.2: Test date format validation (YYYY-MM-DD)
  - [x] 8.3: Test partySize validation (min: 1, max: restaurant setting)
  - [x] 8.4: Test restaurantId UUID validation

---

## Dev Notes

### Architecture Context

**From Architecture Document (Section 4 - Service Architecture):**

The Availability Service is responsible for calculating available time slots:

```
Port: 3004 (or 4002 for development to avoid conflicts)
Purpose: Calculate and manage available slots
```

**Slot Calculation Algorithm (from architecture):**

```typescript
function calculateAvailableSlots(
  restaurant: Restaurant,
  date: Date,
  partySize: number
): Slot[] {
  // 1. Get operational hours for the date
  const hours = getOperationalHours(restaurant, date);

  // 2. Get all tables that fit party size
  const eligibleTables = getTables(restaurant).filter(
    t => t.minPartySize <= partySize && t.maxPartySize >= partySize
  );

  // 3. Get existing reservations for the date
  const reservations = getReservations(restaurant.id, date);

  // 4. Generate time slots based on slot duration
  const slots = generateTimeSlots(hours, restaurant.slotDuration);

  // 5. For each slot, check table availability
  return slots.map(slot => ({
    ...slot,
    available: eligibleTables.some(
      table => !hasConflict(reservations, table.id, slot.start, slot.end)
    ),
    tablesAvailable: countAvailableTables(eligibleTables, reservations, slot),
  }));
}
```

**Caching Strategy (from architecture):**

| Key Pattern | TTL | Purpose |
|-------------|-----|---------|
| `availability:{restaurantId}:{date}:{partySize}` | 30s | Slot availability |

### Existing Types in Shared Package

**Already defined in `packages/shared-types/src/reservation.ts`:**

```typescript
// Use these - DON'T recreate
interface TimeSlot {
  startTime: Date;
  endTime: Date;
  availableTables: number;
  isAvailable: boolean;
}

interface CheckAvailabilityDto {
  restaurantId: UUID;
  date: string;
  partySize: number;
}

interface AvailabilityResponse {
  restaurantId: UUID;
  date: string;
  partySize: number;
  slots: TimeSlot[];
}

interface HoldSlotDto {
  restaurantId: UUID;
  date: string;
  time: string;
  partySize: number;
}

interface HoldSlotResponse {
  holdId: UUID;
  expiresAt: Date;
  slot: TimeSlot;
}
```

**Restaurant types to use (from `packages/shared-types/src/restaurant.ts`):**

```typescript
interface DayOperatingHours {
  dayOfWeek: DayOfWeek;
  openTime: string;  // HH:mm
  closeTime: string; // HH:mm
  isClosed: boolean;
}

interface RestaurantSettings {
  minPartySize: number;
  maxPartySize: number;
  defaultDuration: number;      // 90 minutes
  slotInterval: number;         // 15 minutes
  advanceBookingDays: number;   // 30 days
  cancellationDeadlineHours: number;
  autoConfirm: boolean;
  requireCreditCard: boolean;
}
```

### Code Locations

**Files to Create:**
```
apps/services/availability/
├── src/
│   ├── main.ts                           # NestJS bootstrap (port 4002)
│   ├── app.module.ts                     # Root module
│   ├── config/
│   │   └── configuration.ts              # Config factory
│   ├── health/
│   │   ├── health.module.ts
│   │   └── health.controller.ts
│   ├── prisma/
│   │   ├── prisma.module.ts              # Copy from restaurant
│   │   └── prisma.service.ts
│   ├── redis/
│   │   ├── redis.module.ts
│   │   └── redis.service.ts
│   └── availability/
│       ├── availability.module.ts
│       ├── availability.service.ts
│       ├── availability.controller.ts
│       ├── dto/
│       │   ├── index.ts
│       │   ├── availability-query.dto.ts
│       │   ├── availability-response.dto.ts
│       │   └── time-slot.dto.ts
│       └── __tests__/
│           ├── availability.service.spec.ts
│           └── availability.integration.spec.ts
├── package.json
├── tsconfig.json
├── nest-cli.json
├── jest.config.js
└── .env.example
```

### Redis Module Implementation

```typescript
// src/redis/redis.service.ts
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client: Redis;

  constructor(private configService: ConfigService) {
    this.client = new Redis(this.configService.get('REDIS_URL'));
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, value);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async delPattern(pattern: string): Promise<void> {
    const keys = await this.client.keys(pattern);
    if (keys.length > 0) {
      await this.client.del(...keys);
    }
  }

  onModuleDestroy() {
    this.client.disconnect();
  }
}
```

### Slot Generation Algorithm

```typescript
// src/availability/availability.service.ts
private generateTimeSlots(
  operatingHours: DayOperatingHours,
  settings: RestaurantSettings,
  date: Date,
): TimeSlot[] {
  if (operatingHours.isClosed) {
    return [];
  }

  const slots: TimeSlot[] = [];
  const [openHour, openMin] = operatingHours.openTime.split(':').map(Number);
  const [closeHour, closeMin] = operatingHours.closeTime.split(':').map(Number);

  // Start from opening time
  let current = new Date(date);
  current.setHours(openHour, openMin, 0, 0);

  // End time (last slot start must allow full duration)
  const lastSlotStart = new Date(date);
  lastSlotStart.setHours(closeHour, closeMin, 0, 0);
  lastSlotStart.setMinutes(lastSlotStart.getMinutes() - settings.defaultDuration);

  while (current <= lastSlotStart) {
    const slotEnd = new Date(current);
    slotEnd.setMinutes(slotEnd.getMinutes() + settings.defaultDuration);

    slots.push({
      startTime: new Date(current),
      endTime: slotEnd,
      availableTables: 0, // Calculated later
      isAvailable: false, // Calculated later
    });

    // Move to next slot
    current.setMinutes(current.getMinutes() + settings.slotInterval);
  }

  return slots;
}
```

### Rate Limiting Setup (From Epic 3 Pattern)

```typescript
// src/availability/availability.module.ts
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000,
        limit: 60,  // 60 requests per minute
      },
    ]),
  ],
  // ...
})
```

### Previous Story Learnings (From Epic 3)

1. **Rate Limiting First** - Add ThrottlerModule from the start (Story 3-1 success)
2. **Test Setup** - Include ThrottlerModule in integration test setup
3. **Shared Types First** - Use existing types from `@repo/shared-types` - DON'T recreate
4. **Index Files** - Create `dto/index.ts` immediately
5. **Error Response Format** - Follow `{ error: { code, message, details? } }` pattern
6. **Soft Delete** - Filter `deletedAt: null` for reservations

### Quality Directive (From Epic 3 Retro)

**CRITICAL:** Minimum errors, maximum accuracy on code and product.

- Test every error path
- No weak assertions
- Handle all edge cases
- Concurrent request safety (critical for booking)

### Environment Variables

```bash
# .env.example for availability service
NODE_ENV=development
PORT=4002

# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/restaurant_reservation

# Redis
REDIS_URL=redis://localhost:6379

# Rate Limiting
THROTTLE_TTL=60000
THROTTLE_LIMIT=60
```

### Testing Strategy

**Unit Tests (availability.service.spec.ts):**
- Mock Prisma client and Redis
- Test slot generation for different operating hours
- Test party size filtering with edge cases
- Test reservation exclusion (overlapping, adjacent, buffer time)
- Test caching behavior (cache hit, cache miss, invalidation)
- Test edge cases (closed days, past dates, no eligible tables)

**Integration Tests (availability.integration.spec.ts):**
- Use actual TestingModule with mocked DB/Redis
- Test full HTTP request/response cycle
- Verify response formats match specs
- Test error scenarios (404, 400)
- Test caching headers

**Test Coverage Target:** >80%

### References

- [Source: docs/architecture.md#Availability Service] - Service architecture
- [Source: docs/architecture.md#Service Specifications] - Port and endpoints
- [Source: docs/architecture.md#Caching Strategy] - Redis key patterns
- [Source: docs/epics.md#Story 4.1] - Full story requirements
- [Source: packages/shared-types/src/reservation.ts] - Type definitions
- [Source: packages/shared-types/src/restaurant.ts] - Restaurant types
- [Source: apps/services/restaurant/src/] - Reference implementation patterns
- [Source: docs/sprint-artifacts/epic-3-retro-2025-12-06.md] - Quality directive

---

## Definition of Done

- [x] Availability Service scaffolded at `apps/services/availability/`
- [x] Health endpoint at `/health` returns 200
- [x] Swagger docs at `/api/docs` working
- [x] GET `/availability/:restaurantId` returns slots
- [x] Slots correctly calculated from operating hours
- [x] Party size filtering working
- [x] Existing reservations excluded from availability
- [x] Redis caching implemented (30s TTL)
- [x] Rate limiting configured
- [x] Unit tests passing (>80% coverage)
- [x] Integration tests passing
- [x] DTO validation tests passing
- [x] Error handling complete (404, 400 responses)
- [x] Code review completed
- [x] No console errors or warnings

---

## Out of Scope

- Slot holding/locking (Story 4.4)
- Creating reservations (Story 4.5)
- Real-time availability updates (Story 7.12)
- Table combinations for larger parties (future enhancement)
- Multi-day availability queries (future enhancement)

---

## Dev Agent Record

### Context Reference

Story file generated from:
- docs/epics.md (Epic 4, Story 4.1)
- docs/architecture.md (Availability Service, Caching Strategy)
- packages/shared-types/src/reservation.ts (Existing type definitions)
- packages/shared-types/src/restaurant.ts (Restaurant/Table types)
- apps/services/restaurant/src/ (Reference implementation patterns)
- docs/sprint-artifacts/epic-3-retro-2025-12-06.md (Quality directive)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Story creation

### Completion Notes

Story 4-1 completed successfully with 69 passing tests across:
- Unit tests (28 tests): availability.service.spec.ts
- Integration tests (17 tests): availability.integration.spec.ts
- DTO validation tests (24 tests): availability-query.dto.spec.ts

**Code Review Fixes Applied (2025-12-06):**
- Fixed integration test mock: `operationalHours` → `operatingHours`
- Fixed integration test mock: table fields `minPartySize`/`maxPartySize` → `minCapacity`/`capacity`
- Implemented real readiness health check with DB and Redis connectivity verification
- Fixed rate limiting documentation (60 req/min as configured, not 100)
- Added buffer time test coverage (3 new tests)

Key implementation decisions:
- Used `operatingHours` JSON field from Restaurant model (not separate relation)
- Used `minCapacity` and `capacity` from Table model for party size filtering
- Added defensive code for Reservation model (not yet created, will be added in Story 4-3)
- Redis caching with 30-second TTL for availability responses
- Rate limiting at 60 requests/minute (configurable via THROTTLE_LIMIT env var)

### File List

**Created Files:**
- `apps/services/availability/package.json`
- `apps/services/availability/tsconfig.json`
- `apps/services/availability/nest-cli.json`
- `apps/services/availability/jest.config.js`
- `apps/services/availability/.env.example`
- `apps/services/availability/src/main.ts`
- `apps/services/availability/src/app.module.ts`
- `apps/services/availability/src/config/configuration.ts`
- `apps/services/availability/src/health/health.module.ts`
- `apps/services/availability/src/health/health.controller.ts`
- `apps/services/availability/src/prisma/prisma.module.ts`
- `apps/services/availability/src/prisma/prisma.service.ts`
- `apps/services/availability/src/redis/redis.module.ts`
- `apps/services/availability/src/redis/redis.service.ts`
- `apps/services/availability/src/availability/availability.module.ts`
- `apps/services/availability/src/availability/availability.service.ts`
- `apps/services/availability/src/availability/availability.controller.ts`
- `apps/services/availability/src/availability/dto/index.ts`
- `apps/services/availability/src/availability/dto/time-slot.dto.ts`
- `apps/services/availability/src/availability/dto/availability-query.dto.ts`
- `apps/services/availability/src/availability/dto/availability-response.dto.ts`
- `apps/services/availability/src/availability/__tests__/availability.service.spec.ts`
- `apps/services/availability/src/availability/__tests__/availability.integration.spec.ts`
- `apps/services/availability/src/availability/dto/__tests__/availability-query.dto.spec.ts`

---

## Change Log

| Date       | Change                                   | Author     |
| ---------- | ---------------------------------------- | ---------- |
| 2025-12-06 | Story created with comprehensive context | SM Agent   |
| 2025-12-06 | Story implementation completed           | Dev Agent  |
| 2025-12-06 | Code review: Fixed 6 issues (2 HIGH, 4 MEDIUM) | SM Agent |

---

_Ultimate context engine analysis completed - comprehensive developer guide created._

