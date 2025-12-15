# Story 3.6: Restaurant Detail Page

**Status:** Done
**Story Points:** 3
**Priority:** P1 (High)
**Epic:** 3 - Restaurant Discovery

---

## Story

As **a diner**,
I want **to view a restaurant's complete profile with photos, hours, and description**,
So that **I can make an informed decision before booking**.

---

## Acceptance Criteria

### AC1: Restaurant Detail Endpoint

**Given** the Restaurant Service is running
**When** I call GET /api/v1/restaurants/:id
**Then** I receive the complete restaurant details including:
- Name, slug, description
- Cuisine types and price range
- Full address with all components
- Geographic location (lat/lng)
- Rating and review count
- Photos array
- Operating hours
- Settings (min/max party size, booking rules)
- Timezone
- Status

### AC2: Slug-Based Lookup

**Given** the Restaurant Service is running
**When** I call GET /api/v1/restaurants/slug/:slug
**Then** I receive the same complete restaurant details
**And** I can use SEO-friendly URLs (e.g., `/restaurants/the-golden-fork`)

### AC3: Operating Hours Display

**Given** I'm viewing a restaurant detail page
**When** the response is returned
**Then** operating hours include:
- Day of week (0-6 or named)
- Open time and close time for each day
- Any special closures or modified hours

### AC4: Error Handling

**Given** I request a restaurant that doesn't exist
**When** I call GET /api/v1/restaurants/:id or /slug/:slug
**Then** I receive a 404 Not Found response with appropriate error message

### AC5: Soft-Deleted Restaurants

**Given** a restaurant has been soft-deleted
**When** I try to access it via ID or slug
**Then** I receive a 404 Not Found response (deleted restaurants are hidden from public view)

---

## Tasks / Subtasks

- [x] **Task 1: Verify Existing Detail Endpoint Implementation** (AC: 1, 2)
  - [x] 1.1: Verify GET /api/v1/restaurants/:id returns full RestaurantResponseDto
  - [x] 1.2: Verify GET /api/v1/restaurants/slug/:slug works correctly
  - [x] 1.3: Confirm all response fields are populated correctly from database
  - [x] 1.4: Test that operating hours are included in response

- [x] **Task 2: Add Unit Tests for Detail Endpoints** (AC: 1, 2, 4, 5)
  - [x] 2.1: Test findById returns complete restaurant data
  - [x] 2.2: Test findBySlug returns complete restaurant data
  - [x] 2.3: Test findById returns 404 for non-existent UUID
  - [x] 2.4: Test findBySlug returns 404 for non-existent slug
  - [x] 2.5: Test findById excludes soft-deleted restaurants
  - [x] 2.6: Test findBySlug excludes soft-deleted restaurants
  - [x] 2.7: Test response includes all required fields (photos, settings, hours)

- [x] **Task 3: Add Integration Tests for Detail Endpoints** (AC: 1, 2, 3, 4, 5)
  - [x] 3.1: Test GET /restaurants/:id returns 200 with full data
  - [x] 3.2: Test GET /restaurants/slug/:slug returns 200 with full data
  - [x] 3.3: Test GET /restaurants/:id with invalid UUID format returns 400
  - [x] 3.4: Test GET /restaurants/:id with non-existent UUID returns 404
  - [x] 3.5: Test GET /restaurants/slug/:slug with non-existent slug returns 404
  - [x] 3.6: Test response includes operatingHours array
  - [x] 3.7: Test response includes settings object with all booking rules
  - [x] 3.8: Test response includes photos array

- [x] **Task 4: Add DTO Validation Tests** (AC: 1, 3)
  - [x] 4.1: Verify RestaurantResponseDto includes all required fields
  - [x] 4.2: Verify AddressResponse structure
  - [x] 4.3: Verify LocationResponse structure
  - [x] 4.4: Verify RestaurantSettingsResponse structure
  - [x] 4.5: Verify response type annotations in controller

- [x] **Task 5: Code Review Fixes** (AI-Review)
  - [x] 5.1: [MEDIUM] Fix weak DTO test with always-true assertion
  - [x] 5.2: [MEDIUM] Add AC3 special closures/isClosed tests
  - [x] 5.3: [MEDIUM] Add error response format validation (AC4)
  - [x] 5.4: [LOW] Add null photos array handling test
  - [x] 5.5: [LOW] Add timezone format validation test

---

## Dev Notes

### Architecture Context

**From Architecture Document (Section 4 - Restaurant Service):**

The Restaurant Service provides full CRUD operations with public read access:

```typescript
interface Restaurant {
  id: string;
  name: string;
  slug: string;
  description: string;
  cuisine: string[];
  priceRange: 1 | 2 | 3 | 4;
  address: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  location: {
    lat: number;
    lng: number;
  };
  timezone: string;
  rating: number;
  reviewCount: number;
  photos: string[];
  operationalHours: OperationalHours[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

### Existing Implementation Analysis

**Detail endpoints ARE ALREADY IMPLEMENTED:**

```typescript
// apps/services/restaurant/src/restaurant/restaurant.controller.ts:133-146
@Get(':id')
@ApiOperation({ summary: 'Get restaurant by ID' })
async findById(
  @Param('id', ParseUUIDPipe) id: string,
): Promise<RestaurantResponseDto> {
  return this.restaurantService.findById(id);
}

// apps/services/restaurant/src/restaurant/restaurant.controller.ts:117-128
@Get('slug/:slug')
@ApiOperation({ summary: 'Get restaurant by slug' })
async findBySlug(@Param('slug') slug: string): Promise<RestaurantResponseDto> {
  return this.restaurantService.findBySlug(slug);
}
```

**Service Implementation:**

```typescript
// apps/services/restaurant/src/restaurant/restaurant.service.ts
async findById(id: string): Promise<RestaurantResponseDto> {
  const restaurant = await this.prisma.restaurant.findFirst({
    where: { id, deletedAt: null },
  });
  if (!restaurant) {
    throw new NotFoundException(`Restaurant with ID ${id} not found`);
  }
  return this.toResponseDto(restaurant);
}

async findBySlug(slug: string): Promise<RestaurantResponseDto> {
  const restaurant = await this.prisma.restaurant.findFirst({
    where: { slug, deletedAt: null },
  });
  if (!restaurant) {
    throw new NotFoundException(`Restaurant with slug '${slug}' not found`);
  }
  return this.toResponseDto(restaurant);
}
```

**Response DTO (already exists):**

```typescript
// apps/services/restaurant/src/restaurant/dto/restaurant-response.dto.ts
export class RestaurantResponseDto {
  id: string;
  name: string;
  slug: string;
  description: string;
  cuisine: string[];
  priceRange: number;
  address: AddressResponse;
  location: LocationResponse;
  timezone: string;
  rating: number;
  reviewCount: number;
  photos: string[];
  settings: RestaurantSettingsResponse;
  operatingHours: object[];
  status: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}
```

### UX Context

**From UX Design Specification:**

The Restaurant Detail page is a key part of the diner journey:
- Part of "DISCOVER" phase: Search → Results → **Detail** → Book
- Must include: Photos, hours, menu, reviews, "Book Now" CTA
- Photo-first design with overlay information
- Should feel "premium and inviting"

### Previous Story Intelligence (From 3-5)

**Key Learnings from Story 3-5:**
- 240 unit tests passing (after code review fixes)
- Test patterns established for service and controller
- Rating filter optimization (skip when value=0)
- Story marked done after code review with 7 issues fixed

**Files Modified in 3-5 (relevant patterns):**
- `restaurant.service.spec.ts` - Test patterns for service methods
- `restaurant.integration.spec.ts` - Integration test patterns
- `restaurant-query.dto.spec.ts` - DTO validation patterns

### Testing Strategy

**Unit Tests Pattern (from previous stories):**
```typescript
describe('findById', () => {
  it('should return restaurant by ID', async () => {
    mockPrismaService.restaurant.findFirst.mockResolvedValue(mockRestaurant);

    const result = await service.findById(mockRestaurant.id);

    expect(result).toBeDefined();
    expect(result.id).toBe(mockRestaurant.id);
    expect(result.name).toBe(mockRestaurant.name);
  });

  it('should throw NotFoundException for non-existent ID', async () => {
    mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

    await expect(service.findById('non-existent-uuid'))
      .rejects.toThrow(NotFoundException);
  });

  it('should exclude soft-deleted restaurants', async () => {
    mockPrismaService.restaurant.findFirst.mockResolvedValue(null);

    await expect(service.findById('deleted-restaurant-uuid'))
      .rejects.toThrow(NotFoundException);

    // Verify the where clause includes deletedAt: null
    expect(mockPrismaService.restaurant.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({ deletedAt: null }),
    });
  });
});
```

**Integration Tests Pattern:**
```typescript
describe('GET /restaurants/:id', () => {
  it('should return restaurant with full details', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/restaurants/${restaurantId}`)
      .expect(200);

    expect(response.body).toHaveProperty('id');
    expect(response.body).toHaveProperty('name');
    expect(response.body).toHaveProperty('description');
    expect(response.body).toHaveProperty('cuisine');
    expect(response.body).toHaveProperty('photos');
    expect(response.body).toHaveProperty('operatingHours');
    expect(response.body).toHaveProperty('settings');
  });

  it('should return 404 for non-existent restaurant', async () => {
    await request(app.getHttpServer())
      .get('/api/restaurants/00000000-0000-0000-0000-000000000000')
      .expect(404);
  });
});
```

### Response Format

**Full Response (detail views):**
```typescript
{
  id: string;
  name: string;
  slug: string;
  description: string;
  cuisine: string[];
  priceRange: number;           // 1-4
  address: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  location: {
    lat: number;
    lng: number;
  };
  timezone: string;
  rating: number;               // 0-5 with one decimal
  reviewCount: number;
  photos: string[];             // Array of URLs
  settings: {
    minPartySize: number;
    maxPartySize: number;
    defaultDuration: number;
    slotInterval: number;
    advanceBookingDays: number;
    cancellationDeadlineHours: number;
    autoConfirm: boolean;
    requireCreditCard: boolean;
  };
  operatingHours: Array<{
    dayOfWeek: number;          // 0-6 (Sunday-Saturday)
    openTime: string;           // HH:mm format
    closeTime: string;          // HH:mm format
    isClosed: boolean;
  }>;
  status: string;               // 'active' | 'inactive' | 'pending'
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}
```

### References

- [Source: docs/epics.md#Story 3.6] - Story requirements
- [Source: docs/architecture.md#Restaurant Service] - Service architecture and data model
- [Source: docs/ux-design-specification.md#Journey 1] - Diner booking flow (Discover phase)
- [Source: apps/services/restaurant/src/restaurant/restaurant.controller.ts:117-146] - Existing endpoints
- [Source: apps/services/restaurant/src/restaurant/dto/restaurant-response.dto.ts] - Response DTOs
- [Source: docs/sprint-artifacts/3-5-filter-by-rating.md] - Previous story patterns

---

## Definition of Done

- [x] GET /restaurants/:id returns complete restaurant data
- [x] GET /restaurants/slug/:slug returns complete restaurant data
- [x] Response includes all required fields (address, location, photos, settings, hours)
- [x] 404 returned for non-existent restaurants
- [x] 404 returned for soft-deleted restaurants
- [x] Invalid UUID format returns 400 Bad Request
- [x] Unit tests added for findById and findBySlug methods
- [x] Integration tests verify HTTP endpoint behavior
- [x] Response format matches RestaurantResponseDto schema
- [x] No regressions in existing functionality

---

## Out of Scope

- Frontend UI implementation (separate frontend story)
- Menu display (separate feature)
- Review submission/display (future epic)
- Availability widget on detail page (Story 4.x)
- Photo gallery interactions (frontend)
- Map embed (frontend)

---

## Dev Agent Record

### Context Reference

Story file generated from:
- docs/epics.md (Epic 3, Story 3.6)
- docs/architecture.md (Restaurant Service)
- docs/ux-design-specification.md (User Journeys)
- docs/sprint-artifacts/3-5-filter-by-rating.md (Previous story learnings)
- apps/services/restaurant/src/restaurant/restaurant.controller.ts (Existing implementation)
- apps/services/restaurant/src/restaurant/dto/restaurant-response.dto.ts (Response DTOs)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Story creation

### Completion Notes

**Key Finding:** Restaurant detail endpoints are ALREADY FULLY IMPLEMENTED in Story 3-1. This story is primarily about:
1. Adding comprehensive unit tests for findById and findBySlug methods
2. Adding integration tests to verify HTTP endpoint behavior
3. Testing error handling (404 for non-existent, soft-deleted restaurants)
4. Verifying response includes all required fields (photos, settings, operating hours)

**Implementation Status:**
- Controller: GET /:id and GET /slug/:slug endpoints exist ✅
- Service: findById() and findBySlug() methods implemented ✅
- Response DTO: RestaurantResponseDto with all fields defined ✅
- Error handling: NotFoundException for non-existent restaurants ✅
- Soft-delete: deletedAt: null filter applied ✅

### File List

**Files Modified:**
- `apps/services/restaurant/src/restaurant/__tests__/restaurant.service.spec.ts` - Added 21 new findById/findBySlug unit tests
- `apps/services/restaurant/src/restaurant/__tests__/restaurant.integration.spec.ts` - Added 28 new detail endpoint integration tests
- `apps/services/restaurant/src/restaurant/dto/__tests__/restaurant-response.dto.spec.ts` - NEW: Created 52 DTO validation tests

**Files Reviewed (no changes needed):**
- `apps/services/restaurant/src/restaurant/restaurant.controller.ts` - Verified endpoint configuration ✅
- `apps/services/restaurant/src/restaurant/restaurant.service.ts` - Verified service implementation ✅
- `apps/services/restaurant/src/restaurant/dto/restaurant-response.dto.ts` - Verified response structure ✅

---

## Change Log

| Date       | Change                                   | Author     |
| ---------- | ---------------------------------------- | ---------- |
| 2025-12-06 | Story created with comprehensive context | SM Agent   |
| 2025-12-06 | Implementation complete - Added comprehensive test suite | Dev Agent |
| 2025-12-06 | Code review: Fixed 7 issues (3 MEDIUM, 4 LOW), added 8 tests | Code Reviewer |

---

## Completion Summary

**Test Results:** 300 unit tests passing (4 test suites) - after code review fixes

**Tests Added:**
- **Unit Tests (restaurant.service.spec.ts):** 21 new tests for findById and findBySlug
  - Complete response data verification for both methods
  - Address, location, photos, settings, operatingHours field verification
  - 404 handling for non-existent UUIDs/slugs
  - Soft-delete exclusion verification
  - Error message content verification

- **Integration Tests (restaurant.integration.spec.ts):** 28 new tests
  - GET /:id and GET /slug/:slug endpoints
  - Complete response field verification (AC1)
  - Slug-based lookup parity with ID lookup (AC2)
  - Operating hours structure verification (AC3)
  - 404 error handling (AC4)
  - Soft-deleted restaurant access denial (AC5)
  - 400 Bad Request for invalid UUID format

- **DTO Tests (restaurant-response.dto.spec.ts):** 52 new tests
  - RestaurantResponseDto required fields
  - AddressResponse structure
  - LocationResponse structure
  - RestaurantSettingsResponse structure
  - Operating hours structure (AC3)
  - RestaurantSummaryDto fields
  - PaginationMetaDto fields

**Key Finding:** Restaurant detail endpoints were ALREADY FULLY IMPLEMENTED in Story 3-1. This story focused entirely on adding comprehensive test coverage for the existing implementation.

---

_Story completed successfully with all acceptance criteria verified through tests._
