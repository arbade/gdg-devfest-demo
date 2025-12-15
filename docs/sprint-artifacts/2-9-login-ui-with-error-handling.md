# Story 2.9: Login UI with Error Handling

**Status:** done
**Story Points:** 3
**Priority:** P1 (Important)
**Epic:** 2 - User Authentication & Profiles

---

## Story

As a **returning user**,
I want to **log in easily**,
So that **I can access my account**.

---

## Acceptance Criteria

### AC1: Login Modal Opens from Homepage

**Given** I am on the homepage
**When** I click "Log In" button
**Then** a login modal/dialog opens
**And** the modal has proper focus management (accessibility)
**And** pressing Escape closes the modal

### AC2: Form Fields

**Given** the login modal is open
**Then** I see the following fields:
- Email field (required)
- Password field with show/hide toggle
- "Forgot password?" link
- Submit button ("Log In")

**And** the form has a link to registration ("Don't have an account? Sign up")

### AC3: Form Submission Flow

**Given** I enter valid credentials
**When** I click "Log In"
**Then** the button shows a loading spinner
**And** the form fields are disabled during submission
**And** the API is called: POST /api/v1/auth/login
**And** access token is stored in memory (NOT localStorage)
**And** refresh token is handled via httpOnly cookie

### AC4: Success Handling

**Given** login is successful
**Then** the modal closes
**And** the page updates to show logged-in state
**And** user is redirected to previous page or home
**And** a success toast may appear (optional)

### AC5: Error Handling

**Given** the API returns an error
**Then** a clear error message is displayed at the top of the form
**And** the submit button is re-enabled
**And** form fields are highlighted appropriately
**And** no sensitive info is revealed (don't say "wrong password" specifically)
**And** for network errors, show retry option

### AC6: Accessibility

**Given** I am using keyboard navigation
**Then** I can tab through all form fields in order
**And** focus is trapped within the modal while open
**And** error messages are announced by screen readers (aria-live)
**And** form fields have proper labels and aria-describedby for errors

### AC7: Integration with Registration

**Given** I am on the login modal
**When** I click "Sign up" link
**Then** the login modal closes
**And** the registration modal opens
**And** vice versa from registration to login

---

## Tasks / Subtasks

- [x] **Task 1: Extend Validation Schema & Tests** (AC: 2)
  - [x] 1.1: Add tests for `loginSchema` in `apps/web/__tests__/lib/validations/auth.test.ts`
  - [x] 1.2: Verify existing `loginSchema` exports work correctly

- [x] **Task 2: Create Login Form Component** (AC: 2, 3, 5)
  - [x] 2.1: Create `apps/web/components/auth/login-form.tsx`
  - [x] 2.2: Integrate React Hook Form with Zod resolver using `loginSchema`
  - [x] 2.3: Add email field with real-time validation
  - [x] 2.4: Add password field with visibility toggle (reuse pattern from registration)
  - [x] 2.5: Add submit button with loading state
  - [x] 2.6: Add inline error messages with aria-describedby
  - [x] 2.7: Add "Forgot password?" link (route to /forgot-password or open modal)
  - [x] 2.8: Add error alert for API errors with retry for network errors
  - [x] 2.9: Add link to switch to registration modal

- [x] **Task 3: Create Login Modal** (AC: 1, 6, 7)
  - [x] 3.1: Create `apps/web/components/auth/login-modal.tsx`
  - [x] 3.2: Use shadcn/ui Dialog component (same pattern as registration)
  - [x] 3.3: Add proper focus management (Radix handles this)
  - [x] 3.4: Add keyboard support (Escape to close)
  - [x] 3.5: Add ARIA attributes for accessibility
  - [x] 3.6: Add onSwitchToRegister callback prop for modal switching

- [x] **Task 4: Create Auth Context/Store** (AC: 3, 4)
  - [x] 4.1: Create `apps/web/lib/auth/auth-context.tsx` with React Context
  - [x] 4.2: Store access token in memory (useState/useRef)
  - [x] 4.3: Add `login`, `logout`, `isAuthenticated` methods
  - [x] 4.4: Handle token refresh logic placeholder
  - [x] 4.5: Wrap app with AuthProvider in layout

- [x] **Task 5: Extend API Client** (AC: 3, 5)
  - [x] 5.1: Add tests for `loginUser` function in `apps/web/__tests__/lib/api/auth.test.ts`
  - [x] 5.2: Extend `getErrorMessage` for login-specific error codes
  - [x] 5.3: Handle INVALID_CREDENTIALS error code

- [x] **Task 6: Update Homepage with Login Button** (AC: 1, 4, 7)
  - [x] 6.1: Add "Log In" button to homepage header (already exists as ghost button)
  - [x] 6.2: Add state for login modal visibility
  - [x] 6.3: Implement modal switching between login and registration
  - [x] 6.4: Update UI to show logged-in state when authenticated

- [x] **Task 7: Add Comprehensive Tests** (AC: 1-7)
  - [x] 7.1: Unit tests for login validation schema
  - [x] 7.2: Component tests for LoginForm
  - [x] 7.3: Component tests for LoginModal
  - [x] 7.4: Tests for API client loginUser
  - [x] 7.5: Tests for auth context
  - [x] 7.6: Run tests: `pnpm test --filter @repo/web`

---

## Dev Notes

### Architecture Context

**Stack:**
- Next.js 14+ with App Router
- React Hook Form + Zod for form handling
- shadcn/ui (Radix UI) components
- Tailwind CSS for styling
- React Context for auth state (token in memory)

**API Endpoint:**
```
POST /api/v1/auth/login
Request Body: { email, password }
Success Response: 200 { accessToken, user: { id, email, name } }
Error Response: 401 { error: { code: 'INVALID_CREDENTIALS', message } }
```

**Cookie Handling:**
- Refresh token is set as httpOnly cookie by backend
- Frontend receives access token in response body
- Access token stored in memory (NOT localStorage per architecture)

### Existing Code to Reuse

The following code already exists from Story 2-8:

```typescript
// apps/web/lib/validations/auth.ts - ALREADY EXISTS
export const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Please enter a valid email address').toLowerCase().trim(),
  password: z.string().min(1, 'Password is required'),
});
export type LoginFormValues = z.infer<typeof loginSchema>;

// apps/web/lib/api/auth.ts - ALREADY EXISTS
export async function loginUser(data: LoginFormValues): Promise<{ accessToken: string }> { ... }
export class ApiError extends Error { ... }
export class NetworkError extends Error { ... }
export function getErrorMessage(error: unknown): string { ... }
```

### File Structure

```
apps/web/
├── components/
│   └── auth/
│       ├── registration-modal.tsx       # Existing
│       ├── registration-form.tsx        # Existing
│       ├── registration-success.tsx     # Existing
│       ├── password-strength-meter.tsx  # Existing
│       ├── login-modal.tsx              # NEW
│       ├── login-form.tsx               # NEW
│       └── index.ts                     # UPDATE - add exports
├── lib/
│   ├── validations/
│   │   └── auth.ts                      # EXISTS - loginSchema ready
│   ├── api/
│   │   └── auth.ts                      # EXISTS - loginUser ready
│   └── auth/
│       └── auth-context.tsx             # NEW
├── app/
│   ├── layout.tsx                       # UPDATE - wrap with AuthProvider
│   └── page.tsx                         # UPDATE - add login modal
└── __tests__/
    ├── lib/
    │   ├── validations/auth.test.ts     # UPDATE - add login tests
    │   └── api/auth.test.ts             # UPDATE - add login tests
    └── components/
        └── auth/
            ├── login-form.test.tsx      # NEW
            └── login-modal.test.tsx     # NEW
```

### Component Patterns

**Login Form Pattern (mirror registration-form.tsx):**
```typescript
// apps/web/components/auth/login-form.tsx
interface LoginFormProps {
  onSuccess: () => void;
  onForgotPassword?: () => void;
  onSwitchToRegister?: () => void;
}

export function LoginForm({ onSuccess, onForgotPassword, onSwitchToRegister }: LoginFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth(); // from auth-context

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onChange',
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);
    setError(null);
    setIsNetworkError(false);
    try {
      const response = await loginUser(data);
      login(response.accessToken); // Store in memory via context
      onSuccess();
    } catch (err) {
      setError(getErrorMessage(err));
      setIsNetworkError(err instanceof NetworkError);
    } finally {
      setIsLoading(false);
    }
  };
  // ...
}
```

**Auth Context Pattern:**
```typescript
// apps/web/lib/auth/auth-context.tsx
interface AuthContextType {
  accessToken: string | null;
  isAuthenticated: boolean;
  login: (token: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const login = useCallback((token: string) => {
    setAccessToken(token);
  }, []);

  const logout = useCallback(() => {
    setAccessToken(null);
    // Call logout API endpoint here
  }, []);

  return (
    <AuthContext.Provider value={{
      accessToken,
      isAuthenticated: !!accessToken,
      login,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
```

### Error Messages

Extend `getErrorMessage` for login-specific codes:

```typescript
case 'INVALID_CREDENTIALS':
  return 'Invalid email or password. Please try again.';
case 'ACCOUNT_LOCKED':
  return 'Your account has been locked due to too many failed attempts. Please try again later.';
case 'EMAIL_NOT_VERIFIED':
  return 'Please verify your email address before logging in.';
```

### Security Considerations

1. **Token Storage:** Access token MUST be stored in memory (React state), NOT localStorage
2. **No Sensitive Errors:** Never reveal which field (email vs password) was wrong
3. **Rate Limiting:** Backend handles rate limiting, frontend shows generic error
4. **CSRF:** Using httpOnly cookies requires CSRF protection (backend responsibility)

### Previous Story Intelligence

**From Story 2-8 (Registration UI):**
- Password visibility toggle pattern works well
- React Hook Form + Zod resolver integration pattern
- Error alert with retry button for network errors
- Modal switching can use callback props
- Test patterns using @testing-library/user-event

**Files Created in 2-8 to Reference:**
- `apps/web/components/auth/registration-form.tsx` - Form pattern
- `apps/web/components/auth/registration-modal.tsx` - Modal pattern
- `apps/web/__tests__/components/auth/registration-form.test.tsx` - Test patterns

---

## Dependencies

### Internal Dependencies
- Story 2.3 (User Login API) - Backend must be complete
- Story 2.8 (Registration UI) - Shares validation schema and API client

### External Dependencies
- None (all libraries already installed)

---

## Testing Requirements

### Unit Tests
- Login schema validation (email required, password required)
- `loginUser` API function
- `getErrorMessage` with login error codes
- Auth context (login, logout, isAuthenticated)

### Component Tests
- LoginForm renders all fields
- Form validation shows errors
- Submit calls API with correct data
- Success calls onSuccess callback
- Network error shows retry button
- Loading state disables form
- Password toggle works
- "Forgot password" link works
- "Sign up" link works

### Integration Tests
- Full login flow: enter credentials → submit → success/error
- Modal switching: login → register → login

---

## Acceptance Checklist

- [x] Login modal opens from homepage "Log In" button
- [x] Email and password fields with proper validation
- [x] Password visibility toggle works
- [x] "Forgot password" link present (can be placeholder route)
- [x] Loading state shows during submission
- [x] Success closes modal and updates auth state
- [x] Error messages display without revealing sensitive info
- [x] Network error shows retry button
- [x] Keyboard navigation works (tab, escape)
- [x] Screen reader announces errors
- [x] Can switch between login and registration modals
- [x] All tests pass (146 tests)

---

## Dev Agent Record

### Context Reference

- Previous Story: `docs/sprint-artifacts/2-8-registration-ui-with-realtime-validation.md`
- Architecture: `docs/architecture.md` (Section: ADR-005 Frontend Architecture)
- Epics: `docs/epics.md` (Story 2.9)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Fixed registration form test TypeScript errors (unused import, incorrect type annotation)
- Fixed login form test pattern mismatch (/required/i → /password is required/i)
- Fixed page tests by wrapping with AuthProvider (useAuth hook dependency)

### Completion Notes

**Implementation Summary:**

All 7 tasks completed successfully. The login UI implements a complete authentication flow with:

1. **Login Form Component** - Full React Hook Form + Zod integration with real-time validation, password visibility toggle, error handling with retry for network errors, and navigation links
2. **Login Modal** - shadcn/ui Dialog with proper accessibility (focus management, Escape to close)
3. **Auth Context** - React Context storing access token in memory (NOT localStorage per security requirements), with login/logout/isAuthenticated functionality
4. **Extended API Client** - Added login-specific error codes (INVALID_CREDENTIALS, ACCOUNT_LOCKED, EMAIL_NOT_VERIFIED) with user-friendly messages that don't reveal sensitive info
5. **Homepage Integration** - Login button, modal state management, modal switching between login/registration, logged-in state display

**Test Results:** 146 tests passing across 8 test suites
- Login validation schema: 10 tests
- Login form component: 21 tests
- Login modal component: 15 tests
- Auth context: 12 tests
- API client: 21 tests (registration + login)
- Registration form: 18 tests
- Page tests: 6 tests
- Password strength meter + other validation: 43 tests

### File List

**New Files Created:**
- `apps/web/components/auth/login-form.tsx` - Login form with validation, error handling, password toggle
- `apps/web/components/auth/login-modal.tsx` - Modal wrapper using shadcn/ui Dialog
- `apps/web/lib/auth/auth-context.tsx` - Auth state management with in-memory token storage
- `apps/web/app/providers.tsx` - Client-side providers wrapper for AuthProvider
- `apps/web/__tests__/lib/auth/auth-context.test.tsx` - 12 tests for auth context
- `apps/web/__tests__/components/auth/login-form.test.tsx` - 21 tests for login form
- `apps/web/__tests__/components/auth/login-modal.test.tsx` - 15 tests for login modal (AC1, AC6, AC7)

**Modified Files:**
- `apps/web/lib/api/auth.ts` - Extended getErrorMessage for login error codes
- `apps/web/__tests__/lib/validations/auth.test.ts` - Added 10 login schema tests
- `apps/web/__tests__/lib/api/auth.test.ts` - Added loginUser and error message tests
- `apps/web/components/auth/index.ts` - Added LoginModal, LoginForm exports
- `apps/web/app/layout.tsx` - Wrapped with Providers component
- `apps/web/app/page.tsx` - Added login modal, modal switching, auth state display
- `apps/web/__tests__/page.test.tsx` - Wrapped tests with AuthProvider
- `apps/web/__tests__/components/auth/registration-form.test.tsx` - Fixed TypeScript errors

---

## Change Log

| Date       | Change                                        | Author    |
| ---------- | --------------------------------------------- | --------- |
| 2025-12-05 | Story created with comprehensive context      | SM Agent  |
| 2025-12-05 | All 7 tasks implemented, 131 tests passing    | Dev Agent |
| 2025-12-05 | Code review: Added login-modal.test.tsx (15 tests), fixed act() warnings, 146 tests | SM Agent |

---

_Story implementation complete. Code review passed._
