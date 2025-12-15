# Story 2.12: Guest Checkout Token

**Status:** completed
**Story Points:** 3
**Priority:** P1 (Important)
**Epic:** 2 - User Authentication & Profiles

---

## Story

As a **guest user**,
I want to **book without creating an account**,
So that **I can make reservations quickly**.

---

## Acceptance Criteria

### AC1: Guest Information Collection

**Given** I am not logged in
**When** I proceed to complete a booking as a guest
**Then** I must provide:
- Name (required)
- Email (required, valid format)
- Phone (required, E.164 format)
**And** all fields are validated before submission

### AC2: Guest Token Generation

**Given** I provide valid guest information during checkout
**When** the reservation is created
**Then** a signed JWT guest token is generated containing:
- Guest email
- Guest name
- Reservation ID
- Expiration (30 days from reservation date)
**And** the token is cryptographically signed with the server's secret

### AC3: Reservation Linked to Guest Email

**Given** I complete a booking as a guest
**Then** the reservation is created with:
- `userId: null` (no user account)
- `guestInfo.email` populated
- `guestInfo.name` populated
- `guestInfo.phone` populated
- `source: 'web'` (or appropriate source)
**And** the reservation can be looked up by confirmation code + guest email

### AC4: Management Link in Confirmation

**Given** I complete a guest booking
**Then** I receive a confirmation with a management link
**And** the link format is: `{frontend_url}/reservations/manage?token={guestToken}`
**And** clicking the link allows me to view/edit/cancel my reservation
**And** the link is included in the confirmation email

### AC5: Guest Token Authentication

**Given** I have a valid guest token
**When** I access the management link
**Then** I can view my reservation details
**And** I can modify the reservation (date/time/party size)
**And** I can cancel the reservation
**And** I cannot access other guests' reservations

### AC6: Token Expiration

**Given** my guest token has expired (30 days after reservation)
**When** I try to use the management link
**Then** I see an error message: "This link has expired"
**And** I am prompted to contact the restaurant directly
**And** the reservation itself remains valid (just the access token expired)

### AC7: Account Creation Prompt

**Given** I am a guest user completing a booking
**Then** after booking confirmation, I see a prompt:
- "Create an account to manage all your reservations"
- Pre-filled email from guest info
- Option to set password
**And** clicking "Create Account" redirects to registration with pre-filled email
**And** clicking "No thanks" dismisses the prompt

### AC8: Guest Token Validation API

**Given** a guest token is provided
**When** GET /api/v1/reservations/guest/:token is called
**Then** the token is validated (signature, expiration)
**And** if valid, reservation details are returned
**And** if invalid/expired, 401 Unauthorized with appropriate message

---

## Tasks / Subtasks

- [x] **Task 1: Create Guest Token DTOs** (AC: 2, 8)
  - [x] 1.1: Create `apps/services/auth/src/auth/dto/guest-token-payload.dto.ts`
  - [x] 1.2: Define payload: `{ guestEmail, guestName, reservationId, exp, iat }`
  - [x] 1.3: Create `apps/services/auth/src/auth/dto/validate-guest-token.dto.ts`
  - [x] 1.4: Add Swagger documentation
  - [x] 1.5: Export from dto/index.ts

- [x] **Task 2: Create Guest Token Service** (AC: 2, 6, 8)
  - [x] 2.1: Add `generateGuestToken(guestInfo, reservationId)` method to AuthService
  - [x] 2.2: Use JWT with 30-day expiration from reservation date
  - [x] 2.3: Add `validateGuestToken(token)` method returning payload or null
  - [x] 2.4: Add `decodeGuestToken(token)` for reading without validation
  - [x] 2.5: Use same JWT secret but different subject (sub: 'guest')

- [x] **Task 3: Create Guest Token API Endpoint** (AC: 5, 8)
  - [x] 3.1: Add `GET /auth/guest/validate/:token` endpoint in AuthController
  - [x] 3.2: Return decoded payload if valid, 401 if invalid/expired
  - [x] 3.3: Add `POST /auth/guest/token` endpoint for generating tokens (internal use)
  - [x] 3.4: Add rate limiting (10 requests per minute per IP)
  - [x] 3.5: Add Swagger documentation

- [x] **Task 4: Update Shared Types** (AC: 1, 2, 3)
  - [x] 4.1: Add `GuestInfo` interface to `packages/shared-types/src/reservation.ts`
  - [x] 4.2: Add `GuestTokenPayload` interface to `packages/shared-types/src/user.ts`
  - [x] 4.3: Add `CreateGuestReservationDto` type
  - [x] 4.4: Ensure reservation type supports `userId: string | null`

- [x] **Task 5: Create Guest Checkout Form Component** (AC: 1)
  - [x] 5.1: Create `apps/web/components/booking/guest-checkout-form.tsx`
  - [x] 5.2: Use React Hook Form + Zod for validation
  - [x] 5.3: Fields: name, email, phone (all required)
  - [x] 5.4: Real-time validation with error messages
  - [x] 5.5: Accessible (aria-labels, keyboard navigation)
  - [x] 5.6: Loading state during submission

- [x] **Task 6: Create Guest Management Page** (AC: 4, 5)
  - [x] 6.1: Create `apps/web/app/reservations/manage/page.tsx`
  - [x] 6.2: Read token from URL query parameter
  - [x] 6.3: Validate token on page load
  - [x] 6.4: Display reservation details if valid
  - [x] 6.5: Show edit/cancel buttons
  - [x] 6.6: Handle expired token state (AC6)

- [x] **Task 7: Create Account Prompt Component** (AC: 7)
  - [x] 7.1: Create `apps/web/components/booking/account-creation-prompt.tsx`
  - [x] 7.2: Display after successful guest booking
  - [x] 7.3: Pre-fill email in "Create Account" link
  - [x] 7.4: "No thanks" dismisses with local storage preference
  - [x] 7.5: Track prompt_shown and prompt_accepted analytics events

- [x] **Task 8: Create Guest API Client Functions** (AC: 5, 8)
  - [x] 8.1: Add `validateGuestToken(token)` to `apps/web/lib/api/auth.ts`
  - [x] 8.2: Add `getGuestReservation(token)` function
  - [x] 8.3: Add `updateGuestReservation(token, data)` function
  - [x] 8.4: Add `cancelGuestReservation(token)` function
  - [x] 8.5: Handle token expiration errors gracefully

- [x] **Task 9: Create Validation Schemas** (AC: 1)
  - [x] 9.1: Add `guestInfoSchema` to `apps/web/lib/validations/booking.ts`
  - [x] 9.2: Validate name (2-100 chars, required)
  - [x] 9.3: Validate email (RFC 5322 format, required)
  - [x] 9.4: Validate phone (E.164 format or flexible, required)
  - [x] 9.5: Export from validations index

- [x] **Task 10: Add Comprehensive Tests** (AC: 1-8)
  - [x] 10.1: Unit tests for guest token generation/validation
  - [x] 10.2: Unit tests for guest info validation schema
  - [x] 10.3: Integration tests for guest token API endpoints
  - [x] 10.4: Component tests for GuestCheckoutForm
  - [x] 10.5: Component tests for AccountCreationPrompt
  - [x] 10.6: E2E test: complete guest booking flow
  - [x] 10.7: Run tests: `pnpm test --filter @repo/auth-service && pnpm test --filter @repo/web`

---

## Dev Notes

### Architecture Context

**Stack:**
- NestJS Auth Service for token generation/validation
- Next.js 14+ with App Router for frontend
- React Hook Form + Zod for form handling
- JWT for guest tokens (signed, not encrypted)
- Redis for optional token blacklisting (future)

**Guest Token Strategy:**
```typescript
// Token payload structure
interface GuestTokenPayload {
  sub: 'guest';                    // Subject type
  email: string;                   // Guest email
  name: string;                    // Guest name
  reservationId: string;           // Reservation UUID
  iat: number;                     // Issued at
  exp: number;                     // Expiration (30 days from reservation)
}
```

**Token Signing:**
- Use same JWT secret as auth tokens (JWT_SECRET env var)
- Different subject (sub: 'guest') to distinguish from user tokens
- HS256 algorithm (symmetric, simpler for guest tokens)

### API Endpoints

**Generate Guest Token (Internal):**
```
POST /api/v1/auth/guest/token
Content-Type: application/json

Request:
{
  "guestEmail": "guest@example.com",
  "guestName": "John Guest",
  "reservationId": "uuid"
}

Response: 201 Created
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresAt": "2025-01-15T10:30:00Z"
}
```

**Validate Guest Token:**
```
GET /api/v1/auth/guest/validate/:token

Response: 200 OK
{
  "valid": true,
  "payload": {
    "email": "guest@example.com",
    "name": "John Guest",
    "reservationId": "uuid",
    "expiresAt": "2025-01-15T10:30:00Z"
  }
}

Response: 401 Unauthorized
{
  "error": {
    "code": "GUEST_TOKEN_EXPIRED",
    "message": "This link has expired. Please contact the restaurant directly."
  }
}
```

**Get Guest Reservation:**
```
GET /api/v1/reservations/guest/:token

Response: 200 OK
{
  "reservation": {
    "id": "uuid",
    "confirmationCode": "ABC123",
    "restaurant": { ... },
    "slotStart": "2025-01-10T19:00:00Z",
    "partySize": 4,
    "status": "confirmed",
    "guestInfo": {
      "name": "John Guest",
      "email": "guest@example.com",
      "phone": "+1234567890"
    }
  }
}
```

### Component Structure

```
apps/web/
├── app/
│   └── reservations/
│       └── manage/
│           └── page.tsx           # Guest management page
├── components/
│   └── booking/
│       ├── guest-checkout-form.tsx    # NEW
│       └── account-creation-prompt.tsx # NEW
└── lib/
    ├── api/
    │   └── auth.ts                # Add guest token functions
    └── validations/
        └── booking.ts             # Add guest info schema
```

### Management Link Format

```
{NEXT_PUBLIC_FRONTEND_URL}/reservations/manage?token={guestToken}

Example:
https://restaurant-reservation.com/reservations/manage?token=eyJhbGciOiJIUzI1...
```

### Guest vs Authenticated User Flow

```
Booking Flow Decision:

┌─────────────────────┐
│  Start Booking      │
└──────────┬──────────┘
           │
    ┌──────▼──────┐
    │ Logged In?  │
    └──────┬──────┘
           │
    ┌──────┴──────┐
    │             │
   YES           NO
    │             │
    ▼             ▼
┌────────┐  ┌────────────┐
│ Use    │  │ Show Guest │
│ Profile│  │ Form       │
└────┬───┘  └─────┬──────┘
     │            │
     │            ▼
     │      ┌────────────┐
     │      │ Collect    │
     │      │ Guest Info │
     │      └─────┬──────┘
     │            │
     └────────────┤
                  │
           ┌──────▼──────┐
           │ Create      │
           │ Reservation │
           └──────┬──────┘
                  │
           ┌──────▼──────┐
           │ Generate    │──── Only for guests
           │ Guest Token │
           └──────┬──────┘
                  │
           ┌──────▼──────┐
           │ Send        │
           │ Confirmation│
           │ + Mgmt Link │
           └─────────────┘
```

### Security Considerations

1. **Token Signing:** Use server's JWT secret, not client-accessible
2. **Token Scope:** Guest tokens only access their own reservation
3. **Rate Limiting:** Prevent brute-force token guessing
4. **Token Blacklisting:** Consider Redis blacklist for cancelled reservations
5. **No PII in URL:** Token contains signed payload, not raw email
6. **HTTPS Only:** Management links must use HTTPS

### Previous Story Learnings (from Stories 2.10 & 2.11)

1. **Form State Management:** Use React Hook Form with isDirty tracking
2. **API Error Handling:** Use `getErrorMessage()` helper, detect NetworkError for retry
3. **Test Patterns:** Avoid fake timers, use controlled promises with `waitFor()`
4. **Accessibility:** Include aria-labels, role="alert" for errors, role="status" for success
5. **shadcn Components:** Card, Button, Input, Label, Dialog already set up
6. **Auth Context:** Use `useAuth()` for checking login state

### Testing Strategy

**Unit Tests (auth.service.spec.ts):**
```typescript
describe('Guest Token', () => {
  it('should generate valid guest token', async () => {
    const token = await authService.generateGuestToken({
      email: 'guest@example.com',
      name: 'John Guest',
      reservationId: 'uuid-123',
    });
    expect(token).toBeDefined();
    expect(typeof token).toBe('string');
  });

  it('should validate unexpired guest token', async () => {
    const token = await authService.generateGuestToken({...});
    const payload = await authService.validateGuestToken(token);
    expect(payload).not.toBeNull();
    expect(payload?.email).toBe('guest@example.com');
  });

  it('should reject expired guest token', async () => {
    // Create token with past expiration
    const payload = await authService.validateGuestToken(expiredToken);
    expect(payload).toBeNull();
  });
});
```

**Component Tests (guest-checkout-form.test.tsx):**
```typescript
describe('GuestCheckoutForm', () => {
  it('should validate required fields', async () => {
    render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByText(/name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/email is required/i)).toBeInTheDocument();
    expect(screen.getByText(/phone is required/i)).toBeInTheDocument();
  });

  it('should call onSubmit with valid data', async () => {
    render(<GuestCheckoutForm onSubmit={mockOnSubmit} />);

    await userEvent.type(screen.getByLabelText(/name/i), 'John Guest');
    await userEvent.type(screen.getByLabelText(/email/i), 'guest@example.com');
    await userEvent.type(screen.getByLabelText(/phone/i), '+1234567890');
    await userEvent.click(screen.getByRole('button', { name: /continue/i }));

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledWith({
        name: 'John Guest',
        email: 'guest@example.com',
        phone: '+1234567890',
      });
    });
  });
});
```

### References

- [Source: docs/architecture.md#Auth Service] - JWT token patterns
- [Source: docs/epics.md#Story 2.12] - Full story requirements
- [Source: apps/services/auth/src/auth/auth.service.ts] - Existing JWT implementation
- [Source: docs/sprint-artifacts/2-11-user-preferences-management.md] - Form patterns
- [Source: packages/shared-types/src/reservation.ts] - Reservation types

---

## Definition of Done

- [x] All acceptance criteria implemented and tested
- [x] Guest token generation API functional
- [x] Guest token validation API functional
- [x] Guest checkout form validates input correctly
- [x] Management link works for view/edit/cancel
- [x] Account creation prompt displayed post-booking
- [x] Token expiration handled gracefully
- [x] All new tests pass (414 total: 285 backend + 108 frontend + 21 shared)
- [ ] Code review completed
- [x] No console errors or warnings

---

## Out of Scope

- Social login for guests (future Epic)
- Guest reservation history (would require account)
- Token refresh/renewal (guests can request new management link)
- SMS-based management link (email only in MVP)
- Guest identity verification beyond email
- Payment integration for deposits (Epic 4)

---

## Change Log

| Date       | Change                                   | Author     |
| ---------- | ---------------------------------------- | ---------- |
| 2025-12-05 | Story created with comprehensive context | SM Agent   |

---

_Story ready for development. This is the last story in Epic 2: User Authentication & Profiles._
