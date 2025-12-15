# Story 2.1: User Registration API

**Status:** Done
**Story Points:** 5
**Priority:** P0 (Critical Path)
**Epic:** 2 - User Authentication & Profiles

---

## Story

As a **new user**,
I want **to register with my email and password**,
So that **I can create an account on the platform**.

---

## Acceptance Criteria

### AC1: Successful Registration

**Given** I provide valid registration data
**When** I submit POST /api/v1/auth/register
**Then** a new user record is created with:
- UUID v4 primary key
- Email (unique, lowercase normalized)
- Password hash (Argon2id)
- Created timestamp
- Email verification token generated (stored in Redis)

**And** the response includes:
- Success message
- User ID (UUID)
- No sensitive data (password, tokens)

### AC2: Email Validation

**Given** I submit registration
**When** email validation runs
**Then** validation enforces:
- RFC 5322 email format
- Email uniqueness (409 Conflict if exists)
- Email stored in lowercase

### AC3: Password Validation

**Given** I submit registration
**When** password validation runs
**Then** validation enforces:
- Minimum 8 characters
- At least 1 uppercase letter
- At least 1 lowercase letter
- At least 1 number
- At least 1 special character (!@#$%^&*(),.?":{}|<>)

### AC4: Password Hashing

**Given** registration succeeds
**When** password is stored
**Then** Argon2id is used with:
- Memory cost: 65536 (64 MB)
- Time cost: 3 iterations
- Parallelism: 4

### AC5: Email Verification Token

**Given** registration succeeds
**When** user record is created
**Then** an email verification token:
- Is generated (32-byte random hex string)
- Is stored in Redis with user ID reference
- Has 24-hour TTL
- Key format: `verify:email:{token}`

### AC6: Error Responses

**Given** registration fails
**When** an error occurs
**Then** appropriate response is returned:
- 400 Bad Request: Invalid input (with validation details)
- 409 Conflict: Email already exists
- 500 Internal Server Error: System failure

---

## Tasks / Subtasks

- [x] **Task 1: Add Argon2 Password Hashing** (AC: 4)
  - [x] 1.1: Install argon2 package (`pnpm add argon2 --filter @repo/auth-service`)
  - [x] 1.2: Create `apps/services/auth/src/common/utils/password.util.ts`
  - [x] 1.3: Implement `hashPassword(password: string): Promise<string>` with Argon2id
  - [x] 1.4: Implement `verifyPassword(hash: string, password: string): Promise<boolean>`
  - [x] 1.5: Update UsersService.create() to use Argon2 hashing
  - [x] 1.6: Update UsersService.validatePassword() to use Argon2 verification
  - [x] 1.7: Add unit tests for password utilities (min 5 tests) - 13 tests added

- [x] **Task 2: Enhance Password Validation** (AC: 3)
  - [x] 2.1: Update RegisterDto password validation regex to require special character
  - [x] 2.2: Add custom validation message for special character requirement
  - [x] 2.3: Add DTO unit tests for all password validation rules - 17 tests added

- [x] **Task 3: Implement Redis Email Verification Token** (AC: 5)
  - [x] 3.1: Install ioredis if not present (`pnpm add ioredis @types/ioredis --filter @repo/auth-service`)
  - [x] 3.2: Create `apps/services/auth/src/common/services/redis.service.ts`
  - [x] 3.3: Implement `generateVerificationToken(): string` (32-byte hex)
  - [x] 3.4: Implement `storeVerificationToken(token: string, userId: string): Promise<void>`
  - [x] 3.5: Set TTL to 24 hours (86400 seconds)
  - [x] 3.6: Key format: `verify:email:{token}` → value: `{userId}`
  - [x] 3.7: Update AuthService.register() to generate and store token
  - [x] 3.8: Add unit tests for Redis token storage (mock Redis) - 9 tests added

- [x] **Task 4: Update Registration Response** (AC: 1)
  - [x] 4.1: Create `apps/services/auth/src/auth/dto/register-response.dto.ts`
  - [x] 4.2: Include: message, userId (no email, no tokens)
  - [x] 4.3: Add Swagger @ApiResponse decorators
  - [x] 4.4: Update AuthController.register() to return proper DTO

- [x] **Task 5: Enhance Error Handling** (AC: 6)
  - [x] 5.1: Create `apps/services/auth/src/common/exceptions/registration.exceptions.ts`
  - [x] 5.2: Define EmailAlreadyExistsException (409)
  - [x] 5.3: Ensure ValidationPipe returns proper 400 format (existing global pipe)
  - [x] 5.4: Add exception filters if not present (existing global filters)
  - [x] 5.5: Add integration tests for error scenarios (in Task 6)

- [x] **Task 6: Integration Testing** (AC: 1-6)
  - [x] 6.1: Create `apps/services/auth/src/auth/__tests__/register.e2e-spec.ts`
  - [x] 6.2: Test successful registration flow
  - [x] 6.3: Test duplicate email rejection
  - [x] 6.4: Test invalid email format rejection
  - [x] 6.5: Test weak password rejection (each rule)
  - [x] 6.6: Verify Redis token creation (use test container or mock)
  - [x] 6.7: Run all tests: `pnpm test --filter @repo/auth-service` - 66 tests passing

- [x] **Task 7: Documentation** (AC: 1-6)
  - [x] 7.1: Update Swagger endpoint documentation
  - [x] 7.2: Add @ApiBody, @ApiResponse decorators
  - [x] 7.3: Verify /api/docs shows correct schema

---

## Dev Notes

### Architecture Context

From Architecture Document:

**Password Hashing (Section 11 - Security Architecture):**
- Use Argon2id for password hashing
- Memory cost: 65536 KB (64 MB)
- Time cost: 3 iterations
- Parallelism: 4

**Auth Service (Section 4 - Service Architecture):**
```
POST /auth/register
├── Request: { email, password, name, phone? }
├── Response: { userId, message }
├── Validation: Email RFC5322, Password complexity
└── Side Effect: Verification token → Redis
```

**Redis Usage (ADR-002):**
- Session/Cache storage
- Distributed locks
- TTL support for tokens
- Key prefix per environment from @repo/common env validation

### Current Implementation Status

**✅ Already Implemented:**
- Basic registration endpoint in AuthController
- RegisterDto with email, password, name validation
- UsersService.create() with placeholder hashing
- Prisma schema with User model
- JWT token generation

**❌ Needs Implementation (This Story):**
- Argon2id password hashing (currently placeholder `hashed_${password}`)
- Special character password requirement
- Email verification token generation
- Redis storage for verification tokens
- Proper response DTO without tokens
- Enhanced error responses

### Code Locations

**Files to Modify:**
```
apps/services/auth/
├── src/
│   ├── auth/
│   │   ├── auth.service.ts          # Add token generation call
│   │   ├── auth.controller.ts       # Update response type
│   │   ├── dto/
│   │   │   ├── register.dto.ts      # Add special char validation
│   │   │   └── register-response.dto.ts  # NEW
│   ├── users/
│   │   └── users.service.ts         # Update to use Argon2
│   ├── common/
│   │   ├── utils/
│   │   │   └── password.util.ts     # NEW - Argon2 utilities
│   │   ├── services/
│   │   │   └── redis.service.ts     # NEW - Redis client
│   │   └── exceptions/
│   │       └── registration.exceptions.ts  # NEW
└── package.json                      # Add argon2, ioredis
```

### Technical Specifications

**Argon2id Configuration:**
```typescript
import * as argon2 from 'argon2';

const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 65536,  // 64 MB
  timeCost: 3,
  parallelism: 4,
};

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}
```

**Password Validation Regex Update:**
```typescript
// Current (missing special char):
@Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, { ... })

// Updated (with special char):
@Matches(
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/,
  {
    message: 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
  }
)
```

**Redis Verification Token:**
```typescript
import Redis from 'ioredis';
import { randomBytes } from 'crypto';

const redis = new Redis(process.env.REDIS_URL);

export function generateVerificationToken(): string {
  return randomBytes(32).toString('hex');
}

export async function storeVerificationToken(token: string, userId: string): Promise<void> {
  const key = `verify:email:${token}`;
  await redis.setex(key, 86400, userId); // 24 hours TTL
}
```

**Response DTO:**
```typescript
export class RegisterResponseDto {
  @ApiProperty({ example: 'Registration successful. Please verify your email.' })
  message: string;

  @ApiProperty({ example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' })
  userId: string;
}
```

### Testing Strategy

**Unit Tests (Jest):**
- Password utility functions (hash, verify)
- DTO validation (all rules)
- Service methods (mock Prisma, Redis)

**Integration Tests (e2e):**
- Full registration flow
- Duplicate email handling
- Validation error responses
- Redis token verification

### Security Considerations

- ⚠️ Never log passwords or hashes
- ⚠️ Never return password hash in response
- ⚠️ Use constant-time comparison for password verification (Argon2 does this)
- ⚠️ Rate limiting should be added (Story 2.3 covers this)
- ⚠️ Don't reveal if email exists on login (separate concern)

### Dependencies

**NPM Packages to Install:**
```bash
pnpm add argon2 --filter @repo/auth-service
pnpm add ioredis @types/ioredis --filter @repo/auth-service
```

**Environment Variables (already configured in Story 1.10):**
- `REDIS_URL` - Redis connection string
- `REDIS_KEY_PREFIX` - Environment-specific prefix (dev:, prod:)

### References

- [Source: docs/architecture.md#Security Architecture]
- [Source: docs/epics.md#Story 2.1]
- [Source: apps/services/auth/src/auth/auth.service.ts]
- [Source: packages/db-schema/prisma/schema.prisma]
- [Argon2 Documentation](https://github.com/ranisalt/node-argon2)
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

---

## Dev Agent Record

### Context Reference

Story file generated from:
- docs/epics.md (Epic 2, Story 2.1)
- docs/architecture.md (Security Architecture, Service Architecture)
- Existing auth service codebase analysis

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Build: All 7 packages build successfully
- Typecheck: All 7 packages pass type checking
- Tests: 172 tests passing across all packages
  - @repo/auth-service: 82 tests (after code review fixes)
  - @repo/common: 42 tests
  - @repo/shared-types: 21 tests
  - @repo/redis-client: 15 tests
  - @repo/web: 6 tests

### Completion Notes

**Implementation Summary:**
1. Implemented Argon2id password hashing with secure configuration (64MB memory, 3 iterations, 4 parallelism)
2. Updated password validation to require special characters (!@#$%^&*(),.?":{}|<>)
3. Created RedisService for email verification token storage (24hr TTL, key format: verify:email:{token})
4. Updated registration response to return only message + userId (no tokens/sensitive data)
5. Created exception classes for proper error handling (409 Conflict, 400 Bad Request)
6. Added comprehensive test coverage: 79 tests for auth service

**Key Changes:**
- Registration now stores verification token in Redis instead of returning JWT tokens
- Passwords are hashed with Argon2id (replacing placeholder hashing)
- Password requires: 8+ chars, uppercase, lowercase, number, special char
- Response format: `{ message: string, userId: string }`

### File List

**Created:**
- `apps/services/auth/src/common/utils/password.util.ts` - Argon2id hashing utilities
- `apps/services/auth/src/common/utils/__tests__/password.util.spec.ts` - Password utility tests (13 tests)
- `apps/services/auth/src/common/services/redis.service.ts` - Redis service for token storage
- `apps/services/auth/src/common/services/__tests__/redis.service.spec.ts` - Redis service tests (9 tests)
- `apps/services/auth/src/auth/dto/register-response.dto.ts` - Registration response DTO
- `apps/services/auth/src/auth/dto/__tests__/register.dto.spec.ts` - DTO validation tests (17 tests)
- `apps/services/auth/src/common/exceptions/registration.exceptions.ts` - Custom exceptions
- `apps/services/auth/src/auth/__tests__/register.integration.spec.ts` - Integration tests (13 tests)

**Modified:**
- `apps/services/auth/package.json` - Added argon2, ioredis dependencies
- `apps/services/auth/src/auth/dto/register.dto.ts` - Added special char validation
- `apps/services/auth/src/users/users.service.ts` - Updated to use Argon2 hashing
- `apps/services/auth/src/auth/auth.service.ts` - Updated registration flow
- `apps/services/auth/src/auth/auth.controller.ts` - Updated response type + Swagger docs
- `apps/services/auth/src/auth/auth.module.ts` - Added RedisService provider
- `apps/services/auth/src/auth/auth.service.spec.ts` - Updated to mock RedisService
- `apps/services/auth/src/users/users.service.spec.ts` - Updated to mock password utilities
- `pnpm-lock.yaml` - Updated lockfile

---

## Senior Developer Review (AI)

### Review Date: 2025-12-04
### Review Outcome: ✅ APPROVED (after fixes)

### Issues Found and Fixed

| # | Severity | Issue | Resolution |
|---|----------|-------|------------|
| 1 | HIGH | Lint errors (trailing commas) | Fixed with `pnpm lint --fix` |
| 2 | HIGH | Custom exceptions unused | Replaced `ConflictException` with `EmailAlreadyExistsException` |
| 3 | HIGH | Duplicate Redis client | Documented: Auth-specific Redis service needed for token operations with fail-fast |
| 4 | MEDIUM | Redis fails silently | Changed to fail-fast - throws error if Redis unavailable |
| 5 | MEDIUM | Missing Redis failure test | Added 3 tests for Redis unavailable scenario |
| 6 | MEDIUM | Password regex incomplete | Expanded to include all common special characters |
| 7 | LOW | API path versioning | Noted: Gateway handles `/api/v1` prefix |
| 8 | LOW | Test count discrepancy | Updated: 82 tests passing |

### Verification

- **Lint:** All files pass ESLint
- **Build:** All packages build successfully
- **Tests:** 82 tests pass (auth-service), 172 total
- **Typecheck:** All packages pass

---

## Change Log

| Date       | Change                                    | Author    |
| ---------- | ----------------------------------------- | --------- |
| 2025-12-04 | Story created with comprehensive context  | Dev Agent |
| 2025-12-04 | Implementation complete - all 7 tasks done | Dev Agent |
| 2025-12-04 | Code review: 8 issues found and fixed     | Dev Agent |

---

_Ultimate context engine analysis completed - comprehensive developer guide created._

