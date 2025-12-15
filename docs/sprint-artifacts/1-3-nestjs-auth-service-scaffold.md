# Story 1.3: NestJS Auth Service Scaffold

**Status:** Done
**Story Points:** 5
**Priority:** P0 (Critical Foundation)
**Epic:** 1 - Foundation & Project Setup

---

## Story

As a **developer**,
I want **the Auth Service scaffolded with proper configuration**,
So that **I can implement authentication features**.

---

## Acceptance Criteria

### AC1: NestJS Service with TypeScript

**Given** the monorepo structure exists
**When** I scaffold the Auth Service
**Then** the following is configured:

- NestJS with TypeScript strict mode
- Package name `@repo/auth-service`
- Integration with Turborepo pipeline
- Scripts: dev, build, lint, typecheck, test, start:prod

### AC2: Module Structure

**Given** the Auth Service is scaffolded
**When** I examine the source code
**Then** the module structure matches:

```
apps/services/auth/
├── src/
│   ├── auth/           # Auth module (login, register, refresh, logout)
│   ├── users/          # Users module (profile, CRUD)
│   ├── common/         # Shared decorators, guards, filters
│   └── main.ts         # Application bootstrap
├── test/
└── Dockerfile
```

### AC3: Passport.js Integration Ready

**Given** the Auth Service is scaffolded
**When** I check authentication setup
**Then** the following is configured:

- Passport.js installed and configured
- JWT strategy configured (placeholder secret)
- Local strategy for email/password auth
- Auth guards ready for use

### AC4: JWT Module Configuration

**Given** the Auth Service needs JWT support
**When** I check the JWT configuration
**Then** the following is set up:

- @nestjs/jwt module installed
- JWT options configurable via environment
- Access token lifetime: 15 minutes (configurable)
- RS256 signing algorithm support ready (can start with HS256)

### AC5: Health Check Endpoint

**Given** the Auth Service is running
**When** I call GET `/health`
**Then** a 200 response with health status is returned:

```json
{
  "status": "ok",
  "service": "auth-service",
  "timestamp": "2025-12-04T00:00:00Z"
}
```

### AC6: OpenAPI/Swagger Documentation

**Given** the Auth Service is running
**When** I navigate to `/api/docs`
**Then** Swagger UI displays with:

- Service description
- All endpoint documentation
- Request/response schemas
- Authentication requirements

### AC7: Class-validator DTO Validation

**Given** the Auth Service receives requests
**When** validation is applied
**Then**:

- class-validator decorators are used
- class-transformer for DTO transformation
- Global validation pipe configured
- Proper error response format

### AC8: CORS Configuration

**Given** the Auth Service is scaffolded
**When** frontend makes requests
**Then** CORS is configured for:

- Development: localhost:3000
- Configurable origins via environment variable

---

## Tasks / Subtasks

- [x] **Task 1: Initialize NestJS Application** (AC: 1)
  - [x] 1.1: Create directory `apps/services/auth`
  - [x] 1.2: Initialize package.json with `@repo/auth-service` name
  - [x] 1.3: Install NestJS core dependencies (@nestjs/core, @nestjs/common, @nestjs/platform-express)
  - [x] 1.4: Configure TypeScript (tsconfig.json) with strict mode
  - [x] 1.5: Create nest-cli.json configuration
  - [x] 1.6: Add scripts (dev, build, lint, typecheck, test, start:prod)

- [x] **Task 2: Create Module Structure** (AC: 2)
  - [x] 2.1: Create `src/main.ts` with bootstrap function
  - [x] 2.2: Create `src/app.module.ts` as root module
  - [x] 2.3: Create `src/auth/` module with controller, service, module files
  - [x] 2.4: Create `src/users/` module with controller, service, module files
  - [x] 2.5: Create `src/common/` directory with decorators/, guards/, filters/, dto/

- [x] **Task 3: Configure Passport.js and JWT** (AC: 3, 4)
  - [x] 3.1: Install passport dependencies (@nestjs/passport, passport, passport-jwt, passport-local)
  - [x] 3.2: Install JWT dependencies (@nestjs/jwt, jsonwebtoken)
  - [x] 3.3: Create `src/auth/strategies/jwt.strategy.ts`
  - [x] 3.4: Create `src/auth/strategies/local.strategy.ts`
  - [x] 3.5: Create `src/common/guards/jwt-auth.guard.ts`
  - [x] 3.6: Configure JwtModule in auth.module.ts with environment variables

- [x] **Task 4: Add Health Check Endpoint** (AC: 5)
  - [x] 4.1: Install @nestjs/terminus
  - [x] 4.2: Create `src/health/health.module.ts`
  - [x] 4.3: Create `src/health/health.controller.ts` with GET /health
  - [x] 4.4: Register HealthModule in AppModule

- [x] **Task 5: Configure Swagger/OpenAPI** (AC: 6)
  - [x] 5.1: Install @nestjs/swagger and swagger-ui-express
  - [x] 5.2: Configure SwaggerModule in main.ts
  - [x] 5.3: Add API decorators to controllers
  - [x] 5.4: Configure document metadata (title, description, version)

- [x] **Task 6: Set Up Validation** (AC: 7)
  - [x] 6.1: Install class-validator and class-transformer
  - [x] 6.2: Configure global ValidationPipe in main.ts
  - [x] 6.3: Create example DTOs in auth module (LoginDto, RegisterDto)
  - [x] 6.4: Configure exception filter for validation errors

- [x] **Task 7: Configure CORS and Environment** (AC: 8)
  - [x] 7.1: Install @nestjs/config
  - [x] 7.2: Create .env.example with all required variables
  - [x] 7.3: Create `src/config/configuration.ts` for config validation
  - [x] 7.4: Configure CORS in main.ts with configurable origins

- [x] **Task 8: Create Dockerfile** (AC: 1)
  - [x] 8.1: Create multi-stage Dockerfile for production
  - [x] 8.2: Configure for node:20-alpine base
  - [x] 8.3: Set up proper .dockerignore

- [x] **Task 9: Validate Setup** (AC: 1-8)
  - [x] 9.1: Run `pnpm build` from root and verify service builds
  - [x] 9.2: Run `pnpm lint` and verify no errors
  - [x] 9.3: Run `pnpm typecheck` and verify no type errors
  - [x] 9.4: Start dev server and verify health endpoint responds
  - [x] 9.5: Verify Swagger UI loads at /api/docs

---

## Dev Notes

### Architecture Context

From Architecture Document (Section 4 - Service Architecture):

**Auth Service Purpose:** Authentication and authorization

**Endpoints (to scaffold stubs for):**

```
POST   /auth/register
POST   /auth/login
POST   /auth/refresh
POST   /auth/logout
GET    /auth/me
POST   /auth/forgot-password
POST   /auth/reset-password
POST   /auth/verify-email
```

**Technology Stack:**

- Passport.js for strategy management
- JWT with RS256 signing (start with HS256 for scaffold)
- Redis for refresh token storage (future integration)
- Argon2 for password hashing (future implementation)

**Events to Publish (stub for future):**

- `auth.user.registered`
- `auth.user.logged-in`
- `auth.password.reset`

**Port Assignment:** 3001 (Architecture Section 6)

### Technical Specifications

**NestJS Version:** ^10.0.0
**Node Version:** 20.x (matching monorepo)
**TypeScript:** ^5.6.0 (matching monorepo)

**Key Dependencies:**

```json
{
  "@nestjs/common": "^10.4.0",
  "@nestjs/core": "^10.4.0",
  "@nestjs/platform-express": "^10.4.0",
  "@nestjs/config": "^3.2.0",
  "@nestjs/passport": "^10.0.0",
  "@nestjs/jwt": "^10.2.0",
  "@nestjs/swagger": "^7.4.0",
  "@nestjs/terminus": "^10.2.0",
  "passport": "^0.7.0",
  "passport-jwt": "^4.0.1",
  "passport-local": "^1.0.0",
  "class-validator": "^0.14.0",
  "class-transformer": "^0.5.0"
}
```

**DevDependencies:**

```json
{
  "@nestjs/cli": "^10.4.0",
  "@nestjs/testing": "^10.4.0",
  "@types/passport-jwt": "^4.0.0",
  "@types/passport-local": "^1.0.0",
  "jest": "^29.7.0",
  "@types/jest": "^29.5.0",
  "ts-jest": "^29.2.0",
  "typescript": "^5.6.0"
}
```

### Project Structure Notes

**Alignment with Monorepo:**

- Package name: `@repo/auth-service`
- Location: `apps/services/auth/`
- Turborepo integration: Add to turbo.json pipeline
- TypeScript: Reference base config where possible

**NestJS Module Pattern:**

```
src/
├── main.ts                     # Bootstrap
├── app.module.ts               # Root module
├── auth/
│   ├── auth.module.ts
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── dto/
│   │   ├── login.dto.ts
│   │   └── register.dto.ts
│   └── strategies/
│       ├── jwt.strategy.ts
│       └── local.strategy.ts
├── users/
│   ├── users.module.ts
│   ├── users.controller.ts
│   └── users.service.ts
├── common/
│   ├── decorators/
│   │   └── current-user.decorator.ts
│   ├── guards/
│   │   └── jwt-auth.guard.ts
│   ├── filters/
│   │   └── http-exception.filter.ts
│   └── dto/
│       └── api-response.dto.ts
├── health/
│   ├── health.module.ts
│   └── health.controller.ts
└── config/
    └── configuration.ts
```

### Previous Story Learnings (from Story 1.2)

1. **Manual creation preferred**: CLI tools with interactive prompts can cause issues; manual file creation is more reliable
2. **ESLint import order**: Be mindful of import ordering to avoid lint errors
3. **Test scripts**: Always include test scripts even if placeholder
4. **Strict TypeScript**: Include all strict options directly if extends doesn't work

### References

- [Source: docs/architecture.md#Auth Service]
- [Source: docs/architecture.md#ADR-001 (TypeScript/NestJS)]
- [Source: docs/epics.md#Story 1.3]
- [Source: docs/sprint-artifacts/1-2-nextjs-frontend-scaffold.md#Code Review Record]

---

## Dev Agent Record

### Context Reference

Story file generated by create-story workflow from:

- docs/epics.md (Epic 1, Story 1.3)
- docs/architecture.md (Auth Service, ADR-001)
- docs/sprint-artifacts/1-2-nextjs-frontend-scaffold.md (Learnings)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- TypeScript TS2564 errors for DTO properties without initializers - Fixed with definite assignment assertion (`!`)
- TypeScript TS6133 errors for unused variables - Fixed by removing or prefixing with `_`
- ESLint/Prettier formatting errors (16 issues) - Fixed with `eslint --fix`
- Jest module resolution for tslib in pnpm hoisted node_modules - Fixed by adding tslib to root package.json

### Completion Notes

**Implementation completed successfully on 2025-12-04**

All 9 tasks completed with all acceptance criteria met:

- AC1: NestJS service with TypeScript strict mode, package name `@repo/auth-service`, Turborepo integration
- AC2: Module structure created (auth, users, common, health, config)
- AC3: Passport.js with JWT and Local strategies configured
- AC4: JWT module with 15-minute access token, 7-day refresh token
- AC5: Health check endpoint returns proper JSON at GET `/health`
- AC6: Swagger UI available at `/api/docs` with full documentation
- AC7: class-validator DTOs with global ValidationPipe configured
- AC8: CORS configured with environment variable support

**Validation Results:**

- `pnpm build` - PASS
- `pnpm typecheck` - PASS
- `pnpm lint` - PASS
- `pnpm test` - PASS (6 tests)
- Health endpoint - PASS (returns `{"status":"ok","service":"auth-service",...}`)
- Swagger UI - PASS (loads at /api/docs)

### File List

**Created Files (31 files):**

```
apps/services/auth/
├── package.json
├── tsconfig.json
├── nest-cli.json
├── jest.config.js
├── .eslintrc.js
├── .env.example
├── Dockerfile
├── .dockerignore
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── auth/
│   │   ├── auth.module.ts
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── auth.service.spec.ts
│   │   ├── dto/
│   │   │   ├── login.dto.ts
│   │   │   └── register.dto.ts
│   │   └── strategies/
│   │       ├── jwt.strategy.ts
│   │       └── local.strategy.ts
│   ├── users/
│   │   ├── users.module.ts
│   │   ├── users.controller.ts
│   │   └── users.service.ts
│   ├── common/
│   │   ├── decorators/
│   │   │   └── current-user.decorator.ts
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts
│   │   │   └── local-auth.guard.ts
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts
│   │   └── dto/
│   │       └── api-response.dto.ts
│   ├── health/
│   │   ├── health.module.ts
│   │   └── health.controller.ts
│   └── config/
│       └── configuration.ts
└── test/
    ├── jest-e2e.json
    └── app.e2e-spec.ts
```

**Modified Files:**

- `package.json` (root) - Added tslib dependency for Jest compatibility
- `pnpm-workspace.yaml` - Already included apps/services/\*

**Code Review Files Added:**

- `src/auth/dto/forgot-password.dto.ts` - ForgotPassword validation DTO
- `src/auth/dto/refresh-token.dto.ts` - RefreshToken validation DTO
- `src/auth/dto/reset-password.dto.ts` - ResetPassword validation DTO
- `src/auth/dto/verify-email.dto.ts` - VerifyEmail validation DTO
- `src/users/dto/index.ts` - Users DTO barrel export
- `src/users/dto/update-preferences.dto.ts` - UpdatePreferences validation DTO
- `src/users/dto/update-profile.dto.ts` - UpdateProfile validation DTO

---

## Code Review Record

**Review Date:** 2025-12-04
**Reviewer:** BMAD Code Review Agent

### Issues Found: 2 High, 5 Medium, 1 Low

### Fixes Applied:

| #   | Severity | Issue                                        | Fix                                            |
| --- | -------- | -------------------------------------------- | ---------------------------------------------- |
| H1  | HIGH     | Dockerfile uses npm instead of pnpm          | Updated to use pnpm with corepack              |
| H2  | HIGH     | Missing validation DTOs for users controller | Created UpdateProfileDto, UpdatePreferencesDto |
| M1  | MEDIUM   | No DTO for refresh token endpoint            | Created RefreshTokenDto                        |
| M2  | MEDIUM   | No DTO for forgot-password endpoint          | Created ForgotPasswordDto                      |
| M3  | MEDIUM   | No DTO for reset-password endpoint           | Created ResetPasswordDto                       |
| M4  | MEDIUM   | No DTO for verify-email endpoint             | Created VerifyEmailDto                         |
| M5  | MEDIUM   | Duplicate /me endpoint                       | Removed GET /users/me, kept GET /auth/me       |
| L1  | LOW      | Default JWT secret warning missing           | Added warning log in main.ts                   |

### Additional Fixes:

- Added @types/supertest and supertest dependencies for e2e tests
- Fixed e2e test Response type annotations

### Post-Fix Validation:

- `pnpm typecheck` - PASS
- `pnpm lint` - PASS
- `pnpm test` - PASS (6 tests)

---

## Change Log

| Date       | Change                                                                                  | Author                 |
| ---------- | --------------------------------------------------------------------------------------- | ---------------------- |
| 2025-12-04 | Story created with comprehensive context from architecture and previous story learnings | BMAD SM Agent          |
| 2025-12-04 | Implementation completed - all 9 tasks done, all ACs met, validation passed             | BMAD Dev Agent         |
| 2025-12-04 | Code review completed - 8 issues fixed (2 HIGH, 5 MEDIUM, 1 LOW)                        | BMAD Code Review Agent |

---

_Story complete. All code review issues resolved._
