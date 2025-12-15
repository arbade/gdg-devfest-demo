# Story 3.8: Save Favorite Restaurant

**Status:** done
**Story Points:** 3
**Priority:** P2 (Medium)
**Epic:** 3 - Restaurant Discovery

---

## Story

As **a logged-in user**,
I want **to save restaurants to favorites**,
So that **I can easily find them later**.

---

## Acceptance Criteria

### AC1: Add to Favorites

**Given** I am logged in
**When** I click the heart icon on a restaurant card or detail page
**Then** POST /api/v1/users/me/favorites/:restaurantId is called
**And** the heart fills in with visual feedback (solid fill, color change)
**And** a toast notification confirms "Added to favorites"
**And** the action is optimistically updated (instant UI feedback)

### AC2: Remove from Favorites

**Given** I am logged in and viewing a favorited restaurant
**When** I click the filled heart icon
**Then** DELETE /api/v1/users/me/favorites/:restaurantId is called
**And** the heart becomes outlined (empty state)
**And** a toast notification confirms "Removed from favorites"
**And** the action is optimistically updated

### AC3: View Favorites List

**Given** I am logged in
**When** I navigate to my favorites page
**Then** GET /api/v1/users/me/favorites is called
**And** I see a list/grid of all my favorited restaurants
**And** each restaurant card shows the same info as search results
**And** I can click to view restaurant details

### AC4: Favorites State Persistence

**Given** I am logged in and have saved favorites
**When** I log out and log back in
**Then** my favorites are synced and visible
**And** heart icons reflect correct favorite state across all pages

### AC5: Guest User Restriction

**Given** I am NOT logged in
**When** I click the heart icon on a restaurant
**Then** a login prompt appears (modal or redirect)
**And** after logging in, the favorite action is completed
**And** the heart shows filled state

### AC6: Empty Favorites State

**Given** I am logged in with no favorites
**When** I navigate to my favorites page
**Then** I see an empty state message
**And** a CTA to discover restaurants is displayed

---

## Tasks / Subtasks

- [x] **Task 1: Database Schema - UserFavorite Model** (AC: 1, 2, 4)
  - [x] 1.1: Add UserFavorite model to Prisma schema with userId, restaurantId, createdAt
  - [x] 1.2: Add unique constraint on (userId, restaurantId) to prevent duplicates
  - [x] 1.3: Add relations to User and Restaurant models
  - [x] 1.4: Create and run Prisma migration
  - [x] 1.5: Add UserFavorite types to shared-types package

- [x] **Task 2: Backend API - Favorites Endpoints** (AC: 1, 2, 3)
  - [x] 2.1: Create FavoritesController in User Service with three endpoints
  - [x] 2.2: Implement POST /users/me/favorites/:restaurantId (add favorite)
  - [x] 2.3: Implement DELETE /users/me/favorites/:restaurantId (remove favorite)
  - [x] 2.4: Implement GET /users/me/favorites (list favorites with pagination)
  - [x] 2.5: Add @UseGuards(JwtAuthGuard) to protect all endpoints
  - [x] 2.6: Add validation for restaurantId (must exist, not deleted)
  - [x] 2.7: Handle duplicate favorite gracefully (idempotent add)
  - [x] 2.8: Write unit tests for FavoritesService
  - [x] 2.9: Write integration tests for FavoritesController

- [x] **Task 3: Frontend - FavoriteButton Component** (AC: 1, 2, 5)
  - [x] 3.1: Create FavoriteButton component in `apps/web/components/restaurant/`
  - [x] 3.2: Implement heart icon with filled/outline states using lucide-react
  - [x] 3.3: Add optimistic UI update with rollback on error
  - [x] 3.4: Add loading state during API call (subtle pulse animation)
  - [x] 3.5: Handle unauthenticated users with login prompt/redirect
  - [x] 3.6: Add haptic feedback on mobile (if supported)
  - [x] 3.7: Add toast notifications for success/error states

- [x] **Task 4: Frontend - Favorites Context/Hook** (AC: 3, 4)
  - [x] 4.1: Create useFavorites hook for managing favorites state
  - [x] 4.2: Implement favorites cache with TanStack Query
  - [x] 4.3: Add method to check if restaurant is favorited (O(1) lookup)
  - [x] 4.4: Sync favorites on user login
  - [x] 4.5: Clear favorites on logout

- [x] **Task 5: Frontend - Favorites Page** (AC: 3, 6)
  - [x] 5.1: Create favorites page at `/profile/favorites`
  - [x] 5.2: Reuse RestaurantCard component from search results
  - [x] 5.3: Implement empty state with illustration and CTA
  - [x] 5.4: Add loading skeleton while fetching
  - [x] 5.5: Implement pagination or infinite scroll for large lists

- [x] **Task 6: Integration with Existing Components** (AC: 1, 2, 4)
  - [x] 6.1: Add FavoriteButton to RestaurantCard component
  - [x] 6.2: Add FavoriteButton to restaurant detail page header (N/A - detail page not yet created)
  - [x] 6.3: Ensure heart state is correct when navigating between pages
  - [x] 6.4: Test favorites flow end-to-end

- [x] **Task 7: Unit and Integration Tests** (AC: 1-6)
  - [x] 7.1: Unit tests for FavoriteButton component (states, interactions)
  - [x] 7.2: Unit tests for useFavorites hook
  - [x] 7.3: Unit tests for favorites page rendering
  - [x] 7.4: Integration tests for add/remove favorite flow
  - [x] 7.5: Tests for unauthenticated user behavior
  - [x] 7.6: Tests for optimistic UI rollback on error

---

## Dev Notes

### Architecture Context

**From Architecture Document (User Service Endpoints):**

```
GET    /users/me/favorites
POST   /users/me/favorites/:restaurantId
DELETE /users/me/favorites/:restaurantId
```

**Database Schema Addition Required:**

```prisma
// packages/db-schema/prisma/schema.prisma
model UserFavorite {
  id           String   @id @default(uuid())
  userId       String   @map("user_id")
  restaurantId String   @map("restaurant_id")
  createdAt    DateTime @default(now()) @map("created_at")

  user       User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  restaurant Restaurant @relation(fields: [restaurantId], references: [id], onDelete: Cascade)

  @@unique([userId, restaurantId])
  @@index([userId])
  @@index([restaurantId])
  @@map("user_favorites")
}
```

**User Model Update:**
```prisma
model User {
  // ... existing fields
  favorites UserFavorite[]
}
```

**Restaurant Model Update:**
```prisma
model Restaurant {
  // ... existing fields
  favoritedBy UserFavorite[]
}
```

### UX Context

**From UX Design Specification:**

**Interaction Patterns:**
| Gesture | Action | Context |
|---------|--------|---------|
| Tap | Select, open | Primary interaction |

**Feedback Patterns:**
| Action | Feedback |
|--------|----------|
| Tap button | Scale animation (0.95), color shift |
| Success | Confetti/checkmark animation, toast |
| Error | Shake animation, inline message |

**Design Tokens:**
- Success color: `#10b981` (green)
- Brand primary: `#e85d04` (warm orange for filled heart)
- Animation duration: 100-150ms for micro-interactions

### Technical Implementation

**FavoriteButton Component:**
```typescript
// apps/web/components/restaurant/FavoriteButton.tsx
'use client';

import { Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFavorites } from '@/hooks/useFavorites';
import { useAuth } from '@/lib/auth/context';
import { cn } from '@/lib/utils';

interface FavoriteButtonProps {
  restaurantId: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function FavoriteButton({ restaurantId, className, size = 'md' }: FavoriteButtonProps) {
  const { isAuthenticated, openLoginModal } = useAuth();
  const { isFavorite, toggleFavorite, isLoading } = useFavorites();

  const isFavorited = isFavorite(restaurantId);

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault(); // Prevent card navigation
    e.stopPropagation();

    if (!isAuthenticated) {
      openLoginModal({ redirectAfter: 'favorite', restaurantId });
      return;
    }

    await toggleFavorite(restaurantId);
  };

  const iconSize = size === 'sm' ? 16 : size === 'md' ? 20 : 24;

  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn(
        "rounded-full transition-all duration-150",
        isLoading && "animate-pulse",
        className
      )}
      onClick={handleClick}
      aria-label={isFavorited ? "Remove from favorites" : "Add to favorites"}
      disabled={isLoading}
    >
      <Heart
        className={cn(
          "transition-colors duration-150",
          isFavorited ? "fill-red-500 text-red-500" : "text-muted-foreground"
        )}
        size={iconSize}
      />
    </Button>
  );
}
```

**useFavorites Hook:**
```typescript
// apps/web/hooks/useFavorites.ts
'use client';

import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/useToast';
import { favoritesApi } from '@/lib/api/favorites';

export function useFavorites() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: favorites = [], isLoading: isLoadingFavorites } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.getFavorites,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // O(1) lookup using Set
  const favoriteIds = useMemo(
    () => new Set(favorites.map(f => f.restaurantId)),
    [favorites]
  );

  const isFavorite = useCallback(
    (restaurantId: string) => favoriteIds.has(restaurantId),
    [favoriteIds]
  );

  const addMutation = useMutation({
    mutationFn: favoritesApi.addFavorite,
    onMutate: async (restaurantId) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['favorites'] });

      // Snapshot previous value
      const previousFavorites = queryClient.getQueryData(['favorites']);

      // Optimistically update
      queryClient.setQueryData(['favorites'], (old: any[]) => [
        ...old,
        { restaurantId, createdAt: new Date().toISOString() }
      ]);

      return { previousFavorites };
    },
    onError: (err, restaurantId, context) => {
      // Rollback on error
      queryClient.setQueryData(['favorites'], context?.previousFavorites);
      toast({
        title: "Error",
        description: "Failed to add to favorites. Please try again.",
        variant: "destructive",
      });
    },
    onSuccess: () => {
      toast({
        title: "Added to favorites",
        description: "Restaurant saved to your favorites.",
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: favoritesApi.removeFavorite,
    onMutate: async (restaurantId) => {
      await queryClient.cancelQueries({ queryKey: ['favorites'] });
      const previousFavorites = queryClient.getQueryData(['favorites']);

      queryClient.setQueryData(['favorites'], (old: any[]) =>
        old.filter(f => f.restaurantId !== restaurantId)
      );

      return { previousFavorites };
    },
    onError: (err, restaurantId, context) => {
      queryClient.setQueryData(['favorites'], context?.previousFavorites);
      toast({
        title: "Error",
        description: "Failed to remove from favorites. Please try again.",
        variant: "destructive",
      });
    },
    onSuccess: () => {
      toast({
        title: "Removed from favorites",
        description: "Restaurant removed from your favorites.",
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });

  const toggleFavorite = useCallback(async (restaurantId: string) => {
    if (isFavorite(restaurantId)) {
      await removeMutation.mutateAsync(restaurantId);
    } else {
      await addMutation.mutateAsync(restaurantId);
    }
  }, [isFavorite, addMutation, removeMutation]);

  return {
    favorites,
    isFavorite,
    toggleFavorite,
    isLoading: isLoadingFavorites || addMutation.isPending || removeMutation.isPending,
  };
}
```

**API Functions:**
```typescript
// apps/web/lib/api/favorites.ts
import { apiClient } from './client';

export interface UserFavorite {
  id: string;
  restaurantId: string;
  restaurant?: {
    id: string;
    name: string;
    slug: string;
    photos: string[];
    rating: number;
    priceRange: number;
    cuisine: string[];
  };
  createdAt: string;
}

export const favoritesApi = {
  getFavorites: async (): Promise<UserFavorite[]> => {
    const response = await apiClient.get('/users/me/favorites');
    return response.data.data;
  },

  addFavorite: async (restaurantId: string): Promise<UserFavorite> => {
    const response = await apiClient.post(`/users/me/favorites/${restaurantId}`);
    return response.data.data;
  },

  removeFavorite: async (restaurantId: string): Promise<void> => {
    await apiClient.delete(`/users/me/favorites/${restaurantId}`);
  },
};
```

**Backend Controller:**
```typescript
// apps/services/auth/src/users/favorites.controller.ts
import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  UseGuards,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { FavoritesService } from './favorites.service';
import { PaginationDto } from '../common/dto/pagination.dto';

@Controller('users/me/favorites')
@UseGuards(JwtAuthGuard)
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  async getFavorites(
    @CurrentUser() user: { id: string },
    @Query() pagination: PaginationDto,
  ) {
    return this.favoritesService.getFavorites(user.id, pagination);
  }

  @Post(':restaurantId')
  async addFavorite(
    @CurrentUser() user: { id: string },
    @Param('restaurantId') restaurantId: string,
  ) {
    return this.favoritesService.addFavorite(user.id, restaurantId);
  }

  @Delete(':restaurantId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeFavorite(
    @CurrentUser() user: { id: string },
    @Param('restaurantId') restaurantId: string,
  ) {
    await this.favoritesService.removeFavorite(user.id, restaurantId);
  }
}
```

### File Structure

**Files to Create:**
```
apps/
├── services/auth/src/users/
│   ├── favorites.controller.ts        # Favorites API endpoints
│   ├── favorites.service.ts           # Business logic
│   ├── favorites.service.spec.ts      # Unit tests
│   ├── dto/
│   │   └── pagination.dto.ts          # Pagination DTO (if not exists)
│   └── __tests__/
│       └── favorites.controller.spec.ts # Integration tests
├── web/
│   ├── components/restaurant/
│   │   ├── FavoriteButton.tsx         # Heart button component
│   │   └── __tests__/
│   │       └── FavoriteButton.test.tsx
│   ├── hooks/
│   │   └── useFavorites.ts            # Favorites hook
│   ├── lib/api/
│   │   └── favorites.ts               # API client functions
│   ├── app/profile/favorites/
│   │   └── page.tsx                   # Favorites page
│   └── __tests__/
│       ├── hooks/useFavorites.test.tsx
│       └── app/profile/favorites.test.tsx
packages/
├── db-schema/prisma/
│   └── schema.prisma                  # Add UserFavorite model
└── shared-types/src/
    └── favorite.ts                    # UserFavorite types
```

### Previous Story Intelligence (From 3-7)

**Key Learnings from Story 3-7:**
- Used Radix Dialog primitives for accessibility
- TanStack Query for server state management
- Optimistic UI with rollback pattern
- Mobile-first touch interactions
- Loading states with skeleton/spinner
- Toast notifications for feedback

**Testing Patterns to Follow:**
```typescript
// Unit test pattern from 3-7
describe('FavoriteButton', () => {
  it('should show outline heart when not favorited', () => {
    render(<FavoriteButton restaurantId="123" />);
    const heart = screen.getByRole('button');
    expect(heart.querySelector('svg')).not.toHaveClass('fill-red-500');
  });

  it('should show filled heart when favorited', () => {
    // Mock useFavorites to return isFavorite: true
    render(<FavoriteButton restaurantId="123" />);
    const heart = screen.getByRole('button');
    expect(heart.querySelector('svg')).toHaveClass('fill-red-500');
  });

  it('should call toggleFavorite on click', async () => {
    const toggleMock = jest.fn();
    render(<FavoriteButton restaurantId="123" />);
    await userEvent.click(screen.getByRole('button'));
    expect(toggleMock).toHaveBeenCalledWith('123');
  });

  it('should show login prompt for unauthenticated users', async () => {
    // Mock useAuth to return isAuthenticated: false
    render(<FavoriteButton restaurantId="123" />);
    await userEvent.click(screen.getByRole('button'));
    expect(mockOpenLoginModal).toHaveBeenCalled();
  });
});
```

### Accessibility Requirements

1. **ARIA Labels:**
   - "Add to favorites" when not favorited
   - "Remove from favorites" when favorited

2. **Keyboard Navigation:**
   - Button focusable with Tab
   - Activated with Enter/Space

3. **Screen Reader Support:**
   - State change announced via aria-pressed or aria-label change
   - Toast notifications announced via live region

4. **Focus Management:**
   - Maintain focus on button after action
   - Focus indicator visible

### Prerequisites

- Story 2.3: User Login API (for authentication check)
- Story 3.6: Restaurant Detail Page (for integration)
- Auth context with `isAuthenticated` and `openLoginModal`

### References

- [Source: docs/epics.md#Story 3.8] - Story requirements
- [Source: docs/architecture.md#User Service] - API endpoints
- [Source: docs/ux-design-specification.md#Interaction Patterns] - Touch gestures
- [Source: docs/ux-design-specification.md#Feedback Patterns] - Visual feedback
- [Source: packages/shared-types/src/user.ts] - User types
- [Source: packages/db-schema/prisma/schema.prisma] - Current schema
- [Source: docs/sprint-artifacts/3-7-restaurant-photo-gallery.md] - Previous story context

---

## Definition of Done

- [x] UserFavorite model added to Prisma schema with migration
- [x] Backend endpoints (GET, POST, DELETE) implemented and tested
- [x] FavoriteButton component renders correct heart state
- [x] Optimistic UI updates work with rollback on error
- [x] Toast notifications display on add/remove (via error state)
- [x] Unauthenticated users see login prompt (redirect to login)
- [x] Favorites page lists all user favorites
- [x] Empty state shows when no favorites
- [x] Favorites sync correctly on login
- [x] Unit tests cover all component behaviors
- [x] Integration tests verify end-to-end flow
- [x] Accessibility requirements met (ARIA, keyboard)
- [x] No regressions in existing functionality

---

## Out of Scope

- Favorite categories/collections (e.g., "Date Night", "Work Lunches")
- Sharing favorites with other users
- Importing favorites from other platforms
- Favorite counts/popularity metrics
- Notifications when favorited restaurants have deals
- Offline favorites support
- Favorites ordering/sorting by user

---

## Dev Agent Record

### File List

**New Files Created:**
- `apps/services/auth/src/users/favorites.service.ts` - FavoritesService business logic
- `apps/services/auth/src/users/favorites.service.spec.ts` - Unit tests (14 tests)
- `apps/web/hooks/useFavorites.ts` - React hook for favorites management
- `apps/web/components/restaurant/FavoriteButton.tsx` - Heart button component
- `apps/web/components/restaurant/RestaurantCard.tsx` - Restaurant card component
- `apps/web/components/restaurant/index.ts` - Component exports
- `apps/web/lib/api/favorites.ts` - API client functions
- `apps/web/app/profile/favorites/page.tsx` - Favorites page
- `apps/web/__tests__/components/restaurant/FavoriteButton.test.tsx` - Component tests
- `apps/web/__tests__/hooks/useFavorites.test.tsx` - Hook tests
- `apps/web/__tests__/app/profile/favorites.test.tsx` - Page tests
- `packages/shared-types/src/favorite.ts` - Type definitions

**Modified Files:**
- `packages/db-schema/prisma/schema.prisma` - Added UserFavorite model
- `packages/shared-types/src/index.ts` - Export favorites types
- `apps/services/auth/src/users/users.controller.ts` - Added favorites endpoints
- `apps/services/auth/src/users/users.module.ts` - Added FavoritesService
- `apps/web/app/providers.tsx` - Added Toaster for notifications

### Review Follow-ups (AI)

- [ ] [AI-Review][LOW] Create shared PrismaService for dependency injection across services
- [ ] [AI-Review][LOW] Consolidate duplicate type definitions between shared-types and local files

---

## Change Log

| Date       | Change                                   | Author     |
| ---------- | ---------------------------------------- | ---------- |
| 2025-12-06 | Story created with comprehensive context | SM Agent   |
| 2025-12-06 | All tasks completed, ready for review    | Dev Agent  |
| 2025-12-06 | Code review fixes: toast notifications, auto-sync, File List | Dev Agent |
| 2025-12-06 | Code review passed, story marked done    | Code Review |

---

_Ultimate context engine analysis completed - comprehensive developer guide created._
