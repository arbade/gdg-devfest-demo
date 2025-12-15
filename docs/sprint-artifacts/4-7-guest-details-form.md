# Story 4.7: Guest Details Form

**Status:** done
**Story Points:** 3
**Priority:** P1 (High)
**Epic:** 4 - Availability & Booking

---

## Story

As **a diner**,
I want **to provide my details during the booking process**,
So that **the restaurant has my contact information and can accommodate any special requests**.

---

## Acceptance Criteria

### AC1: Guest Details Form Display

**Given** I selected a slot on the booking modal
**When** I proceed to guest details
**Then** I see a form with:
- Name (required)
- Email (required)
- Phone (required)
- Special requests (optional, textarea)

### AC2: Pre-fill for Logged-in Users

**Given** I am logged in
**When** the guest details form loads
**Then** name, email, and phone are pre-filled from my profile
**And** I can still modify the pre-filled values

### AC3: Real-time Field Validation

**Given** I am entering my details
**When** I type in any field
**Then** validation happens in real-time:
- Email: RFC 5322 format validation
- Phone: E.164 format validation (international)
- Name: Non-empty, max 100 characters
- Special requests: Max 500 characters

### AC4: Validation Error Display

**Given** I enter invalid data in a field
**When** the field loses focus or I submit
**Then** I see inline error messages below the field
**And** the field is highlighted with error styling
**And** the submit button is disabled until all required fields are valid

### AC5: Form Submission Readiness

**Given** all required fields are valid
**When** I click the submit/proceed button
**Then** guest info is saved to reservation context
**And** I proceed to the review/confirm step

---

## Tasks / Subtasks

- [x] **Task 1: Create GuestDetailsForm Component** (AC: 1, 3, 4) ✅
  - [x] 1.1: Create GuestDetailsForm component in `apps/web/components/booking/`
  - [x] 1.2: Add form fields: name (Input), email (Input), phone (Input), specialRequests (Textarea)
  - [x] 1.3: Implement React Hook Form with Zod schema validation
  - [x] 1.4: Add real-time validation with debounced field validation
  - [x] 1.5: Style error states using shadcn/ui form components
  - [x] 1.6: Add character counter for special requests (500 max)

- [x] **Task 2: Implement Validation Schema** (AC: 3, 4) ✅
  - [x] 2.1: Create Zod schema for guest details in `apps/web/lib/validations/`
  - [x] 2.2: Implement RFC 5322 email validation regex
  - [x] 2.3: Implement E.164 phone validation (accept +country code format)
  - [x] 2.4: Add name validation (non-empty, max 100 chars)
  - [x] 2.5: Add special requests validation (optional, max 500 chars)
  - [x] 2.6: Write unit tests for validation schema

- [x] **Task 3: Implement User Pre-fill Logic** (AC: 2) ✅
  - [x] 3.1: Check auth state on component mount
  - [x] 3.2: Fetch user profile data if logged in
  - [x] 3.3: Pre-fill form with user data (name, email, phone)
  - [x] 3.4: Allow editing of pre-filled fields
  - [x] 3.5: Handle loading state while fetching user data

- [x] **Task 4: Integrate with Booking Flow** (AC: 5) ✅
  - [x] 4.1: Connect form to booking context/state
  - [x] 4.2: Save guest info on form submission
  - [x] 4.3: Handle form submission to proceed to next step
  - [x] 4.4: Implement back button to return to slot selection
  - [x] 4.5: Preserve form data on back/forward navigation

- [x] **Task 5: Add Unit and Integration Tests** (AC: 1-5) ✅
  - [x] 5.1: Unit tests for GuestDetailsForm rendering
  - [x] 5.2: Unit tests for validation (valid/invalid scenarios)
  - [x] 5.3: Unit tests for pre-fill logic
  - [x] 5.4: Integration tests for form submission flow
  - [x] 5.5: Integration tests for error display

---

## Dev Notes

### Architecture Context

**From Architecture Document (Section 4 - Reservation Service):**

The reservation data model includes `guestInfo`:

```typescript
interface Reservation {
  id: string;
  restaurantId: string;
  tableId?: string;
  userId?: string;
  guestInfo: {
    name: string;
    email: string;
    phone: string;
  };
  partySize: number;
  slotStart: Date;
  slotEnd: Date;
  status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no-show';
  specialRequests?: string;
  source: 'web' | 'phone' | 'walk-in' | 'partner';
  confirmationCode: string;
  // ...
}
```

**From Architecture Document (ADR-005 - Frontend Architecture):**

- State Management: React Hook Form + Zod for form state
- UI Components: shadcn/ui for form inputs
- Server State: TanStack Query for user data fetching

### UX Context

**From UX Design Specification (Journey 1 - Diner Booking Flow):**

```
BOOK Phase:
┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐
│  Slot   │───▶│ Party   │───▶│ Guest   │───▶│ Review  │
│  Grid   │    │  Size   │    │  Info   │    │ Confirm │
└─────────┘    └─────────┘    └─────────┘    └─────────┘
```

**Guest Info Screen (UX Design Section 8):**
- 3 fields max (name, phone, email)
- Special requests textarea
- Minimal information capture with smart defaults
- Pre-fill for logged-in users

**Design Principles:**
1. Speed First - Every interaction optimized for completion speed
2. Minimal Checkout - 3 fields max, optional account creation post-booking
3. Support, Don't Blame - Errors feel helpful, not punishing

**Key Emotional Goal:**
- "Confident and decisive — This is the one, let's do it"

### Technical Implementation

**Form Library Setup:**
```typescript
// apps/web/lib/validations/guest-details.ts
import { z } from 'zod';

// RFC 5322 email regex
const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

// E.164 phone format (+ followed by 1-15 digits)
const e164Regex = /^\+[1-9]\d{1,14}$/;

export const guestDetailsSchema = z.object({
  name: z.string()
    .min(1, 'Name is required')
    .max(100, 'Name must be 100 characters or less'),
  email: z.string()
    .min(1, 'Email is required')
    .regex(emailRegex, 'Please enter a valid email address'),
  phone: z.string()
    .min(1, 'Phone is required')
    .regex(e164Regex, 'Please enter a valid phone number (e.g., +1234567890)'),
  specialRequests: z.string()
    .max(500, 'Special requests must be 500 characters or less')
    .optional(),
});

export type GuestDetails = z.infer<typeof guestDetailsSchema>;
```

**Component Structure:**
```typescript
// apps/web/components/booking/GuestDetailsForm.tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { guestDetailsSchema, type GuestDetails } from '@/lib/validations/guest-details';
import { useAuth } from '@/lib/auth/hooks';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

interface GuestDetailsFormProps {
  onSubmit: (data: GuestDetails) => void;
  onBack?: () => void;
  defaultValues?: Partial<GuestDetails>;
}

export function GuestDetailsForm({ onSubmit, onBack, defaultValues }: GuestDetailsFormProps) {
  const { user, isAuthenticated } = useAuth();

  const form = useForm<GuestDetails>({
    resolver: zodResolver(guestDetailsSchema),
    defaultValues: {
      name: user?.name || defaultValues?.name || '',
      email: user?.email || defaultValues?.email || '',
      phone: user?.phone || defaultValues?.phone || '',
      specialRequests: defaultValues?.specialRequests || '',
    },
    mode: 'onChange', // Real-time validation
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {/* Form fields here */}
      </form>
    </Form>
  );
}
```

### File Structure

**Files to Create:**
```
apps/web/
├── components/booking/
│   ├── GuestDetailsForm.tsx       # Main form component
│   └── __tests__/
│       └── GuestDetailsForm.test.tsx
├── lib/validations/
│   ├── guest-details.ts           # Zod validation schema
│   └── __tests__/
│       └── guest-details.test.ts
```

**Existing Files to Use:**
```
apps/web/
├── components/ui/
│   ├── input.tsx         # shadcn/ui Input
│   ├── button.tsx        # shadcn/ui Button
│   └── label.tsx         # shadcn/ui Label
├── lib/auth/
│   └── hooks.ts          # useAuth hook (from Story 2.9)
```

### Shared Types Reference

**From packages/shared-types:**
```typescript
// packages/shared-types/src/reservation.ts
export interface GuestInfo {
  name: string;
  email: string;
  phone: string;
}

export interface ReservationCreateInput {
  restaurantId: string;
  slotStart: string;
  slotEnd: string;
  partySize: number;
  guestInfo: GuestInfo;
  specialRequests?: string;
}
```

### Phone Input Considerations

**E.164 Format:**
- Format: +[country code][subscriber number]
- Example: +14155551234 (US), +442071234567 (UK)
- Consider using a phone input library for better UX:
  - `react-phone-number-input` - provides country selector
  - Or simple input with +country code prefix hint

**Alternative Approach (Simpler):**
```typescript
// Accept more flexible phone formats, normalize on submit
const phoneRegex = /^[\d\s\-\+\(\)]{10,20}$/;
```

### Previous Story Intelligence

**Note:** This is the first story being drafted in Epic 4. No previous Epic 4 stories exist yet.

**Relevant learnings from Epic 2 (Auth UI stories):**
- React Hook Form + Zod pattern established in Stories 2-8 and 2-9
- Form validation patterns with inline errors working
- useAuth hook available for checking login state
- shadcn/ui form components configured

**From Story 2-8 (Registration UI):**
- Password strength meter pattern
- Real-time validation working
- Form error state styling established

**From Story 2-9 (Login UI):**
- Form submission with loading states
- Error display patterns
- Modal-based form flow

### Testing Strategy

**Unit Tests (Jest + React Testing Library):**
```typescript
describe('GuestDetailsForm', () => {
  it('renders all required fields', () => {
    render(<GuestDetailsForm onSubmit={mockFn} />);
    expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/phone/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/special requests/i)).toBeInTheDocument();
  });

  it('shows validation errors for invalid email', async () => {
    render(<GuestDetailsForm onSubmit={mockFn} />);
    const emailInput = screen.getByLabelText(/email/i);
    await userEvent.type(emailInput, 'invalid-email');
    fireEvent.blur(emailInput);
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
  });

  it('pre-fills form when user is logged in', () => {
    mockUseAuth.mockReturnValue({ user: { name: 'John', email: 'john@example.com', phone: '+1234567890' } });
    render(<GuestDetailsForm onSubmit={mockFn} />);
    expect(screen.getByLabelText(/name/i)).toHaveValue('John');
  });
});
```

### References

- [Source: docs/architecture.md#Reservation Service] - Reservation data model
- [Source: docs/architecture.md#ADR-005] - Frontend architecture
- [Source: docs/ux-design-specification.md#Journey 1] - Diner booking flow
- [Source: docs/ux-design-specification.md#Component Strategy] - Form components
- [Source: docs/epics.md#Story 4.7] - Story requirements
- [Source: packages/shared-types/src/reservation.ts] - Shared types

---

## Definition of Done

- [x] GuestDetailsForm component renders with all required fields
- [x] Zod validation schema enforces all field constraints
- [x] Real-time validation shows inline errors on field change
- [x] Pre-fill works correctly for logged-in users
- [x] Form submission saves data to booking context
- [x] Back button returns to slot selection without data loss
- [x] Unit tests cover all validation scenarios (118 tests passing)
- [x] Integration tests verify form submission flow
- [x] Component follows shadcn/ui patterns and project styling
- [x] No regressions in existing functionality

---

## Out of Scope

- Phone input with country selector dropdown (can use simple input with E.164 hint)
- Special request quick-select tags (Story 4.11)
- Guest account creation prompt (post-booking flow)
- Address collection (not required for this MVP)
- Dietary restriction structured input (free-text only)

---

## Dev Agent Record

### Context Reference

Story file generated from:
- docs/epics.md (Epic 4, Story 4.7)
- docs/architecture.md (Reservation Service, ADR-005)
- docs/ux-design-specification.md (User Journeys, Component Strategy)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Story creation

### Completion Notes

**Implementation completed on 2025-12-06**

Key implementation details:
1. Extended `guestDetailsSchema` from existing `guestInfoSchema` with specialRequests field
2. Created `GuestDetailsForm` component with React Hook Form + Zod validation
3. Added `Textarea` shadcn/ui component for special requests field
4. Implemented character counter (500 max) with real-time updates
5. Pre-fill logic uses `useAuthOptional` to avoid throwing when auth context missing
6. Back button support for booking flow navigation
7. Error styling with `border-red-500` on invalid fields

**Test Results:**
- 118 tests passing across booking validation and component tests
- 20 new tests for `guestDetailsSchema` validation
- 30+ new tests for `GuestDetailsForm` component

**Files Created:**
- `apps/web/components/booking/GuestDetailsForm.tsx`
- `apps/web/components/ui/textarea.tsx`
- `apps/web/__tests__/components/booking/GuestDetailsForm.test.tsx`

**Files Modified:**
- `apps/web/lib/validations/booking.ts` - Extended with guestDetailsSchema
- `apps/web/__tests__/lib/validations/booking.test.ts` - Added guestDetailsSchema tests

**Key Context for Implementation:**
1. This is the third step in the booking modal flow (after Slot Grid → Party Size → **Guest Info** → Review/Confirm)
2. Form should feel fast and minimal - only 3 required fields + 1 optional
3. Real-time validation is critical for UX - don't wait for submit to show errors
4. Pre-fill significantly improves logged-in user experience
5. E.164 phone format is strict but international-ready

**Dependencies:**
- Story 4.6 (Visual Slot Selection UI) should provide the slot data
- Story 2.3 (User Login API) provides auth context for pre-fill
- shadcn/ui form components must be installed (Story 1.2)

### File List

**Files to Create:**
- `apps/web/components/booking/GuestDetailsForm.tsx`
- `apps/web/lib/validations/guest-details.ts`
- `apps/web/components/booking/__tests__/GuestDetailsForm.test.tsx`
- `apps/web/lib/validations/__tests__/guest-details.test.ts`

**Files to Review (existing):**
- `apps/web/components/ui/input.tsx` - shadcn/ui Input
- `apps/web/components/ui/button.tsx` - shadcn/ui Button
- `apps/web/lib/auth/hooks.ts` - useAuth hook

---

## Change Log

| Date       | Change                                   | Author     |
| ---------- | ---------------------------------------- | ---------- |
| 2025-12-06 | Story created with comprehensive context | SM Agent   |
| 2025-12-06 | Implementation complete, 118 tests pass  | Dev Agent  |

---

_Ultimate context engine analysis completed - comprehensive developer guide created._
