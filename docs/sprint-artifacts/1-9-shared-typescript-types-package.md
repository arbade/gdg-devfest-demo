# Story 1.9: Shared TypeScript Types Package

**Status:** Done
**Story Points:** 3
**Priority:** P0 (Critical Foundation)
**Epic:** 1 - Foundation & Project Setup

---

## Story

As a **developer**,
I want **shared TypeScript types across frontend and backend**,
So that **type safety is maintained end-to-end**.

---

## Acceptance Criteria

### AC1: User Types

**Given** the shared-types package exists
**When** I define User types
**Then**:

- User interface matches Prisma schema
- UserPreferences type defined
- UserRole enum defined

### AC2: Restaurant Types

**Given** the shared-types package exists
**When** I define Restaurant types
**Then**:

- Restaurant interface defined
- Table interface defined
- Address and Location types defined
- OperatingHours type defined

### AC3: Reservation Types

**Given** the shared-types package exists
**When** I define Reservation types
**Then**:

- Reservation interface defined
- ReservationStatus enum defined
- GuestInfo type defined
- Slot type defined

### AC4: API Types

**Given** the shared-types package exists
**When** I define API types
**Then**:

- ApiResponse generic type defined
- PaginatedResponse type defined
- Request/Response DTOs defined

### AC5: Error Types

**Given** the shared-types package exists
**When** I define Error types
**Then**:

- ErrorCode enum defined
- ApiError interface defined
- ValidationError type defined

### AC6: Package Configuration

**Given** types are defined
**When** I check package exports
**Then**:

- All types properly exported
- Package importable from any app/service
- JSDoc documentation included

---

## Tasks / Subtasks

- [x] **Task 1: Create User Types** (AC: 1)
  - [x] 1.1: Create User interface (user.ts)
  - [x] 1.2: Create UserPreferences type with NotificationPreferences
  - [x] 1.3: Create UserRole enum (6 roles)

- [x] **Task 2: Create Restaurant Types** (AC: 2)
  - [x] 2.1: Create Restaurant interface (restaurant.ts)
  - [x] 2.2: Create Table interface with TableStatus enum
  - [x] 2.3: Create Address, GeoLocation, TableLocation types (common.ts)
  - [x] 2.4: Create DayOperatingHours, TimeRange types

- [x] **Task 3: Create Reservation Types** (AC: 3)
  - [x] 3.1: Create Reservation interface (reservation.ts)
  - [x] 3.2: Create ReservationStatus enum (6 statuses)
  - [x] 3.3: Create GuestInfo, TimeSlot, WaitlistEntry types

- [x] **Task 4: Create API Types** (AC: 4)
  - [x] 4.1: Create ApiResponse, ApiSuccessResponse, ApiFailureResponse (api.ts)
  - [x] 4.2: Create PaginatedResponse, PaginationMeta types
  - [x] 4.3: Create HealthCheck, WSMessage, BatchOperationResult types

- [x] **Task 5: Create Error Types** (AC: 5)
  - [x] 5.1: Create ErrorCode enum (40+ error codes)
  - [x] 5.2: Create ApiError, ApiErrorDetail interfaces
  - [x] 5.3: Create ValidationErrorDetail, ValidationErrorResponse types

- [x] **Task 6: Update Exports** (AC: 6)
  - [x] 6.1: Update index.ts with organized exports
  - [x] 6.2: Add JSDoc documentation to all types
  - [x] 6.3: Verify package builds successfully (TypeCheck + Build PASSED)

---

## Dev Notes

### Architecture Context

From Architecture Document, key interfaces:

- User (with preferences)
- Restaurant (with address, location)
- Table (with capacity, location)
- Reservation (with status, guestInfo)
- Role enum

### Type Organization

```
packages/shared-types/src/
├── index.ts              # Main exports
├── user.ts               # User-related types
├── restaurant.ts         # Restaurant-related types
├── reservation.ts        # Reservation-related types
├── api.ts                # API response types
├── errors.ts             # Error types
└── common.ts             # Common/utility types
```

### References

- [Source: docs/architecture.md#Data Architecture]
- [Source: docs/epics.md#Story 1.9]
- [Source: packages/db-schema/prisma/schema.prisma]

---

## Change Log

| Date       | Change                                                              | Author    |
| ---------- | ------------------------------------------------------------------- | --------- |
| 2025-12-04 | Story created                                                       | SM Agent  |
| 2025-12-04 | Implementation completed - 6 type files, 60+ types, 40+ error codes | Dev Agent |

---

## Completion Notes

**Files Created:**

- `packages/shared-types/src/common.ts` - Common utility types (UUID, Address, Pagination, etc.)
- `packages/shared-types/src/user.ts` - User, UserRole, Auth DTOs
- `packages/shared-types/src/restaurant.ts` - Restaurant, Table, OperatingHours
- `packages/shared-types/src/reservation.ts` - Reservation, ReservationStatus, Waitlist
- `packages/shared-types/src/api.ts` - ApiResponse, WebSocket types
- `packages/shared-types/src/errors.ts` - ErrorCode enum, error helpers

**Type Categories:**
| Category | Types | Enums |
|----------|-------|-------|
| Common | 12 | 1 |
| User | 14 | 1 |
| Restaurant | 12 | 2 |
| Reservation | 15 | 2 |
| API | 12 | 1 |
| Error | 4 | 1 |

**Validation Results:**

- TypeCheck: PASSED
- Build: PASSED
- Tests: 21 PASSED

---

## Code Review Record

**Review Date:** 2025-12-04
**Reviewer:** BMAD Code Review Agent (Claude Opus 4.5)

### Issues Found: 3 High, 4 Medium, 3 Low

### Fixes Applied:

| #   | Severity | Issue                                          | Fix                                            |
| --- | -------- | ---------------------------------------------- | ---------------------------------------------- |
| H1  | HIGH     | User type missing `role` field                 | Added `role: UserRole` to User interface       |
| H2  | HIGH     | User type missing `passwordHash`               | Created `DbUser` type for backend use          |
| H3  | HIGH     | No tests exist for package                     | Added 21 comprehensive export tests            |
| M1  | MEDIUM   | Stale placeholder.d.ts in dist                 | Removed stale build artifacts                  |
| M2  | MEDIUM   | Missing ESLint configuration                   | Added .eslintrc.js for package                 |
| M3  | MEDIUM   | Missing `Slot` type from AC3                   | Added `Slot` type alias for `TimeSlot`         |
| M4  | MEDIUM   | `OperatingHours` type named differently        | Added `OperatingHours` type alias              |
| L1  | LOW      | Duplicate PaginationMeta export                | Not an issue - canonical source is common.ts   |
| L2  | LOW      | Missing RestaurantPhoto type                   | Deferred - string[] sufficient for MVP         |
| L3  | LOW      | Story File List count incorrect                | Updated documentation                          |

### Files Created:

- `packages/shared-types/__tests__/exports.test.ts` - 21 comprehensive tests
- `packages/shared-types/.eslintrc.js` - ESLint configuration
- `packages/shared-types/jest.config.js` - Jest configuration

### Files Modified:

- `packages/shared-types/src/user.ts` - Added `role` to User, created `DbUser` type
- `packages/shared-types/src/restaurant.ts` - Added `OperatingHours` type alias
- `packages/shared-types/src/reservation.ts` - Added `Slot` type alias
- `packages/shared-types/src/index.ts` - Added new exports (DbUser, OperatingHours, Slot)
- `packages/shared-types/package.json` - Added Jest dependencies and test script

### Post-Fix Validation:

- `pnpm typecheck` - PASS (7/7 packages)
- `pnpm --filter @repo/shared-types test` - PASS (21 tests)
- `pnpm --filter @repo/shared-types build` - PASS

---

## Change Log

| Date       | Change                                                              | Author                 |
| ---------- | ------------------------------------------------------------------- | ---------------------- |
| 2025-12-04 | Story created                                                       | SM Agent               |
| 2025-12-04 | Implementation completed - 6 type files, 60+ types, 40+ error codes | Dev Agent              |
| 2025-12-04 | Code review completed - 7 issues fixed (3 HIGH, 4 MEDIUM)           | BMAD Code Review Agent |

---

_Story complete. All code review issues resolved._
