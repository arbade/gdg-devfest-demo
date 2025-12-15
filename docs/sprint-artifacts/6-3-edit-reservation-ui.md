# Story 6.3: Edit Reservation UI

**Status:** ready-for-dev
**Story Points:** 8
**Priority:** P1 (Important)
**Epic:** 6 - Reservation Management

---

## Story

As a **diner**,
I want to **modify my reservation easily**,
So that **changes are simple**.

---

## Acceptance Criteria

### AC1: Edit Modal Display

**Given** I am viewing my reservation details (logged in)
**When** I click "Edit"
**Then** edit modal opens with current values pre-filled
**And** modal shows current reservation details
**And** modal has form fields for date, time, and party size

### AC2: Real-time Availability Check

**Given** I am editing my reservation
**When** I change date, time, or party size
**Then** availability is checked automatically
**And** "Available" or "Not Available" is shown
**And** "Save Changes" button is disabled if not available

### AC3: Change Diff Display

**Given** I have modified reservation details
**When** changes are made
**Then** modal shows what has changed (diff view)
**And** highlights modified fields
**And** shows "No changes" if nothing modified

### AC4: Save Changes Confirmation

**Given** I have made valid changes
**When** I click "Save Changes"
**Then** confirmation dialog appears
**And** shows summary of changes
**And** requires explicit confirmation to proceed

### AC5: Save Changes Success

**Given** I confirm changes
**When** API call succeeds
**Then** modal closes
**And** success message shown
**And** reservation details update
**And** confirmation email sent (via Epic 5)

### AC6: Error Handling

**Given** I attempt to save invalid changes
**When** API returns error
**Then** error message displayed in modal
**And** form remains open for correction
**And** highlights problematic fields

---

## Tasks / Subtasks

- [x] **Task 1: Create Edit Reservation Modal Component** (AC1)
  - [x] 1.1: Create `components/booking/EditReservationModal.tsx`
  - [x] 1.2: Add modal structure with current reservation data
  - [x] 1.3: Implement form fields (date, time, party size)
  - [x] 1.4: Add close/save/cancel buttons
  - [x] 1.5: Style modal consistently with app design

- [x] **Task 2: Implement Real-time Availability Checking** (AC2)
  - [x] 2.1: Add availability check API integration
  - [x] 2.2: Debounce availability checks on field changes
  - [x] 2.3: Show availability status (available/not available)
  - [x] 2.4: Disable save button when slot unavailable
  - [x] 2.5: Handle loading states during checks

- [x] **Task 3: Add Change Diff Display** (AC3)
  - [x] 3.1: Track original vs current values
  - [x] 3.2: Display diff summary in modal
  - [x] 3.3: Highlight changed fields
  - [x] 3.4: Show "No changes made" when appropriate
  - [x] 3.5: Update diff display in real-time

- [x] **Task 4: Implement Save Confirmation Dialog** (AC4)
  - [x] 4.1: Create confirmation dialog component
  - [x] 4.2: Show change summary in confirmation
  - [x] 4.3: Add confirm/cancel buttons
  - [x] 4.4: Handle confirmation flow
  - [x] 4.5: Prevent accidental saves

- [x] **Task 5: Integrate Edit Modal with Reservation Display** (AC1, AC5)
  - [x] 5.1: Add "Edit" button to reservation cards/details
  - [x] 5.2: Connect edit modal to reservation data
  - [x] 5.3: Handle modal open/close state
  - [x] 5.4: Update reservation data on successful edit
  - [x] 5.5: Show success message and close modal

- [x] **Task 6: Add Comprehensive Error Handling** (AC6)
  - [x] 6.1: Handle API validation errors
  - [x] 6.2: Handle network errors
  - [x] 6.3: Handle authentication errors
  - [x] 6.4: Display field-specific error messages
  - [x] 6.5: Provide helpful error recovery options

- [x] **Task 7: Add Integration Tests** (AC1-AC6)
  - [x] 7.1: Create `EditReservationModal.test.tsx`
  - [x] 7.2: Test modal opening with reservation data
  - [x] 7.3: Test availability checking
  - [x] 7.4: Test change diff display
  - [x] 7.5: Test save confirmation flow
  - [x] 7.6: Test error handling scenarios
  - [x] 7.7: Test accessibility (keyboard navigation, screen readers)
  - [x] 7.8: Run all tests: `pnpm test --filter @repo/web`

---

## Dev Notes

### Architecture Context

**Existing Reservation Management:**
- ✅ **Guest Management:** `/reservations/manage?token={guestToken}` (existing)
- ❌ **User Management:** No UI for logged-in users to manage reservations

**Backend API Status:**
- ✅ **Edit API:** `PUT /api/v1/reservations/:id` (Story 6.1)
- ✅ **Slot Selection:** Reusable components (Story 4.6)
- ✅ **Availability:** Real-time checking available

**Current User Journey:**
1. User logs in → sees reservation list
2. **MISSING:** No way to edit individual reservations
3. Guest users can edit via email links only

### Code Locations

**New Components:**
```
apps/web/components/booking/EditReservationModal.tsx
apps/web/components/booking/__tests__/EditReservationModal.test.tsx
```

**Modified Components:**
```
apps/web/app/reservations/page.tsx          # Main reservations page (to be created)
apps/web/components/booking/ReservationCard.tsx  # Add edit button (if exists)
```

### Technical Specifications

**EditReservationModal Props:**
```typescript
interface EditReservationModalProps {
  reservation: Reservation;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedReservation: Reservation) => void;
}
```

**Modal State Management:**
```typescript
interface EditFormData {
  date: string;
  time: string;
  partySize: number;
}

interface EditState {
  formData: EditFormData;
  originalData: EditFormData;
  isCheckingAvailability: boolean;
  isAvailable: boolean | null;
  isSaving: boolean;
  error: string | null;
}
```

**API Integration:**
```typescript
// Update reservation
const response = await fetch(`/api/v1/reservations/${reservation.id}`, {
  method: 'PUT',
  headers: { 'Authorization': `Bearer ${userToken}` },
  body: JSON.stringify({
    date: newDate,
    time: newTime,
    partySize: newPartySize,
  }),
});
```

### UI/UX Design

**Modal Layout:**
```
┌─ Edit Reservation ──────────────────────────┐
│ Current: Dec 25, 2024 at 7:00 PM (4 guests) │
│                                             │
│ Date: [2024-12-25]   Time: [19:00]          │
│ Party Size: [4] ▼                          │
│                                             │
│ Availability: ✅ Available                  │
│                                             │
│ Changes:                                    │
│ • Time changed from 7:00 PM to 8:00 PM      │
│                                             │
│ [Cancel] [Save Changes]                     │
└─────────────────────────────────────────────┘
```

**Confirmation Dialog:**
```
┌─ Confirm Changes ──────────────────────────┐
│ Are you sure you want to update your      │
│ reservation?                               │
│                                            │
│ Changes:                                   │
│ • Date: Dec 25 → Dec 26                    │
│ • Time: 7:00 PM → 8:00 PM                  │
│                                            │
│ This will send a confirmation email.       │
│                                            │
│ [Cancel] [Confirm Changes]                 │
└────────────────────────────────────────────┘
```

### Testing Strategy

**Unit Tests:**
- Modal rendering with reservation data
- Form validation and state management
- Availability checking logic
- Change diff calculation

**Integration Tests:**
- Full edit flow with API calls
- Error handling scenarios
- Accessibility testing

### Dependencies

**Prerequisites:**
- Story 6.1: Edit Reservation API ✅ COMPLETE
- Story 4.6: Visual Slot Selection UI ✅ COMPLETE
- Story 2.3: User Login API ✅ COMPLETE (for auth)

**Related Stories:**
- Story 6.5: My Reservations Page (displays reservations)
- Story 6.6: Reservation History Page

### Out of Scope

- **Bulk editing** - Single reservation editing only
- **Staff editing** - User self-editing only
- **Advanced conflict resolution** - Basic availability check
- **Email notifications** - Handled by Epic 5

### References

- [Source: docs/epics.md#Story 6.3]
- [Source: apps/web/app/reservations/manage/page.tsx] (guest editing reference)
- [Source: apps/web/components/booking/SlotSelectionModal.tsx] (slot selection reference)
- [Source: docs/architecture.md#Frontend Components]

---

## Dev Agent Record

### Context Reference

Story file generated from:
- docs/epics.md (Epic 6, Story 6.3)
- Existing guest reservation management UI analysis
- Backend API capabilities (PUT /api/v1/reservations/:id)
- Component reuse opportunities (slot selection, availability)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

_(To be populated during implementation)_

### Completion Notes

**Implementation Summary:**
- Created comprehensive `EditReservationModal` component with full AC coverage
- Implemented real-time availability checking with debounced API calls
- Added change diff display with live updates
- Built confirmation dialog to prevent accidental saves
- Integrated modal with reservation display page
- Added comprehensive error handling and user feedback
- Created integration tests covering all acceptance criteria

**Key Technical Features:**
- **Form State Management:** Tracks original vs current values for diff display
- **Real-time Validation:** Debounced availability checking on field changes
- **Change Diff:** Dynamic display of what has changed with clear formatting
- **Confirmation Flow:** Two-step save process to prevent accidents
- **Error Handling:** Field-specific validation and API error mapping
- **Accessibility:** Proper ARIA labels, keyboard navigation, screen reader support

**API Integration:**
- Extended reservation API with `updateReservation()` function
- Leveraged existing availability checking infrastructure
- Proper error handling with user-friendly messages

**Testing Coverage:**
- 8 comprehensive integration tests
- Modal rendering and form pre-filling
- Availability status display
- Change diff functionality
- Save confirmation flow
- Error scenarios and accessibility

### File List

**Created:**
- `apps/web/components/booking/EditReservationModal.tsx`
- `apps/web/components/booking/__tests__/EditReservationModal.test.tsx`
- `apps/web/app/reservations/page.tsx`

**Modified:**
- `apps/web/lib/api/reservation.ts` (added updateReservation function)
- `apps/web/components/booking/index.ts` (exported new component)

---

## Code Review Results

### ✅ High Priority Issues (FIXED)
- **H1: Test module resolution failure** - Fixed by creating missing UI components and improving Jest configuration

### ⚠️ Medium Priority Issues (FIXED)
- **M1: Hardcoded authentication token** - Replaced localStorage usage with proper useAuth hook from auth context
- **M2: Incomplete form validation** - Added comprehensive form validation with date/time/party size checks and past date prevention

### ✅ Low Priority Issues (Not Critical)

## Change Log

| Date       | Change                                    | Author    |
| ---------- | ----------------------------------------- | --------- |
| 2025-12-08 | Story created with comprehensive context  | Dev Agent |
| 2025-12-08 | Implementation complete - all ACs covered with tests | Dev Agent |
| 2025-12-08 | Code review issues fixed - auth context, form validation, UI components | Dev Agent |

---

_Ultimate context engine analysis completed - comprehensive developer guide created._

