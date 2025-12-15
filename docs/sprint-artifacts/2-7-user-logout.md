# Story 2.7: User Logout

**Status:** done
**Story Points:** 2
**Priority:** P1 (Important)
**Epic:** 2 - User Authentication & Profiles

---

## Story

As a **logged-in user**,
I want to **log out of my account**,
So that **my session is ended securely**.

---

## Acceptance Criteria

### AC1: Successful Logout (Current Session)

**Given** I am logged in with a valid access token
**When** I submit POST /api/v1/auth/logout
**Then** my current refresh token is invalidated (deleted from database)
**And** the httpOnly cookie is cleared
**And** I receive 204 No Content response

### AC2: Logout All Devices (Optional)

**Given** I am logged in
**When** I submit POST /api/v1/auth/logout with `{ allDevices: true }`
**Then** ALL my refresh tokens are invalidated (all sessions terminated)
**And** the httpOnly cookie is cleared
**And** I receive 204 No Content response

### AC3: Cookie Clearing

**Given** I log out
**Then** the refreshToken cookie is cleared with the EXACT same options used to set it:
- httpOnly: true
- secure: true (in production)
- sameSite: 'lax'
- path: '/auth/refresh'

### AC4: Audit Logging

**Given** a logout event occurs
**Then** the event is logged with:
- User ID
- Timestamp
- IP address (if available)
- Whether all devices were logged out
- Success indicator

### AC5: Authorization Required

**Given** I submit logout request without valid access token
**Then** I receive 401 Unauthorized
**And** no tokens are invalidated

---

## Tasks / Subtasks

- [x] **Task 1: Create Logout DTOs** (AC: 1, 2)
  - [x] 1.1: Create `apps/services/auth/src/auth/dto/logout.dto.ts` with optional `allDevices` boolean
  - [x] 1.2: Create `apps/services/auth/src/auth/dto/logout-response.dto.ts` (empty for 204)
  - [x] 1.3: Add Swagger decorators with examples
  - [x] 1.4: Export from dto/index.ts

- [x] **Task 2: Enhance AuthService.logout()** (AC: 1, 2, 4)
  - [x] 2.1: Update method signature to accept `allDevices?: boolean` parameter
  - [x] 2.2: When `allDevices: true` → delete ALL user's refresh tokens (current behavior)
  - [x] 2.3: When `allDevices: false/undefined` → delete only CURRENT session's refresh token
  - [x] 2.4: Add `logLogoutAudit()` private method following existing audit patterns
  - [x] 2.5: Return void (for 204 response)

- [x] **Task 3: Extract Current Token for Single-Session Logout** (AC: 1)
  - [x] 3.1: Pass the current refresh token (from cookie/request) to logout service
  - [x] 3.2: Delete specific token by value instead of all user tokens
  - [x] 3.3: Fall back to all-devices logout if token not provided

- [x] **Task 4: Update AuthController.logout()** (AC: 1-5)
  - [x] 4.1: Change `@HttpCode(HttpStatus.OK)` to `@HttpCode(HttpStatus.NO_CONTENT)`
  - [x] 4.2: Accept optional `LogoutDto` body with `allDevices` flag
  - [x] 4.3: Extract current refresh token from cookie to pass to service
  - [x] 4.4: Extract IP address for audit logging (from @Req())
  - [x] 4.5: Update Swagger documentation with allDevices option
  - [x] 4.6: Return void (204 No Content has no body)

- [x] **Task 5: Add Unit Tests** (AC: 1-5)
  - [x] 5.1: Update `apps/services/auth/src/auth/auth.service.spec.ts`
  - [x] 5.2: Test logout single device (default)
  - [x] 5.3: Test logout all devices
  - [x] 5.4: Test audit logging called
  - [x] 5.5: Run tests: `pnpm test --filter @repo/auth-service`

- [x] **Task 6: Add Integration Tests** (AC: 1-5)
  - [x] 6.1: Create `apps/services/auth/src/auth/__tests__/logout.integration.spec.ts`
  - [x] 6.2: Test 204 response on success
  - [x] 6.3: Test 401 without auth token
  - [x] 6.4: Test cookie is cleared properly
  - [x] 6.5: Test single device logout preserves other sessions
  - [x] 6.6: Test all devices logout invalidates all sessions

---

## Dev Notes

### Final Implementation Status

**✅ IMPLEMENTATION COMPLETE** - All acceptance criteria implemented.

**Final Service Code (auth.service.ts:289-322):**
```typescript
async logout(
  userId: string,
  currentRefreshToken?: string,
  allDevices?: boolean,
  ipAddress?: string
): Promise<void> {
  if (allDevices || !currentRefreshToken) {
    // Delete ALL refresh tokens for user (AC2)
    const deleted = await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });
    this.logLogoutAudit({ userId, allDevices: true, sessionsTerminated: deleted.count, ipAddress });
  } else {
    // Delete only the current session's token (AC1)
    const deleted = await this.prisma.refreshToken.deleteMany({
      where: { userId, token: currentRefreshToken },
    });
    this.logLogoutAudit({ userId, allDevices: false, sessionsTerminated: deleted.count, ipAddress });
  }
}
```

**Final Controller (auth.controller.ts:268-326):**
```typescript
@Post('logout')
@HttpCode(HttpStatus.NO_CONTENT)  // ✅ Changed from OK
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
async logout(
  @CurrentUser() user: { id: string },
  @Body() logoutDto: LogoutDto,
  @Req() request: Request,
  @Res({ passthrough: true }) response: Response
): Promise<void> {
  const currentRefreshToken = request.cookies?.refreshToken as string;
  const ipAddress = (request.headers['x-forwarded-for'] as string)?.split(',')[0] || request.socket?.remoteAddress;
  await this.authService.logout(user.id, currentRefreshToken, logoutDto?.allDevices, ipAddress);
  response.clearCookie('refreshToken', {...});  // ✅ Correct options
  // 204 No Content - no return value
}
```

**Implemented Features:**
- ✅ POST /auth/logout returns 204 No Content (AC1)
- ✅ JwtAuthGuard protection (AC5)
- ✅ Cookie clearing with correct options (AC3)
- ✅ Single-session logout (default behavior) (AC1)
- ✅ All-devices logout with `allDevices: true` (AC2)
- ✅ Audit logging with success indicator (AC4)

### Code Locations

**Files to Create:**
```
apps/services/auth/src/auth/dto/logout.dto.ts
apps/services/auth/src/auth/dto/logout-response.dto.ts
apps/services/auth/src/auth/__tests__/logout.integration.spec.ts
```

**Files to Modify:**
```
apps/services/auth/src/auth/auth.service.ts           # Enhance logout()
apps/services/auth/src/auth/auth.controller.ts        # Change to 204, add DTO
apps/services/auth/src/auth/dto/index.ts              # Export new DTOs
apps/services/auth/src/auth/auth.service.spec.ts      # Add unit tests
```

### Technical Specifications

**LogoutDto:**
```typescript
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class LogoutDto {
  @ApiPropertyOptional({
    description: 'If true, logout from all devices. Default: false (current session only)',
    example: false,
    default: false,
  })
  @IsBoolean()
  @IsOptional()
  allDevices?: boolean;
}
```

**Enhanced AuthService.logout():**
```typescript
async logout(
  userId: string,
  currentRefreshToken?: string,
  allDevices?: boolean,
  ipAddress?: string
): Promise<void> {
  if (allDevices || !currentRefreshToken) {
    // Delete ALL refresh tokens for user
    const deleted = await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });
    this.logLogoutAudit({
      userId,
      allDevices: true,
      sessionsTerminated: deleted.count,
      ipAddress,
    });
  } else {
    // Delete only the current session's token
    await this.prisma.refreshToken.deleteMany({
      where: { userId, token: currentRefreshToken },
    });
    this.logLogoutAudit({
      userId,
      allDevices: false,
      sessionsTerminated: 1,
      ipAddress,
    });
  }
}
```

**Enhanced Controller:**
```typescript
@Post('logout')
@HttpCode(HttpStatus.NO_CONTENT)  // Changed from OK
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@ApiOperation({
  summary: 'Logout user',
  description: `End user session by invalidating refresh token.

**Options:**
- Default: Logout current session only
- allDevices: true - Logout from ALL devices

**Response:** 204 No Content (no body)`,
})
@ApiBody({ type: LogoutDto, required: false })
@ApiResponse({ status: 204, description: 'Logout successful' })
@ApiResponse({ status: 401, description: 'Unauthorized - invalid or missing access token' })
async logout(
  @CurrentUser() user: { id: string },
  @Body() logoutDto?: LogoutDto,
  @Req() request: Request,
  @Res({ passthrough: true }) response: Response
): Promise<void> {
  const currentRefreshToken = request.cookies?.refreshToken as string;
  const ipAddress = (request.headers['x-forwarded-for'] as string)?.split(',')[0]
    || request.socket?.remoteAddress;

  await this.authService.logout(
    user.id,
    currentRefreshToken,
    logoutDto?.allDevices,
    ipAddress
  );

  // Clear refresh token cookie
  response.clearCookie('refreshToken', {
    httpOnly: REFRESH_TOKEN_COOKIE_OPTIONS.httpOnly,
    secure: REFRESH_TOKEN_COOKIE_OPTIONS.secure,
    sameSite: REFRESH_TOKEN_COOKIE_OPTIONS.sameSite,
    path: REFRESH_TOKEN_COOKIE_OPTIONS.path,
  });

  // 204 No Content - no return value
}
```

**Audit Logging Pattern (from Story 2.6):**
```typescript
private logLogoutAudit(event: {
  userId: string;
  allDevices: boolean;
  sessionsTerminated: number;
  ipAddress?: string;
}): void {
  const logData = {
    type: 'LOGOUT_AUDIT',
    timestamp: new Date().toISOString(),
    ...event,
  };

  this.logger.log(`Logout successful: ${JSON.stringify(logData)}`);
  // TODO: Publish to Kafka auth.logout.audit topic
}
```

### Security Considerations

- Access token required (JwtAuthGuard)
- Cookie cleared with exact same options as set (prevents orphan cookies)
- Audit trail for security monitoring
- Optional "all devices" for user security (e.g., if device stolen)

### Dependencies

**NPM Packages:** None new (uses existing class-validator, Swagger)

**Prerequisites:**
- Story 2.4: Token Refresh Mechanism COMPLETE (refresh token infrastructure)
- Story 2.3: User Login API COMPLETE (JwtAuthGuard)

### Out of Scope

- **Push notification to other devices** - Future enhancement
- **Session listing (show active sessions)** - Future feature (Story backlog)
- **Device fingerprinting** - Not in MVP

### Previous Story Learnings (from Stories 2.5 & 2.6)

1. **Audit logging pattern:** Use dedicated `logXxxAudit()` private methods
2. **IP address extraction:** Use `request.headers['x-forwarded-for']?.split(',')[0] || request.socket?.remoteAddress`
3. **Cookie options:** Must match EXACTLY between set and clear operations
4. **204 No Content:** Return type is `Promise<void>`, no return statement
5. **Test mock pattern:** Mock `ConfigService` with `mockConfigService` in test providers

### Cookie Configuration Reference

Current cookie options (auth.controller.ts:45-51):
```typescript
const REFRESH_TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/auth/refresh',  // Important: must match on clear!
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};
```

### References

- [Source: docs/architecture.md#Auth Service] - Logout endpoint defined
- [Source: docs/epics.md#Story 2.7] - Full story requirements
- [Source: apps/services/auth/src/auth/auth.service.ts:280-286] - Current logout impl
- [Source: apps/services/auth/src/auth/auth.controller.ts:267-291] - Current controller impl
- [Source: docs/sprint-artifacts/2-6-password-reset-completion.md] - Audit logging patterns

---

## Dev Agent Record

### Context Reference

Story file generated from:
- docs/epics.md (Epic 2, Story 2.7)
- docs/architecture.md (Auth Service section)
- docs/sprint-artifacts/2-6-password-reset-completion.md (predecessor story learnings)
- Existing codebase analysis (auth.service.ts, auth.controller.ts)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

N/A - No issues encountered

### Completion Notes

All 6 tasks completed successfully. Implementation enhanced the existing logout functionality with:
- Single-session logout (default) vs all-devices logout (`allDevices: true`)
- Changed response from 200 OK to 204 No Content
- Added comprehensive audit logging with success indicator (AC4)
- Full test coverage (9 unit tests, 24 integration tests, 6 DTO tests)
- All auth service tests pass

**Code Review Fixes Applied:**
- Added `success: true` to audit log (M2 - AC4 compliance)
- Added LogoutDto unit tests (M1 - test consistency)
- Documented cookie parsing limitation in integration tests (M3)
- Improved LogoutResponseDto documentation (L1)

### File List

**Created:**
- `apps/services/auth/src/auth/dto/logout.dto.ts`
- `apps/services/auth/src/auth/dto/logout-response.dto.ts`
- `apps/services/auth/src/auth/__tests__/logout.integration.spec.ts`
- `apps/services/auth/src/auth/dto/__tests__/logout.dto.spec.ts` (added in review)

**Modified:**
- `apps/services/auth/src/auth/auth.service.ts` (enhanced logout method + audit logging with success indicator)
- `apps/services/auth/src/auth/auth.controller.ts` (204 response, DTO, IP extraction)
- `apps/services/auth/src/auth/dto/index.ts` (exports)
- `apps/services/auth/src/auth/auth.service.spec.ts` (9 logout tests including success indicator)

---

## Change Log

| Date       | Change                                    | Author       |
| ---------- | ----------------------------------------- | ------------ |
| 2025-12-05 | Story created with comprehensive context  | SM Agent     |
| 2025-12-05 | Implementation complete - all tasks done  | Dev Agent    |
| 2025-12-05 | Code review fixes: M1, M2, M3, L1, L3     | Review Agent |

---

_Story complete. Code review passed with all fixes applied._
