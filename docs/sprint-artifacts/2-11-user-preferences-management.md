# Story 2.11: User Preferences Management

**Status:** done
**Story Points:** 3
**Priority:** P2 (Medium)
**Epic:** 2 - User Authentication & Profiles

---

## Story

As a **user**,
I want to **set my dining preferences**,
So that **I get personalized recommendations**.

---

## Acceptance Criteria

### AC1: Preferences Section Access

**Given** I am on my profile page
**When** I access the preferences section
**Then** I see my current preferences displayed
**And** I have the option to edit them

### AC2: Favorite Cuisines (Multi-select)

**Given** I am editing my preferences
**Then** I can select multiple cuisine types from a list
**And** common cuisines are available:
- Italian
- Japanese
- Chinese
- Mexican
- Indian
- Thai
- French
- Mediterranean
- American
- Korean
**And** I can deselect any selected cuisine
**And** my selections are visually indicated

### AC3: Price Range Preference (1-4 $)

**Given** I am editing my preferences
**Then** I can select my preferred price range:
- $ (Budget-friendly)
- $$ (Moderate)
- $$$ (Upscale)
- $$$$ (Fine dining)
**And** I can only select one price range
**And** the selection is visually clear (e.g., clickable buttons or radio group)

### AC4: Notification Preferences

**Given** I am editing my preferences
**Then** I can toggle notification settings:
- Email notifications (on/off)
- SMS notifications (on/off)
- Push notifications (on/off)
**And** each toggle shows its current state clearly
**And** at least one notification method should remain enabled (optional warning)

### AC5: Save Preferences

**Given** I have made changes to my preferences
**When** I click "Save Preferences"
**Then** the API is called: PUT /api/v1/users/me/preferences
**And** I see a loading state during submission
**And** on success, I see a success message
**And** the form shows the updated values

### AC6: Error Handling

**Given** the API returns an error
**Then** a clear error message is displayed
**And** for network errors, show retry option
**And** the form remains in edit mode with my unsaved changes

### AC7: Preferences Used for Personalization

**Given** I have set my preferences
**Then** my preferences are stored on my profile
**And** they can be used for search result ordering (future Epic 3)

### AC8: Accessibility

**Given** I am using keyboard navigation
**Then** I can tab through all preference controls in logical order
**And** checkboxes and toggles have proper labels
**And** selected states are announced by screen readers
**And** success/error messages are accessible

---

## Tasks / Subtasks

- [x] **Task 1: Create Preferences API Client Function** (AC: 5, 6)
  - [x] 1.1: Add `updatePreferences` function to `apps/web/lib/api/user.ts`
  - [x] 1.2: Function signature: `(token: string, preferences: UpdatePreferencesDto) => Promise<UserProfile>`
  - [x] 1.3: Call PUT /api/v1/users/me/preferences endpoint
  - [x] 1.4: Handle error responses (ApiError) and network errors (NetworkError)
  - [x] 1.5: Add tests for new API function

- [x] **Task 2: Update Types for Preferences** (AC: 2, 3, 4)
  - [x] 2.1: Add `UpdatePreferencesDto` to `apps/web/lib/types/user.ts`
  - [x] 2.2: Add `CUISINE_OPTIONS` constant with available cuisines
  - [x] 2.3: Add `PRICE_RANGE_LABELS` constant mapping values to display labels
  - [x] 2.4: Ensure types align with `packages/shared-types/src/user.ts`

- [x] **Task 3: Create Preferences Form Component** (AC: 2, 3, 4, 5, 6, 8)
  - [x] 3.1: Create `apps/web/components/profile/preferences-form.tsx`
  - [x] 3.2: Use React Hook Form with Zod schema for validation
  - [x] 3.3: Add cuisine multi-select (checkbox group or multi-select component)
  - [x] 3.4: Add price range selector (radio group or button group)
  - [x] 3.5: Add notification toggles (Switch components)
  - [x] 3.6: Add loading state during form submission
  - [x] 3.7: Add error display with retry option for network errors
  - [x] 3.8: Add success message on save
  - [x] 3.9: Ensure accessibility (aria-labels, keyboard navigation)

- [x] **Task 4: Create Validation Schema** (AC: 2, 3, 4)
  - [x] 4.1: Create preferences validation in `apps/web/lib/validations/user.ts`
  - [x] 4.2: Validate cuisine as array of strings
  - [x] 4.3: Validate priceRange as 1-4
  - [x] 4.4: Validate notifications object structure

- [x] **Task 5: Create Preferences View Component** (AC: 1)
  - [x] 5.1: Create `apps/web/components/profile/preferences-view.tsx`
  - [x] 5.2: Display current cuisine preferences as tags/chips
  - [x] 5.3: Display price range with $ symbols
  - [x] 5.4: Display notification preferences as enabled/disabled list
  - [x] 5.5: Add "Edit Preferences" button

- [x] **Task 6: Integrate Preferences into Profile Page** (AC: 1, 7)
  - [x] 6.1: Add preferences section to `/profile` page
  - [x] 6.2: Toggle between PreferencesView and PreferencesForm
  - [x] 6.3: Pass current user preferences to components
  - [x] 6.4: Update profile data after successful save

- [x] **Task 7: Add Backend Endpoint (if not exists)** (AC: 5)
  - [x] 7.1: Check if PUT /api/v1/users/me/preferences exists in auth service
  - [x] 7.2: Updated DTO for preferences update (cuisine, priceRange, notifications)
  - [x] 7.3: Updated user preferences in database (JSONB field)
  - [x] 7.4: Return updated user profile

- [x] **Task 8: Add Comprehensive Tests** (AC: 1-8)
  - [x] 8.1: Unit tests for preferences validation schema
  - [x] 8.2: Unit tests for updatePreferences API function
  - [x] 8.3: Component tests for PreferencesView
  - [x] 8.4: Component tests for PreferencesForm
  - [x] 8.5: Integration tests for preferences flow on profile page
  - [x] 8.6: Run tests: `pnpm test --filter @repo/web` - All 264 tests passing

---

## Dev Notes

### Architecture Context

**Stack:**
- Next.js 14+ with App Router
- React Hook Form + Zod for form handling
- shadcn/ui components (Card, Button, Checkbox, Switch, Label)
- Tailwind CSS for styling
- React Context for auth state

**API Endpoint:**
```
PUT /api/v1/users/me/preferences
Headers:
  Authorization: Bearer <access_token>
  Content-Type: application/json

Request Body:
{
  "cuisine": ["Italian", "Japanese", "Thai"],
  "priceRange": 2,
  "notifications": {
    "email": true,
    "sms": false,
    "push": true
  }
}

Response: 200
{
  "user": { ...UserProfile with updated preferences }
}

Error Response: 400/401/500
{
  "error": {
    "code": "VALIDATION_ERROR" | "UNAUTHORIZED" | "INTERNAL_ERROR",
    "message": "Human-readable message",
    "details": { ...optional field errors }
  }
}
```

### Existing Code to Reference

**Types (packages/shared-types/src/user.ts):**
```typescript
export interface UserPreferences {
  cuisine: string[];
  priceRange: PriceRange;  // 1 | 2 | 3 | 4
  notifications: NotificationPreferences;
}

export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
}

export interface UpdatePreferencesDto {
  cuisine?: string[];
  priceRange?: PriceRange;
  notifications?: Partial<NotificationPreferences>;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  cuisine: [],
  priceRange: 2,
  notifications: { email: true, sms: false, push: true },
};
```

**Frontend Types (apps/web/lib/types/user.ts):**
- Already has `UserPreferences` interface
- Needs `UpdatePreferencesDto` added
- UserProfile includes `preferences: UserPreferences`

**API Pattern (apps/web/lib/api/user.ts):**
```typescript
export async function updatePreferences(
  accessToken: string,
  data: UpdatePreferencesDto
): Promise<UserProfile> {
  const response = await fetch(`${API_BASE}/api/v1/users/me/preferences`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(data),
  });
  // ... error handling pattern from updateProfile
}
```

### Component Structure

```
apps/web/components/profile/
├── profile-view.tsx        # Existing - shows profile info
├── profile-form.tsx        # Existing - edits profile
├── preferences-view.tsx    # NEW - displays preferences
└── preferences-form.tsx    # NEW - edits preferences
```

### UI Guidelines

**Cuisine Multi-Select:**
- Use checkbox group or multi-select dropdown
- Show selected cuisines as removable tags/chips
- Consider limiting to reasonable number (e.g., 5 max)

**Price Range:**
- Use radio button group or segmented control
- Show $ symbols visually: $, $$, $$$, $$$$
- Only one can be selected

**Notification Toggles:**
- Use shadcn Switch component
- Clear on/off states
- Group under "Notification Preferences" heading

### Cuisine Options Constant

```typescript
export const CUISINE_OPTIONS = [
  'Italian',
  'Japanese',
  'Chinese',
  'Mexican',
  'Indian',
  'Thai',
  'French',
  'Mediterranean',
  'American',
  'Korean',
  'Vietnamese',
  'Greek',
  'Spanish',
  'Middle Eastern',
] as const;
```

### Previous Story Learnings (Story 2-10)

1. **Auth Context Pattern:** Use `useAuth()` for accessToken
2. **Form State Management:** Track isLoading, error, successMessage states
3. **API Error Handling:** Use `getErrorMessage()` helper, detect NetworkError for retry
4. **Test Patterns:** Avoid fake timers, use controlled promises with `waitFor()`
5. **Accessibility:** Include aria-labels, role="alert" for errors, role="status" for success
6. **shadcn Components:** Card, Button, Input, Label already set up

### Testing Patterns

```typescript
// Mock API function
jest.mock('@/lib/api/user', () => ({
  updatePreferences: jest.fn(),
}));

// Test form submission
it('should call updatePreferences with correct data', async () => {
  const user = userEvent.setup();
  mockUpdatePreferences.mockResolvedValue(updatedProfile);

  render(<PreferencesForm user={mockUser} onSuccess={onSuccess} />);

  // Select a cuisine
  await user.click(screen.getByLabelText('Italian'));
  // Change price range
  await user.click(screen.getByRole('radio', { name: /\$\$$/i }));
  // Toggle notification
  await user.click(screen.getByRole('switch', { name: /sms/i }));

  await user.click(screen.getByRole('button', { name: /save/i }));

  await waitFor(() => {
    expect(mockUpdatePreferences).toHaveBeenCalledWith('test-token', {
      cuisine: ['Italian'],
      priceRange: 3,
      notifications: { email: true, sms: true, push: true },
    });
  });
});
```

---

## Definition of Done

- [ ] All acceptance criteria implemented and tested
- [ ] API endpoint PUT /api/v1/users/me/preferences functional
- [ ] Preferences form validates input correctly
- [ ] Cuisine multi-select works with proper UX
- [ ] Price range selection works correctly
- [ ] Notification toggles save properly
- [ ] Error handling with retry for network errors
- [ ] Accessibility requirements met
- [ ] All new tests pass (`pnpm test --filter @repo/web`)
- [ ] Code review completed
- [ ] No console errors or warnings

---

## Out of Scope

- Using preferences for actual search result ordering (Epic 3)
- Dietary restrictions or allergies
- Seating preferences (indoor/outdoor/bar)
- Avatar/profile picture editing (already in Story 2-10)
- Email change functionality
