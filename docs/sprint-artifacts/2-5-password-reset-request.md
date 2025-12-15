# Story 2.5: Password Reset Request

**Status:** Done
**Story Points:** 3
**Priority:** P1 (Important)
**Epic:** 2 - User Authentication & Profiles

---

## Story

As a **user who forgot my password**,
I want to **request a password reset**,
So that **I can regain access to my account**.

---

## Acceptance Criteria

### AC1: Successful Reset Request

**Given** I provide my registered email
**When** I submit POST /api/v1/auth/forgot-password
**Then** a reset token is generated (32-byte random hex)
**And** the token is stored in Redis with 1-hour TTL
**And** an email with reset link is queued for sending
**And** response is always 200 (regardless of email existence)

### AC2: Email Enumeration Prevention

**Given** I provide an email that doesn't exist
**When** I submit POST /api/v1/auth/forgot-password
**Then** response is still 200 OK
**And** the same message is returned as for valid emails
**And** no token is generated or stored

### AC3: Token Properties

**Given** a reset token is generated
**Then** it is:
- 32-byte random hex string (64 characters)
- Single-use (consumed on password reset)
- Expires in 1 hour (3600 seconds)
- Stored in Redis with format: `{prefix}verify:password:{token}`

### AC4: Reset Link Format

**Given** a reset email is sent
**Then** it contains a link in format:
`{FRONTEND_URL}/reset-password?token={token}`

### AC5: Audit Logging

**Given** a password reset is requested
**Then** the request is logged with:
- Email (whether exists or not)
- Timestamp
- IP address (if available)
- Success indicator (token generated or not)

---

## Tasks / Subtasks

- [x] **Task 1: Create Password Reset DTO and Response** (AC: 1, 2)
  - [x] 1.1: Create `apps/services/auth/src/auth/dto/forgot-password-response.dto.ts`
  - [x] 1.2: Ensure `ForgotPasswordDto` has proper validation
  - [x] 1.3: Add Swagger decorators with examples
  - [x] 1.4: Export from dto/index.ts

- [x] **Task 2: Enhance RedisService for Password Reset** (AC: 3)
  - [x] 2.1: Make `storePasswordResetToken()` fail-safe (throw if Redis unavailable)
  - [x] 2.2: Make `getPasswordResetToken()` fail-safe (throw if Redis unavailable)
  - [x] 2.3: Make `deletePasswordResetToken()` fail-safe (throw if Redis unavailable)
  - [x] 2.4: Verify token TTL is 1 hour (3600 seconds)
  - [x] 2.5: Add unit tests for password reset token methods (6 tests)

- [x] **Task 3: Implement forgotPassword in AuthService** (AC: 1-5)
  - [x] 3.1: Update `forgotPassword()` to generate token when user exists
  - [x] 3.2: Store token in Redis using RedisService
  - [x] 3.3: Add `logPasswordResetAudit()` method
  - [x] 3.4: Always return success message (no enumeration)
  - [x] 3.5: Add TODO for email sending (not in scope)

- [x] **Task 4: Update AuthController** (AC: 1-5)
  - [x] 4.1: Update `/auth/forgot-password` endpoint
  - [x] 4.2: Enhance Swagger documentation
  - [x] 4.3: Add proper response typing with `ForgotPasswordResponseDto`
  - [x] 4.4: Extract IP address for audit logging

- [x] **Task 5: Add Integration Tests** (AC: 1-5)
  - [x] 5.1: Create `apps/services/auth/src/auth/__tests__/forgot-password.integration.spec.ts`
  - [x] 5.2: Test successful reset request (user exists)
  - [x] 5.3: Test non-existent email (same response)
  - [x] 5.4: Test invalid email format
  - [x] 5.5: Test Redis failure graceful handling
  - [x] 5.6: Run all tests: `pnpm test --filter @repo/auth-service` - **174 tests passing**

---

## Dev Notes

### Architecture Context

**Current Implementation Status:**

The password reset flow is **partially scaffolded** with stub methods:

```typescript
// AuthService.forgotPassword() - EXISTING (auth.service.ts:291-298)
async forgotPassword(email: string) {
  const user = await this.usersService.findByEmail(email);
  if (user) {
    // TODO: Generate reset token and send email
    // TODO: Publish auth.password.reset event to Kafka
  }
  // Always return success to prevent email enumeration
  return { message: 'If the email exists, a reset link has been sent' };
}
```

```typescript
// RedisService - EXISTING password reset methods (redis.service.ts:134-164)
async storePasswordResetToken(token: string, userId: string): Promise<void>
async getPasswordResetToken(token: string): Promise<string | null>
async deletePasswordResetToken(token: string): Promise<void>
```

**What's Already Implemented:**
- ✅ `ForgotPasswordDto` with email validation
- ✅ Basic endpoint at `/auth/forgot-password`
- ✅ RedisService password reset token methods
- ✅ Token TTL constant (1 hour)

**What Needs Implementation (This Story):**
- ❌ Token generation in `forgotPassword()`
- ❌ Audit logging for reset requests
- ❌ Integration tests
- ❌ Make RedisService fail-safe for password reset
- ❌ Response DTO

### Code Locations

**Files to Create:**
```
apps/services/auth/src/auth/dto/forgot-password-response.dto.ts
apps/services/auth/src/auth/__tests__/forgot-password.integration.spec.ts
```

**Files to Modify:**
```
apps/services/auth/src/auth/auth.service.ts           # Implement token generation
apps/services/auth/src/auth/auth.controller.ts        # Enhance Swagger docs
apps/services/auth/src/auth/dto/index.ts              # Export new DTO
apps/services/auth/src/common/services/redis.service.ts  # Make fail-safe
```

### Technical Specifications

**Token Generation:**
```typescript
// Use existing RedisService.generateVerificationToken()
const resetToken = this.redisService.generateVerificationToken(); // 32-byte hex
```

**Enhanced forgotPassword():**
```typescript
async forgotPassword(email: string, ipAddress?: string): Promise<ForgotPasswordResponseDto> {
  const user = await this.usersService.findByEmail(email);
  
  if (user) {
    // Generate and store token
    const resetToken = this.redisService.generateVerificationToken();
    await this.redisService.storePasswordResetToken(resetToken, user.id);
    
    // TODO: Queue email with reset link
    // const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    
    this.logPasswordResetAudit({
      email,
      userId: user.id,
      tokenGenerated: true,
      ipAddress,
    });
  } else {
    this.logPasswordResetAudit({
      email,
      tokenGenerated: false,
      ipAddress,
    });
  }
  
  // Always return same response (no email enumeration)
  return {
    message: 'If the email exists, a reset link has been sent',
  };
}
```

**ForgotPasswordResponseDto:**
```typescript
export class ForgotPasswordResponseDto {
  @ApiProperty({
    description: 'Success message (always returned regardless of email existence)',
    example: 'If the email exists, a reset link has been sent',
  })
  message!: string;
}
```

### Testing Strategy

**Unit Tests:**
- `AuthService.forgotPassword()` with existing email
- `AuthService.forgotPassword()` with non-existing email
- Verify token storage in Redis mock

**Integration Tests:**
- Full request flow with valid email format
- Response structure validation
- Same response for existing and non-existing emails

### Security Considerations

- ⚠️ Never reveal if email exists (AC2)
- ⚠️ Token expires in 1 hour (short window)
- ⚠️ Single-use token (Story 2.6 will consume it)
- ⚠️ Log all reset requests for security monitoring
- ⚠️ Consider rate limiting (future enhancement)

### Dependencies

**NPM Packages:** None new

**Prerequisites:**
- Story 2.1: User Registration API ✅ COMPLETE
- RedisService available ✅

### Out of Scope

- **Email sending** - Notification Service (Epic 5) will handle actual email delivery
- **Rate limiting** - Can be added as enhancement
- **Password reset completion** - That's Story 2.6

### References

- [Source: docs/architecture.md#Auth Service]
- [Source: docs/epics.md#Story 2.5]
- [Source: apps/services/auth/src/auth/auth.service.ts:291-298]
- [Source: apps/services/auth/src/common/services/redis.service.ts:134-164]

---

## Dev Agent Record

### Context Reference

Story file generated from:
- docs/epics.md (Epic 2, Story 2.5)
- Existing codebase analysis
- Story 2.1-2.4 implementation patterns

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Linting: `pnpm lint --filter @repo/auth-service -- --fix` - PASSED
- Tests: `pnpm test --filter @repo/auth-service` - 174 tests passing

### Completion Notes

**Implementation Summary:**
- Created `ForgotPasswordResponseDto` for consistent API response structure
- Made all password reset Redis methods fail-safe (throw on unavailability)
- Implemented token generation using existing `generateVerificationToken()`
- Added comprehensive audit logging with `logPasswordResetAudit()` method
- Enhanced Swagger documentation with security features and examples
- Added IP address extraction for audit logging

**Security Features Implemented:**
- Email enumeration prevention (always returns same response)
- 1-hour token expiry (existing TTL)
- Audit logging of all reset requests
- Redis fail-safe behavior (throws instead of silent failure)

**Out of Scope (as planned):**
- Email sending (Epic 5 - Notification Service)
- Rate limiting (future enhancement)
- Password reset completion (Story 2.6)

### File List

**Created:**
- `apps/services/auth/src/auth/dto/forgot-password-response.dto.ts`
- `apps/services/auth/src/auth/__tests__/forgot-password.integration.spec.ts`

**Modified:**
- `apps/services/auth/src/auth/auth.service.ts` (forgotPassword implementation, ConfigService injection)
- `apps/services/auth/src/auth/auth.service.spec.ts` (added ConfigService mock)
- `apps/services/auth/src/auth/auth.controller.ts` (enhanced Swagger docs)
- `apps/services/auth/src/auth/auth.module.ts` (module imports)
- `apps/services/auth/src/auth/dto/index.ts` (export new DTO)
- `apps/services/auth/src/auth/strategies/local.strategy.ts` (strategy updates)
- `apps/services/auth/src/config/configuration.ts` (added FRONTEND_URL validation)
- `apps/services/auth/src/common/services/redis.service.ts` (fail-safe methods)
- `apps/services/auth/src/common/services/__tests__/redis.service.spec.ts` (new tests)
- `apps/services/auth/.env.example` (added FRONTEND_URL)
- `apps/services/auth/package.json` (added zod dependency)

---

## Change Log

| Date       | Change                                    | Author    |
| ---------- | ----------------------------------------- | --------- |
| 2025-12-05 | Story created with comprehensive context  | Dev Agent |
| 2025-12-05 | Implementation complete, 174 tests passing | Dev Agent |
| 2025-12-05 | Code review: Fixed 1 HIGH, 3 MEDIUM, 2 LOW issues | Code Review |

---

## Code Review Record

**Review Date:** 2025-12-05
**Reviewer:** Claude Opus 4.5 (Adversarial Code Review)

### Issues Found and Fixed

| Severity | Issue | Resolution |
|----------|-------|------------|
| HIGH | FRONTEND_URL not in env validation - link could be undefined | Added to configuration.ts Zod schema with URL validation and default |
| MEDIUM | Missing files from story File List | Updated File List with all modified files |
| MEDIUM | Mock token in test was not 64 chars (AC3 compliance) | Fixed to use proper 64-char hex string constant |
| MEDIUM | AuthService used process.env directly | Updated to use ConfigService.get('frontendUrl') |
| LOW | Test config missing frontendUrl | Added frontendUrl to ConfigModule.forRoot() |
| LOW | auth.service.spec.ts missing ConfigService mock | Added mockConfigService to test providers |

### Verification

- Build: All packages build successfully
- Tests: 174 tests pass
- Typecheck: All packages pass

---

_Story implementation complete and verified by code review._

