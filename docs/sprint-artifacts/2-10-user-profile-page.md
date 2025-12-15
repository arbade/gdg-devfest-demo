# Story 2.10: User Profile Page

**Status:** done
**Story Points:** 3
**Priority:** P1 (Important)
**Epic:** 2 - User Authentication & Profiles

---

## Story

As an **authenticated user**,
I want to **view and edit my profile information**,
So that **I can keep my account details up to date**.

---

## Acceptance Criteria

### AC1: Profile Page Access

**Given** I am logged in
**When** I navigate to /profile (or click my avatar/name)
**Then** I see my profile page with my current information
**And** the page is protected (redirects to login if unauthenticated)

### AC2: Display User Information

**Given** I am on the profile page
**Then** I see the following information:
- Name
- Email (read-only)
- Phone number (optional)
- Avatar/Profile picture (placeholder if none)
- Account creation date
- Email verification status

### AC3: Edit Profile Form

**Given** I click "Edit Profile" button
**Then** I can edit the following fields:
- Name (required, min 2 characters)
- Phone number (optional, valid format)
**And** Email is shown but NOT editable (security)
**And** I see "Save" and "Cancel" buttons

### AC4: Save Profile Changes

**Given** I edit my profile and click "Save"
**When** the form is valid
**Then** the API is called: PUT /api/v1/users/me
**And** I see a loading state during submission
**And** on success, I see a success toast/message
**And** the form returns to view mode with updated data

### AC5: Error Handling

**Given** the API returns an error
**Then** a clear error message is displayed
**And** for network errors, show retry option
**And** form validation errors are shown inline
**And** the form remains in edit mode

### AC6: Logout Functionality

**Given** I am on the profile page
**When** I click "Log Out" button
**Then** I am logged out (access token cleared)
**And** I am redirected to the homepage
**And** the logout API is called to clear refresh token cookie

### AC7: Accessibility

**Given** I am using keyboard navigation
**Then** I can tab through all elements in logical order
**And** form fields have proper labels
**And** error messages are announced by screen readers
**And** success/error toasts are accessible

---

## Tasks / Subtasks

- [x] **Task 1: Create Profile Page Route** (AC: 1)
  - [x] 1.1: Create `apps/web/app/profile/page.tsx` with route protection
  - [x] 1.2: Evaluated - layout.tsx not needed (uses root layout)
  - [x] 1.3: Add redirect to login if not authenticated
  - [x] 1.4: Add loading state while checking auth

- [x] **Task 2: Create Profile API Client Functions** (AC: 4, 5)
  - [x] 2.1: Add `getProfile` function to `apps/web/lib/api/user.ts`
  - [x] 2.2: Add `updateProfile` function to `apps/web/lib/api/user.ts`
  - [x] 2.3: Add `logoutUser` function to `apps/web/lib/api/auth.ts`
  - [x] 2.4: Add tests for new API functions

- [x] **Task 3: Create Profile View Component** (AC: 2)
  - [x] 3.1: Create `apps/web/components/profile/profile-view.tsx`
  - [x] 3.2: Display user info (name, email, phone, avatar)
  - [x] 3.3: Display account metadata (created date, verification status)
  - [x] 3.4: Add "Edit Profile" button
  - [x] 3.5: Add "Log Out" button

- [x] **Task 4: Create Profile Edit Form** (AC: 3, 4, 5)
  - [x] 4.1: Create `apps/web/components/profile/profile-form.tsx`
  - [x] 4.2: Create validation schema in `apps/web/lib/validations/user.ts`
  - [x] 4.3: Integrate React Hook Form with Zod resolver
  - [x] 4.4: Add name field (required, min 2 chars)
  - [x] 4.5: Add phone field (optional, with validation)
  - [x] 4.6: Show email as read-only field
  - [x] 4.7: Add loading state and error handling
  - [x] 4.8: Add "Save" and "Cancel" buttons

- [x] **Task 5: Implement Logout Flow** (AC: 6)
  - [x] 5.1: Extend auth context with proper logout
  - [x] 5.2: Call logout API endpoint
  - [x] 5.3: Clear auth state and redirect to home
  - [x] 5.4: Handle logout errors gracefully

- [x] **Task 6: Add Profile Link to Header** (AC: 1)
  - [x] 6.1: Add profile link/avatar to homepage header when logged in
  - [x] 6.2: Show user name or avatar in header
  - [x] 6.3: Link to /profile page

- [x] **Task 7: Add Comprehensive Tests** (AC: 1-7)
  - [x] 7.1: Unit tests for validation schema
  - [x] 7.2: Component tests for ProfileView
  - [x] 7.3: Component tests for ProfileForm
  - [x] 7.4: Tests for API client functions
  - [x] 7.5: Tests for logout flow
  - [x] 7.6: Run tests: `pnpm test --filter @repo/web`

---

## Dev Notes

### Architecture Context

**Stack:**
- Next.js 14+ with App Router
- React Hook Form + Zod for form handling
- shadcn/ui components (Card, Button, Input, Label, Avatar)
- Tailwind CSS for styling
- React Context for auth state

**API Endpoints:**
```
GET    /api/v1/users/me
Response: 200 { user: UserProfile }

PUT    /api/v1/users/me
Request: { name, phone }
Response: 200 { user: UserProfile }
Error: 400 { error: { code: 'VALIDATION_ERROR', message, details } }

POST   /api/v1/auth/logout
Response: 200 { message: 'Logged out successfully' }
(Also clears httpOnly refresh token cookie)
```

### Existing Code to Reuse

The following code already exists from previous stories:

```typescript
// apps/web/lib/auth/auth-context.tsx - ALREADY EXISTS
export function useAuth(): AuthContextType {
  // Already has: accessToken, isAuthenticated, user, login, logout
}

// packages/shared-types/src/user.ts - TYPES READY
export interface UserProfile { ... }
export interface UpdateUserDto { name?: string; phone?: string; }
```

### File Structure

```
apps/web/
├── app/
│   └── profile/
│       └── page.tsx              # NEW - Profile page (protected route)
├── components/
│   └── profile/
│       ├── profile-view.tsx      # NEW - Display user info
│       ├── profile-form.tsx      # NEW - Edit profile form
│       └── index.ts              # NEW - Export components
├── lib/
│   ├── api/
│   │   ├── auth.ts               # UPDATE - Add logoutUser
│   │   └── user.ts               # NEW - Profile API functions
│   └── validations/
│       └── user.ts               # NEW - Profile validation schemas
└── __tests__/
    ├── lib/
    │   ├── api/user.test.ts      # NEW
    │   └── validations/user.test.ts # NEW
    └── components/
        └── profile/
            ├── profile-view.test.tsx  # NEW
            └── profile-form.test.tsx  # NEW
```

### Component Patterns

**Profile View Pattern:**
```typescript
// apps/web/components/profile/profile-view.tsx
interface ProfileViewProps {
  user: UserProfile;
  onEdit: () => void;
  onLogout: () => void;
}

export function ProfileView({ user, onEdit, onLogout }: ProfileViewProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-4">
          <Avatar>
            <AvatarImage src={user.avatarUrl || undefined} />
            <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-bold">{user.name}</h1>
            <p className="text-muted-foreground">{user.email}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Phone, created date, verification status */}
      </CardContent>
      <CardFooter className="flex gap-2">
        <Button onClick={onEdit}>Edit Profile</Button>
        <Button variant="ghost" onClick={onLogout}>Log Out</Button>
      </CardFooter>
    </Card>
  );
}
```

**Profile Form Pattern:**
```typescript
// apps/web/components/profile/profile-form.tsx
interface ProfileFormProps {
  user: UserProfile;
  onSuccess: (updatedUser: UserProfile) => void;
  onCancel: () => void;
}

export function ProfileForm({ user, onSuccess, onCancel }: ProfileFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name,
      phone: user.phone || '',
    },
  });

  const onSubmit = async (data: ProfileFormValues) => {
    setIsLoading(true);
    setError(null);
    try {
      const updatedUser = await updateProfile(data);
      onSuccess(updatedUser);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };
  // ...
}
```

**Validation Schema:**
```typescript
// apps/web/lib/validations/user.ts
export const profileSchema = z.object({
  name: z.string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be less than 100 characters')
    .trim(),
  phone: z.string()
    .optional()
    .refine(
      (val) => !val || /^\+?[1-9]\d{1,14}$/.test(val),
      'Please enter a valid phone number'
    ),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;
```

**API Client:**
```typescript
// apps/web/lib/api/user.ts
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export async function getProfile(accessToken: string): Promise<UserProfile> {
  const response = await fetch(`${API_BASE_URL}/api/v1/users/me`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const data = await response.json();
    throw new ApiError(data.error.code, data.error.message);
  }

  const data = await response.json();
  return data.user;
}

export async function updateProfile(
  accessToken: string,
  data: UpdateUserDto
): Promise<UserProfile> {
  const response = await fetch(`${API_BASE_URL}/api/v1/users/me`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new ApiError(errorData.error.code, errorData.error.message);
  }

  const responseData = await response.json();
  return responseData.user;
}
```

### Protected Route Pattern

```typescript
// apps/web/app/profile/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { ProfileView, ProfileForm } from '@/components/profile';

export default function ProfilePage() {
  const router = useRouter();
  const { isAuthenticated, accessToken, user, logout } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [profileData, setProfileData] = useState(user);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/');
      // Could also open login modal instead
    }
  }, [isAuthenticated, router]);

  if (!isAuthenticated || !user) {
    return <LoadingSpinner />; // Or redirect happens
  }

  const handleLogout = async () => {
    await logoutUser(); // Clear httpOnly cookie
    logout(); // Clear local state
    router.push('/');
  };

  if (isEditing) {
    return (
      <ProfileForm
        user={profileData || user}
        onSuccess={(updated) => {
          setProfileData(updated);
          setIsEditing(false);
        }}
        onCancel={() => setIsEditing(false)}
      />
    );
  }

  return (
    <ProfileView
      user={profileData || user}
      onEdit={() => setIsEditing(true)}
      onLogout={handleLogout}
    />
  );
}
```

### Security Considerations

1. **Route Protection:** Profile page must redirect unauthenticated users
2. **Email Read-Only:** Email field should NOT be editable (prevent account takeover)
3. **Token Handling:** Pass accessToken to API calls via Authorization header
4. **Logout:** Must call backend to clear httpOnly refresh token cookie
5. **Input Validation:** Server-side validation in addition to client-side

### Previous Story Intelligence

**From Story 2-9 (Login UI):**
- Auth context with login/logout already exists
- User object shape: `{ id, email, name }`
- Pattern for protected routes (check `isAuthenticated`)
- Error handling with ApiError and NetworkError classes

**Files Created in 2-9 to Reference:**
- `apps/web/lib/auth/auth-context.tsx` - Auth state management
- `apps/web/lib/api/auth.ts` - API error handling patterns
- `apps/web/components/auth/login-form.tsx` - Form with React Hook Form + Zod

---

## Dependencies

### Internal Dependencies
- Story 2.9 (Login UI) - Auth context and login flow must be complete ✅
- Story 2.3 (User Login API) - Backend must return user data

### External Dependencies
- Backend `/api/v1/users/me` endpoint must be available
- shadcn/ui Avatar component (may need to add)

---

## Testing Requirements

### Unit Tests
- Profile validation schema (name length, phone format)
- `getProfile` API function
- `updateProfile` API function
- `logoutUser` API function

### Component Tests
- ProfileView renders user information correctly
- ProfileView "Edit" button triggers callback
- ProfileView "Log Out" button triggers callback
- ProfileForm shows validation errors
- ProfileForm submits correctly on valid data
- ProfileForm handles API errors
- ProfileForm "Cancel" button triggers callback
- Profile page redirects when not authenticated

### Integration Tests
- Full edit flow: view → edit → save → updated view
- Logout flow: click logout → state cleared → redirected

---

## Acceptance Checklist

- [x] Profile page accessible at /profile
- [x] Page redirects to home if not authenticated
- [x] User info displayed (name, email, phone, avatar)
- [x] "Edit Profile" opens edit form
- [x] Name and phone fields editable
- [x] Email shown but not editable
- [x] Form validation works (name min 2 chars)
- [x] Save updates profile via API
- [x] Success message shown after save
- [x] Error messages displayed on failure
- [x] "Cancel" returns to view mode
- [x] "Log Out" clears auth and redirects
- [x] All keyboard navigation works
- [x] All tests pass (215 tests)

---

## Dev Agent Record

### Context Reference

- Previous Story: `docs/sprint-artifacts/2-9-login-ui-with-error-handling.md`
- Architecture: `docs/architecture.md` (Section: ADR-005 Frontend Architecture)
- Shared Types: `packages/shared-types/src/user.ts`
- Epics: `docs/epics.md` (Story 2.10)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Added @radix-ui/react-avatar and @radix-ui/react-label dependencies
- Profile page uses auth context for protected route pattern
- Form validation uses same patterns as login/registration forms

### Completion Notes

**Implementation Summary:**

All 7 tasks completed successfully. The profile page implements a complete user profile management flow:

1. **Profile Page Route** - Protected route at /profile with auth redirect and loading state
2. **API Client Functions** - getProfile, updateProfile, logoutUser with proper error handling
3. **ProfileView Component** - Displays user info with avatar, metadata, edit/logout buttons
4. **ProfileForm Component** - Edit form with validation, loading state, error handling, retry for network errors
5. **Logout Flow** - Calls backend API to clear httpOnly cookie, then clears local state
6. **Header Integration** - Avatar and name link to /profile when authenticated
7. **Comprehensive Tests** - 69 new tests added (215 total passing)

**Key Features:**
- Email field is read-only (security requirement)
- Phone validation uses E.164 format
- Network errors show retry button
- Success message displays after save
- Avatar with initials fallback
- Email verification status display
- Profile page fetches full data from API (not hardcoded defaults)

**Test Results:** 215 tests passing across 13 test suites
- Profile validation schema: 12 tests
- Profile API client: 9 tests
- ProfileView component: 12 tests
- ProfileForm component: 19 tests
- Profile page tests: 12 tests (auth redirect, loading, edit mode, logout)
- Logout API tests: 4 tests
- Previous tests: 147 tests

**Code Review Fixes Applied:**
- H1: Added missing profile page tests (12 tests)
- M1: Fixed React act() warnings by removing fake timers
- M2: Profile page now calls getProfile API instead of hardcoding defaults
- L2: Fixed button label from "Save Changes" to "Save" per AC3

### File List

**New Files Created:**
- `apps/web/app/profile/page.tsx` - Profile page with view/edit modes, API fetching
- `apps/web/components/profile/profile-view.tsx` - User info display component
- `apps/web/components/profile/profile-form.tsx` - Profile edit form with validation
- `apps/web/components/profile/index.ts` - Component exports
- `apps/web/components/ui/avatar.tsx` - shadcn/ui Avatar component
- `apps/web/components/ui/label.tsx` - shadcn/ui Label component
- `apps/web/lib/api/user.ts` - getProfile, updateProfile functions
- `apps/web/lib/validations/user.ts` - Profile validation schema
- `apps/web/lib/types/user.ts` - UserProfile, UpdateUserDto types
- `apps/web/__tests__/lib/validations/user.test.ts` - 12 validation tests
- `apps/web/__tests__/lib/api/user.test.ts` - 9 API client tests
- `apps/web/__tests__/components/profile/profile-view.test.tsx` - 12 component tests
- `apps/web/__tests__/components/profile/profile-form.test.tsx` - 19 component tests
- `apps/web/__tests__/app/profile/page.test.tsx` - 12 profile page tests

**Modified Files:**
- `apps/web/lib/api/auth.ts` - Added logoutUser function
- `apps/web/__tests__/lib/api/auth.test.ts` - Added 4 logout tests
- `apps/web/app/page.tsx` - Added profile link with avatar in header
- `apps/web/package.json` - Added @radix-ui/react-avatar, @radix-ui/react-label

---

## Change Log

| Date       | Change                                        | Author    |
| ---------- | --------------------------------------------- | --------- |
| 2025-12-05 | Story created with comprehensive context      | SM Agent  |
| 2025-12-05 | All 7 tasks implemented, 203 tests passing    | Dev Agent |
| 2025-12-05 | Code review: Fixed 4 issues, added 12 tests   | SM Agent  |

---

_Story complete. All acceptance criteria met, 215 tests passing._
