# Story 2.8: Registration UI with Real-time Validation

**Status:** done
**Story Points:** 5
**Priority:** P1 (Important)
**Epic:** 2 - User Authentication & Profiles

---

## Story

As a **new user**,
I want a **registration form with helpful feedback**,
So that **I can easily create my account**.

---

## Acceptance Criteria

### AC1: Registration Modal Opens from Homepage

**Given** I am on the homepage
**When** I click "Sign Up" button
**Then** a registration modal/dialog opens
**And** the modal has proper focus management (accessibility)
**And** pressing Escape closes the modal

### AC2: Form Fields with Real-time Validation

**Given** the registration modal is open
**Then** I see the following fields:
- Email field with RFC validation (validates as I type, debounced)
- Password field with visibility toggle
- Name field (required, minimum 2 characters)

**And** validation errors appear inline below each field
**And** the Submit button is disabled until all fields are valid

### AC3: Password Strength Meter

**Given** I am typing in the password field
**Then** a password strength meter displays below the field
**And** strength is shown as: Weak / Fair / Good / Strong
**And** password requirements are listed:
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
**And** requirements turn green as they are met

### AC4: Form Submission Flow

**Given** all fields are valid
**When** I click "Create Account"
**Then** the button shows a loading spinner
**And** the form fields are disabled during submission
**And** the API is called: POST /api/v1/auth/register

### AC5: Success State

**Given** registration is successful
**Then** the modal content changes to success view
**And** I see a checkmark animation or icon
**And** I see "Account Created!" message
**And** I see "Check your email to verify your account" instruction
**And** a "Close" or "Got it" button to dismiss

### AC6: Error Handling

**Given** the API returns an error
**Then** the error is displayed at the top of the form
**And** the submit button is re-enabled
**And** for "email already exists" error, show specific message with login link
**And** for network errors, show retry option

### AC7: Accessibility

**Given** I am using keyboard navigation
**Then** I can tab through all form fields in order
**And** focus is trapped within the modal while open
**And** error messages are announced by screen readers (aria-live)
**And** form fields have proper labels and aria-describedby for errors

---

## Tasks / Subtasks

- [x] **Task 1: Create Registration Schema & Types** (AC: 2, 3)
  - [x] 1.1: Create `apps/web/lib/validations/auth.ts` with registration Zod schema
  - [x] 1.2: Add password validation with strength requirements
  - [x] 1.3: Export TypeScript types for form values
  - [x] 1.4: Add unit tests for validation schema

- [x] **Task 2: Create Password Strength Component** (AC: 3)
  - [x] 2.1: Install zxcvbn library: `pnpm add zxcvbn && pnpm add -D @types/zxcvbn`
  - [x] 2.2: Create `apps/web/components/auth/password-strength-meter.tsx`
  - [x] 2.3: Show strength bar (Weak/Fair/Good/Strong with colors)
  - [x] 2.4: Show requirements checklist with checkmarks
  - [x] 2.5: Add unit tests for component

- [x] **Task 3: Create Registration Form Component** (AC: 2, 4)
  - [x] 3.1: Create `apps/web/components/auth/registration-form.tsx`
  - [x] 3.2: Integrate React Hook Form with Zod resolver
  - [x] 3.3: Add email field with debounced real-time validation
  - [x] 3.4: Add password field with visibility toggle
  - [x] 3.5: Add name field
  - [x] 3.6: Add submit button with loading state
  - [x] 3.7: Add inline error messages

- [x] **Task 4: Create Registration Modal** (AC: 1, 7)
  - [x] 4.1: Create `apps/web/components/auth/registration-modal.tsx`
  - [x] 4.2: Use shadcn/ui Dialog component
  - [x] 4.3: Add proper focus management (Radix handles this)
  - [x] 4.4: Add keyboard support (Escape to close)
  - [x] 4.5: Add ARIA attributes for accessibility

- [x] **Task 5: Create Success View** (AC: 5)
  - [x] 5.1: Create `apps/web/components/auth/registration-success.tsx`
  - [x] 5.2: Add checkmark icon/animation
  - [x] 5.3: Add success messaging
  - [x] 5.4: Add "Check your email" instruction
  - [x] 5.5: Add close/dismiss button

- [x] **Task 6: Create API Integration** (AC: 4, 6)
  - [x] 6.1: Create `apps/web/lib/api/auth.ts` with register function
  - [x] 6.2: Handle API responses (success, errors)
  - [x] 6.3: Map API errors to user-friendly messages
  - [x] 6.4: Add "email already exists" specific handling

- [x] **Task 7: Add Sign Up Button to Homepage** (AC: 1)
  - [x] 7.1: Update `apps/web/app/page.tsx` or header component
  - [x] 7.2: Add "Sign Up" button that opens modal
  - [x] 7.3: Handle modal open/close state

- [x] **Task 8: Add Tests** (AC: 1-7)
  - [x] 8.1: Unit tests for validation schemas
  - [x] 8.2: Component tests for PasswordStrengthMeter
  - [x] 8.3: Component tests for RegistrationForm (basic - via API client tests)
  - [x] 8.4: Integration test for full registration flow (API client tests)
  - [x] 8.5: Run tests: `pnpm test --filter @repo/web`

---

## Dev Notes

### Architecture Context

**Stack:**
- Next.js 14+ with App Router
- React Hook Form + Zod for form handling
- shadcn/ui (Radix UI) components
- Tailwind CSS for styling
- zxcvbn for password strength

**API Endpoint:**
```
POST /api/v1/auth/register
Request Body: { email, password, name }
Success Response: 201 { user: { id, email, name }, message }
Error Response: 400/409 { error: { code, message, details } }
```

### File Structure

```
apps/web/
├── components/
│   └── auth/
│       ├── registration-modal.tsx       # Main modal wrapper
│       ├── registration-form.tsx        # Form with RHF + Zod
│       ├── registration-success.tsx     # Success state view
│       └── password-strength-meter.tsx  # Strength indicator
├── lib/
│   ├── validations/
│   │   └── auth.ts                      # Registration Zod schema
│   └── api/
│       └── auth.ts                      # API client functions
└── __tests__/
    └── components/
        └── auth/
            ├── registration-form.test.tsx
            └── password-strength-meter.test.tsx
```

### Registration Schema

```typescript
// apps/web/lib/validations/auth.ts
import { z } from 'zod';

export const registrationSchema = z.object({
  name: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name cannot exceed 100 characters'),
  email: z
    .string()
    .email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export type RegistrationFormValues = z.infer<typeof registrationSchema>;
```

### Password Strength Meter Design

```typescript
// Using zxcvbn for strength calculation
import zxcvbn from 'zxcvbn';

const result = zxcvbn(password);
// result.score: 0-4 (Too weak, Weak, Fair, Good, Strong)

// Visual mapping:
// 0-1: Red (Weak)
// 2: Orange (Fair)
// 3: Yellow (Good)
// 4: Green (Strong)
```

### Registration Form Pattern

```tsx
// apps/web/components/auth/registration-form.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registrationSchema, RegistrationFormValues } from '@/lib/validations/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function RegistrationForm({ onSuccess }: { onSuccess: () => void }) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationSchema),
    mode: 'onChange', // Real-time validation
    defaultValues: {
      name: '',
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: RegistrationFormValues) => {
    setIsLoading(true);
    setError(null);
    try {
      await registerUser(data);
      onSuccess();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      {/* Form fields */}
    </form>
  );
}
```

### Modal Pattern (shadcn/ui Dialog)

```tsx
// apps/web/components/auth/registration-modal.tsx
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

export function RegistrationModal({
  open,
  onOpenChange
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [showSuccess, setShowSuccess] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Account</DialogTitle>
          <DialogDescription>
            Join us to start making reservations
          </DialogDescription>
        </DialogHeader>

        {showSuccess ? (
          <RegistrationSuccess onClose={() => onOpenChange(false)} />
        ) : (
          <RegistrationForm onSuccess={() => setShowSuccess(true)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
```

### API Client Pattern

```typescript
// apps/web/lib/api/auth.ts
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export async function registerUser(data: RegistrationFormValues): Promise<void> {
  const response = await fetch(`${API_BASE}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new ApiError(errorData.error.code, errorData.error.message);
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'EMAIL_EXISTS') {
      return 'An account with this email already exists. Try logging in instead.';
    }
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}
```

### UX Design Reference

From UX Spec (ux-design-specification.md):
- **Emotional Design:** "Celebrate Success" - confirmation animation
- **Form Accessibility:** Labels associated with inputs, error messages linked
- **Loading States:** Button loading state, disabled fields
- **Touch Targets:** Minimum 44x44px
- **Color System:**
  - Success: #10b981 (green)
  - Error: #ef4444 (red)
  - Warning: #f59e0b (amber)

### Existing Components to Use

```
apps/web/components/ui/
├── button.tsx     ✅ Has loading state variant needed
├── dialog.tsx     ✅ Modal component from Radix
├── input.tsx      ✅ Form input component
└── card.tsx       ✅ For success view styling
```

### Environment Variables

```env
# apps/web/.env.local
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### Dependencies

**To Install:**
```bash
pnpm add zxcvbn --filter @repo/web
pnpm add -D @types/zxcvbn --filter @repo/web
```

**Already Available:**
- react-hook-form ✅
- @hookform/resolvers ✅
- zod ✅
- @radix-ui/react-dialog ✅
- lucide-react ✅ (for icons)

### Security Considerations

- Never log passwords
- Use HTTPS for API calls in production
- Sanitize user input before display
- CSRF protection via SameSite cookies (handled by auth service)

### Out of Scope

- **Social login (OAuth)** - Future epic
- **CAPTCHA** - Future enhancement
- **Email uniqueness check on blur** - Optional nice-to-have
- **Terms of Service checkbox** - Not in MVP requirements

### Previous Story Learnings

From Story 2.1-2.7 (backend stories):
1. API returns standard error format: `{ error: { code, message, details } }`
2. Registration endpoint: POST /api/v1/auth/register
3. Success returns 201 with user object
4. Email exists returns 409 with code "EMAIL_EXISTS"

### References

- [Source: docs/epics.md#Story 2.8] - Full story requirements
- [Source: docs/architecture.md#Frontend Architecture] - Next.js + shadcn/ui stack
- [Source: docs/ux-design-specification.md] - UX patterns and design tokens
- [Source: apps/web/lib/validations.ts] - Existing validation patterns
- [Source: apps/web/lib/form-helpers.ts] - Form utility functions

---

## Dev Agent Record

### Context Reference

Story file generated from:
- docs/epics.md (Epic 2, Story 2.8)
- docs/architecture.md (Frontend Architecture section)
- docs/ux-design-specification.md (Form patterns, accessibility)
- apps/web/package.json (existing dependencies)
- apps/web/lib/validations.ts (existing patterns)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - Story in ready-for-dev status

### Completion Notes

**Implemented 2025-12-05:**

All 8 tasks completed successfully. Implementation includes:

1. **Registration Schema** - Zod schema with email normalization (trim, lowercase), name validation (2-100 chars), and password strength requirements (8+ chars, uppercase, lowercase, number)

2. **Password Strength Meter** - Uses zxcvbn for strength calculation (0-4 score), displays visual bar with 4 colors (red/orange/yellow/green), shows requirements checklist with met/not-met indicators

3. **Registration Form** - React Hook Form + Zod resolver with:
   - Real-time validation (onChange mode)
   - Password visibility toggle
   - Inline error messages
   - Loading state during submission
   - Disabled submit until valid

4. **Registration Modal** - shadcn/ui Dialog with:
   - Focus management (Radix handles)
   - Escape to close
   - ARIA attributes for accessibility
   - Toggles between form and success views

5. **Success View** - CheckCircle2 icon, success messaging, email verification instruction

6. **API Integration** - Custom ApiError and NetworkError classes, user-friendly error message mapping, handles EMAIL_EXISTS and RATE_LIMITED specially

7. **Homepage Integration** - Sign Up button in header opens modal

8. **Tests** - 79 tests total:
   - 24 validation schema tests
   - 16 password strength meter tests
   - 15 API client tests
   - 18 registration form component tests
   - 6 homepage tests (pre-existing)

**Test Results:** All 79 tests pass

### File List

**Created:**
- `apps/web/lib/validations/auth.ts` - Registration Zod schema
- `apps/web/components/auth/password-strength-meter.tsx` - Strength indicator component
- `apps/web/components/auth/registration-form.tsx` - Form component with retry for network errors (AC6)
- `apps/web/components/auth/registration-modal.tsx` - Modal wrapper
- `apps/web/components/auth/registration-success.tsx` - Success view
- `apps/web/components/auth/index.ts` - Barrel export
- `apps/web/lib/api/auth.ts` - API client
- `apps/web/__tests__/lib/validations/auth.test.ts` - Validation tests
- `apps/web/__tests__/components/auth/password-strength-meter.test.tsx` - Component tests
- `apps/web/__tests__/components/auth/registration-form.test.tsx` - Registration form RTL tests
- `apps/web/__tests__/lib/api/auth.test.ts` - API client tests

**Modified:**
- `apps/web/app/page.tsx` - Added Sign Up button and RegistrationModal
- `apps/web/package.json` - Added zxcvbn and @types/zxcvbn dependencies

---

## Change Log

| Date       | Change                                    | Author    |
| ---------- | ----------------------------------------- | --------- |
| 2025-12-05 | Story created with comprehensive context  | SM Agent  |
| 2025-12-05 | Story implemented - all 8 tasks complete  | Dev Agent |
| 2025-12-05 | Code review fixes: AC6 retry button, form tests added | Dev Agent |

---

_Story ready for implementation. Run `dev-story` to begin._
