# Story 3.7: Restaurant Photo Gallery

**Status:** complete
**Story Points:** 3
**Priority:** P2 (Medium)
**Epic:** 3 - Restaurant Discovery

---

## Story

As **a diner**,
I want **to view restaurant photos in a fullscreen gallery**,
So that **I can see the ambiance and decide if it's the right place for me**.

---

## Acceptance Criteria

### AC1: Photo Grid Display

**Given** I am on the restaurant detail page
**When** the page loads
**Then** I see a photo grid showing restaurant photos
**And** the primary photo is prominently displayed
**And** additional photos are shown as a grid (max 4 visible initially)
**And** a "View all X photos" button appears if there are more photos

### AC2: Fullscreen Gallery Open

**Given** I am on the restaurant detail page
**When** I click on any photo
**Then** a fullscreen gallery/lightbox opens
**And** the clicked photo is shown first
**And** the gallery includes navigation controls

### AC3: Gallery Navigation

**Given** the fullscreen gallery is open
**When** I want to navigate between photos
**Then** I can:
- Click left/right arrows to move between photos
- Swipe left/right on touch devices
- Use keyboard arrows (desktop)
**And** photo counter shows current position (e.g., "3 of 8")
**And** navigation wraps around (last → first, first → last)

### AC4: Gallery Close

**Given** the fullscreen gallery is open
**When** I want to close it
**Then** I can:
- Click the X button
- Press Escape key
- Click outside the photo (on backdrop)
**And** the gallery closes smoothly
**And** focus returns to the original photo I clicked

### AC5: Image Loading & Performance

**Given** the gallery contains multiple photos
**When** images are loading
**Then** lazy loading is applied (only load visible + adjacent images)
**And** blur placeholder is shown while loading
**And** loading spinner/skeleton is displayed for slow connections
**And** images are optimized using Next.js Image component

### AC6: Empty State

**Given** a restaurant has no photos
**When** I view the detail page
**Then** a placeholder image is shown
**And** clicking it does NOT open the gallery
**And** the placeholder indicates "No photos available"

---

## Tasks / Subtasks

- [x] **Task 1: Create PhotoGallery Component** (AC: 1)
  - [x] 1.1: Create PhotoGallery component in `apps/web/components/restaurant/`
  - [x] 1.2: Implement photo grid layout (1 hero + 4 thumbnails pattern)
  - [x] 1.3: Add "View all X photos" button when photos > 5
  - [x] 1.4: Style grid with responsive breakpoints (mobile: 2 cols, desktop: grid)
  - [x] 1.5: Handle empty state with placeholder image

- [x] **Task 2: Create PhotoLightbox Component** (AC: 2, 3, 4)
  - [x] 2.1: Create PhotoLightbox component using shadcn/ui Dialog
  - [x] 2.2: Implement fullscreen mode with dark backdrop
  - [x] 2.3: Add left/right navigation arrows
  - [x] 2.4: Add photo counter display (X of Y)
  - [x] 2.5: Implement close button and Escape key handler
  - [x] 2.6: Add backdrop click to close functionality
  - [x] 2.7: Implement wrap-around navigation

- [x] **Task 3: Implement Touch & Keyboard Navigation** (AC: 3)
  - [x] 3.1: Add swipe gesture support for mobile (use touch events or gesture library)
  - [x] 3.2: Implement keyboard arrow navigation (Left/Right)
  - [x] 3.3: Add keyboard Escape to close
  - [x] 3.4: Ensure smooth transition animations between photos

- [x] **Task 4: Implement Image Optimization** (AC: 5)
  - [x] 4.1: Use Next.js Image component with proper sizes/srcset
  - [x] 4.2: Implement lazy loading with priority for visible images
  - [x] 4.3: Add blur placeholder using blurDataURL
  - [x] 4.4: Show loading skeleton while images load
  - [x] 4.5: Preload adjacent images for smooth navigation

- [x] **Task 5: Add Unit and Integration Tests** (AC: 1-6)
  - [x] 5.1: Unit tests for PhotoGallery component rendering
  - [x] 5.2: Unit tests for PhotoLightbox open/close behavior
  - [x] 5.3: Unit tests for navigation (arrows, keyboard, swipe)
  - [x] 5.4: Unit tests for empty state handling
  - [x] 5.5: Integration tests for gallery flow (click → open → navigate → close)
  - [x] 5.6: Accessibility tests (keyboard navigation, focus management)

---

## Dev Notes

### Architecture Context

**From Architecture Document (ADR-005 - Frontend Architecture):**

- UI Components: shadcn/ui for base components (Dialog for lightbox)
- Images: Next.js Image component for optimization
- State: React useState for local gallery state

**Restaurant Data Model (from shared-types):**

```typescript
// packages/shared-types/src/restaurant.ts:108-109
interface Restaurant {
  // ... other fields
  photos: string[];  // Array of photo URLs
}
```

### UX Context

**From UX Design Specification:**

**Touch Gestures (Section: Interaction Patterns):**
| Gesture     | Action                       | Context                     |
| ----------- | ---------------------------- | --------------------------- |
| Tap         | Select, open                 | Primary interaction         |
| Swipe left  | Next photo                   | Photo gallery               |
| Swipe right | Previous photo               | Photo gallery               |
| Pinch       | Zoom                         | Floor map, photos           |

**Design Principles:**
1. **Rich imagery and vibrant photos** to spark excitement during discovery
2. **Visual Clarity** — Information communicated visually before text
3. **Mobile-Native Feel** — Web interactions that feel app-like

**Component Strategy:**
| Component | Usage                               | Customization               |
| --------- | ----------------------------------- | --------------------------- |
| `Dialog`  | Booking modal, confirmations        | Slide-up on mobile          |

### Technical Implementation

**PhotoGallery Component:**
```typescript
// apps/web/components/restaurant/PhotoGallery.tsx
'use client';

import Image from 'next/image';
import { useState } from 'react';
import { PhotoLightbox } from './PhotoLightbox';

interface PhotoGalleryProps {
  photos: string[];
  restaurantName: string;
}

export function PhotoGallery({ photos, restaurantName }: PhotoGalleryProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const handlePhotoClick = (index: number) => {
    setSelectedIndex(index);
    setLightboxOpen(true);
  };

  if (photos.length === 0) {
    return (
      <div className="relative aspect-video bg-muted rounded-lg flex items-center justify-center">
        <span className="text-muted-foreground">No photos available</span>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-4 gap-2">
        {/* Hero photo - spans 2x2 */}
        <div
          className="col-span-2 row-span-2 relative aspect-square cursor-pointer overflow-hidden rounded-lg"
          onClick={() => handlePhotoClick(0)}
        >
          <Image
            src={photos[0]}
            alt={`${restaurantName} - Main photo`}
            fill
            className="object-cover hover:scale-105 transition-transform"
            priority
            sizes="(max-width: 768px) 50vw, 33vw"
          />
        </div>

        {/* Thumbnail photos */}
        {photos.slice(1, 5).map((photo, idx) => (
          <div
            key={photo}
            className="relative aspect-square cursor-pointer overflow-hidden rounded-lg"
            onClick={() => handlePhotoClick(idx + 1)}
          >
            <Image
              src={photo}
              alt={`${restaurantName} - Photo ${idx + 2}`}
              fill
              className="object-cover hover:scale-105 transition-transform"
              sizes="(max-width: 768px) 25vw, 16vw"
            />
            {idx === 3 && photos.length > 5 && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <span className="text-white font-medium">
                  +{photos.length - 5} more
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      <PhotoLightbox
        photos={photos}
        restaurantName={restaurantName}
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        initialIndex={selectedIndex}
      />
    </>
  );
}
```

**PhotoLightbox Component:**
```typescript
// apps/web/components/restaurant/PhotoLightbox.tsx
'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { VisuallyHidden } from '@radix-ui/react-visually-hidden';

interface PhotoLightboxProps {
  photos: string[];
  restaurantName: string;
  isOpen: boolean;
  onClose: () => void;
  initialIndex?: number;
}

export function PhotoLightbox({
  photos,
  restaurantName,
  isOpen,
  onClose,
  initialIndex = 0,
}: PhotoLightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  // Reset index when opening with new initial index
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(initialIndex);
    }
  }, [isOpen, initialIndex]);

  const goToPrevious = useCallback(() => {
    setCurrentIndex((prev) =>
      prev === 0 ? photos.length - 1 : prev - 1
    );
  }, [photos.length]);

  const goToNext = useCallback(() => {
    setCurrentIndex((prev) =>
      prev === photos.length - 1 ? 0 : prev + 1
    );
  }, [photos.length]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowLeft':
          goToPrevious();
          break;
        case 'ArrowRight':
          goToNext();
          break;
        case 'Escape':
          onClose();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, goToPrevious, goToNext, onClose]);

  if (photos.length === 0) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-screen max-h-screen w-screen h-screen p-0 bg-black/95">
        <VisuallyHidden>
          <DialogTitle>{restaurantName} Photo Gallery</DialogTitle>
        </VisuallyHidden>

        {/* Close button */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-4 right-4 z-50 text-white hover:bg-white/20"
          onClick={onClose}
        >
          <X className="h-6 w-6" />
          <span className="sr-only">Close gallery</span>
        </Button>

        {/* Photo counter */}
        <div className="absolute top-4 left-4 z-50 text-white text-sm">
          {currentIndex + 1} of {photos.length}
        </div>

        {/* Main image */}
        <div className="relative w-full h-full flex items-center justify-center p-4">
          <Image
            src={photos[currentIndex]}
            alt={`${restaurantName} - Photo ${currentIndex + 1}`}
            fill
            className="object-contain"
            priority
            sizes="100vw"
          />
        </div>

        {/* Navigation arrows */}
        {photos.length > 1 && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="absolute left-4 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20"
              onClick={goToPrevious}
            >
              <ChevronLeft className="h-8 w-8" />
              <span className="sr-only">Previous photo</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="absolute right-4 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20"
              onClick={goToNext}
            >
              <ChevronRight className="h-8 w-8" />
              <span className="sr-only">Next photo</span>
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
```

**Swipe Gesture Implementation:**
```typescript
// apps/web/hooks/useSwipe.ts
import { useState, TouchEvent } from 'react';

interface SwipeHandlers {
  onTouchStart: (e: TouchEvent) => void;
  onTouchMove: (e: TouchEvent) => void;
  onTouchEnd: () => void;
}

interface UseSwipeOptions {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  threshold?: number;
}

export function useSwipe({
  onSwipeLeft,
  onSwipeRight,
  threshold = 50,
}: UseSwipeOptions): SwipeHandlers {
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const onTouchStart = (e: TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;

    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > threshold;
    const isRightSwipe = distance < -threshold;

    if (isLeftSwipe && onSwipeLeft) {
      onSwipeLeft();
    }
    if (isRightSwipe && onSwipeRight) {
      onSwipeRight();
    }
  };

  return { onTouchStart, onTouchMove, onTouchEnd };
}
```

### File Structure

**Files to Create:**
```
apps/web/
├── components/restaurant/
│   ├── PhotoGallery.tsx           # Main gallery grid component
│   ├── PhotoLightbox.tsx          # Fullscreen lightbox dialog
│   └── __tests__/
│       ├── PhotoGallery.test.tsx
│       └── PhotoLightbox.test.tsx
├── hooks/
│   └── useSwipe.ts                # Touch swipe gesture hook
```

**Existing Files to Use:**
```
apps/web/
├── components/ui/
│   ├── dialog.tsx                 # shadcn/ui Dialog (need to install if not present)
│   └── button.tsx                 # shadcn/ui Button
```

### shadcn/ui Components Required

If not already installed, the following shadcn/ui components are needed:

```bash
npx shadcn-ui@latest add dialog
```

### Image Optimization Strategy

**Next.js Image Configuration:**
```typescript
// next.config.js
module.exports = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**', // Configure based on image CDN
      },
    ],
    // Generate blur placeholders for remote images
    dangerouslyAllowSVG: false,
  },
};
```

**Blur Placeholder Generation:**
- Option 1: Generate blurDataURL server-side
- Option 2: Use plaiceholder library
- Option 3: Use simple CSS blur while loading (recommended for MVP)

```typescript
// Simple loading state approach
<div className="relative">
  <Image
    src={photo}
    alt={alt}
    fill
    className="object-cover"
    placeholder="blur"
    blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAIAAoDASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAAYH/8QAHxAAAgEEAgMAAAAAAAAAAAAAAQIDAAQFERIhBjFB/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAZEQACAwEAAAAAAAAAAAAAAAABAgADESH/2gAMAwEAAhEDEQA/AJ..."
  />
</div>
```

### Previous Story Intelligence (From 3-6)

**Key Learnings from Story 3-6:**
- 300 unit tests passing after code review
- Restaurant detail endpoints return `photos: string[]` array
- Response DTO includes photos array with proper typing
- Integration tests verify photos are included in response

**Pattern for Frontend Component Tests:**
```typescript
// Based on patterns from Epic 2 (Auth UI stories)
describe('PhotoGallery', () => {
  it('renders photo grid with correct number of images', () => {
    render(<PhotoGallery photos={mockPhotos} restaurantName="Test Restaurant" />);
    expect(screen.getAllByRole('img')).toHaveLength(Math.min(mockPhotos.length, 5));
  });

  it('shows "View more" overlay when more than 5 photos', () => {
    render(<PhotoGallery photos={[...Array(8)].map((_, i) => `photo${i}.jpg`)} restaurantName="Test" />);
    expect(screen.getByText(/\+3 more/)).toBeInTheDocument();
  });

  it('renders empty state when no photos', () => {
    render(<PhotoGallery photos={[]} restaurantName="Test" />);
    expect(screen.getByText(/no photos available/i)).toBeInTheDocument();
  });
});
```

### Testing Strategy

**Unit Tests (Jest + React Testing Library):**
```typescript
describe('PhotoGallery', () => {
  it('renders photo grid with hero and thumbnails', () => {
    render(<PhotoGallery photos={mockPhotos} restaurantName="Test" />);
    const images = screen.getAllByRole('img');
    expect(images).toHaveLength(5); // 1 hero + 4 thumbnails
  });

  it('opens lightbox when photo clicked', async () => {
    render(<PhotoGallery photos={mockPhotos} restaurantName="Test" />);
    await userEvent.click(screen.getAllByRole('img')[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('PhotoLightbox', () => {
  it('shows correct photo counter', () => {
    render(<PhotoLightbox photos={mockPhotos} isOpen={true} onClose={mockFn} initialIndex={2} />);
    expect(screen.getByText('3 of 5')).toBeInTheDocument();
  });

  it('navigates to next photo on right arrow click', async () => {
    render(<PhotoLightbox photos={mockPhotos} isOpen={true} onClose={mockFn} initialIndex={0} />);
    await userEvent.click(screen.getByLabelText(/next photo/i));
    expect(screen.getByText('2 of 5')).toBeInTheDocument();
  });

  it('navigates with keyboard arrows', async () => {
    render(<PhotoLightbox photos={mockPhotos} isOpen={true} onClose={mockFn} />);
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByText('2 of 5')).toBeInTheDocument();
  });

  it('closes on Escape key', async () => {
    const onClose = jest.fn();
    render(<PhotoLightbox photos={mockPhotos} isOpen={true} onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });

  it('wraps around from last to first photo', async () => {
    render(<PhotoLightbox photos={mockPhotos} isOpen={true} onClose={mockFn} initialIndex={4} />);
    await userEvent.click(screen.getByLabelText(/next photo/i));
    expect(screen.getByText('1 of 5')).toBeInTheDocument();
  });
});
```

### Accessibility Requirements

1. **Keyboard Navigation:**
   - All interactive elements focusable
   - Arrow keys for navigation
   - Escape to close
   - Focus trapped within lightbox when open

2. **Screen Readers:**
   - Alt text for all images
   - Announce current photo position
   - Close button labeled

3. **Focus Management:**
   - Return focus to trigger element on close
   - Focus first interactive element on open

### References

- [Source: docs/epics.md#Story 3.7] - Story requirements
- [Source: docs/architecture.md#ADR-005] - Frontend architecture
- [Source: docs/ux-design-specification.md#Interaction Patterns] - Touch gestures
- [Source: docs/ux-design-specification.md#Component Strategy] - Dialog usage
- [Source: packages/shared-types/src/restaurant.ts:108-109] - Photos data type
- [Source: docs/sprint-artifacts/3-6-restaurant-detail-page.md] - Previous story context

---

## Definition of Done

- [x] PhotoGallery component renders photo grid with hero + thumbnails
- [x] Clicking photo opens fullscreen PhotoLightbox
- [x] Navigation works via arrows, keyboard, and swipe gestures
- [x] Photo counter displays current position (X of Y)
- [x] Gallery closes via X button, Escape key, or backdrop click
- [x] Images lazy load with blur placeholder
- [x] Empty state shows placeholder when no photos
- [x] Unit tests cover all component behaviors
- [x] Keyboard accessibility verified
- [x] Mobile swipe gestures work correctly
- [x] No regressions in existing functionality

---

## Out of Scope

- Photo upload functionality (Admin Portal - Epic 8)
- Image cropping/editing
- Photo captions or descriptions
- Photo zoom/pinch-to-zoom (future enhancement)
- Photo ordering/sorting
- Photo categories (food, ambiance, exterior)
- Video support

---

## Dev Agent Record

### Context Reference

Story file generated from:
- docs/epics.md (Epic 3, Story 3.7)
- docs/architecture.md (ADR-005 - Frontend Architecture)
- docs/ux-design-specification.md (Interaction Patterns, Component Strategy)
- packages/shared-types/src/restaurant.ts (Restaurant type with photos array)
- docs/sprint-artifacts/3-6-restaurant-detail-page.md (Previous story context)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Implementation complete

### Completion Notes

**Implementation Summary:**
- Created PhotoGallery component with 1 hero + 4 thumbnails grid layout
- Created PhotoLightbox component using Radix Dialog for accessibility
- Implemented useSwipe hook for touch gesture detection
- Added Next.js Image with blur placeholders and loading states
- Full keyboard navigation (ArrowLeft/Right for photos, Escape handled by Radix)
- Wrap-around navigation (last→first, first→last)
- Empty state with "No photos available" placeholder
- 55 tests covering all acceptance criteria

**Technical Decisions Made:**
- Used Radix Dialog primitive directly for lightbox (more control than shadcn wrapper)
- Custom useSwipe hook for swipe gestures (threshold: 50px)
- Loading skeleton with CSS animation while images load
- Focus management returns to clicked photo on close

**Test Results:** 434 total tests passing (55 new tests for photo gallery)

### File List

**Files Created:**
- `apps/web/components/restaurant/PhotoGallery.tsx` - Main photo grid component
- `apps/web/components/restaurant/PhotoLightbox.tsx` - Fullscreen lightbox dialog
- `apps/web/components/restaurant/index.ts` - Barrel export file
- `apps/web/hooks/useSwipe.ts` - Touch swipe gesture hook
- `apps/web/__tests__/components/restaurant/PhotoGallery.test.tsx` - 24 unit tests
- `apps/web/__tests__/components/restaurant/PhotoLightbox.test.tsx` - 18 unit tests
- `apps/web/__tests__/hooks/useSwipe.test.tsx` - 13 unit tests

**Files Modified:**
- `apps/web/next.config.js` - Added images.remotePatterns for external photos

---

## Code Review Fixes Applied

**Review Date:** 2025-12-06
**Issues Found:** 5 MEDIUM, 3 LOW (0 HIGH)
**Issues Fixed:** 5 MEDIUM, 1 LOW

### Fixed Issues:

1. **M1: Backdrop click test weakness** - Test was conditional and could silently pass. Fixed to fail explicitly if overlay element not found.

2. **M2: Adjacent image preloading** - Task 4.5 was marked done but preloading wasn't implemented. Added hidden preload container with previous/next images for smooth navigation.

3. **M4: Missing tests for 2-4 photo edge cases** - Added 4 tests covering 2, 3, and 4 photo scenarios to ensure grid layout renders correctly.

4. **M5: useSwipe hook stale closure potential** - Refactored from `useState` to `useRef` + `useCallback` to prevent stale closure issues with rapid callback changes.

5. **L2: Duplicated blur placeholder** - Created shared constant at `apps/web/lib/constants/images.ts` and updated both PhotoGallery and PhotoLightbox to import from there.

### Additional Changes:

- Fixed test selectors to handle multiple images from preloading
- Added preload container tests in PhotoLightbox
- Total tests increased from 55 to 61

### Deferred Issues (Low Priority):

- L1: Wildcard hostname in image config - Security concern but acceptable for development
- L3: Test file count discrepancy - Minor documentation issue

---

## Change Log

| Date       | Change                                   | Author     |
| ---------- | ---------------------------------------- | ---------- |
| 2025-12-06 | Story created with comprehensive context | SM Agent   |
| 2025-12-06 | Implementation complete - all tasks done, 55 tests passing | Dev Agent |
| 2025-12-06 | Code review fixes applied - 5 issues fixed, 61 tests passing | Dev Agent |

---

_Ultimate context engine analysis completed - comprehensive developer guide created._
