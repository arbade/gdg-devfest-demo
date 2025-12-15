import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient } from '@prisma/client';
import { createHash, randomBytes, createHmac } from 'crypto';

import { UsersService } from '../users/users.service';
import { RedisService } from '../common/services/redis.service';
import { StaffAuthService } from '../common/services/staff-auth.service';
import { RegisterDto } from './dto/register.dto';
import { VerifyEmailResponseDto } from './dto/verify-email-response.dto';
import { ResendVerificationResponseDto } from './dto/resend-verification-response.dto';
import { ForgotPasswordResponseDto } from './dto/forgot-password-response.dto';
import { ResetPasswordResponseDto } from './dto/reset-password-response.dto';
import {
  GenerateGuestTokenDto,
  GenerateGuestTokenResponseDto,
  GuestTokenPayload,
} from './dto/guest-token-payload.dto';
import {
  ValidateGuestTokenResponseDto,
  GuestTokenErrorCode,
  GuestTokenErrorMessages,
} from './dto/validate-guest-token.dto';
import {
  InvalidVerificationTokenException,
  EmailAlreadyVerifiedException,
} from '../common/exceptions/verification.exceptions';
import { InvalidPasswordResetTokenException } from '../common/exceptions/password-reset.exceptions';

export interface JwtPayload {
  sub: string;
  email: string;
  jti?: string; // JWT ID for refresh token tracking
}

@Injectable()
export class AuthService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AuthService.name);
  private prisma: PrismaClient;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
    private readonly staffAuthService: StaffAuthService
  ) {
    this.prisma = new PrismaClient();
  }

  async onModuleInit() {
    await this.prisma.$connect();
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }

  async validateUser(
    email: string,
    password: string
  ): Promise<{ id: string; email: string } | null> {
    const user = await this.usersService.findByEmail(email);
    if (user && (await this.usersService.validatePassword(user.id, password))) {
      return { id: user.id, email: user.email };
    }
    return null;
  }

  async register(registerDto: RegisterDto) {
    const user = await this.usersService.create(registerDto);

    // Generate and store email verification token (AC5)
    const verificationToken = this.redisService.generateVerificationToken();
    await this.redisService.storeEmailVerificationToken(verificationToken, user.id);

    // TODO: Publish auth.user.registered event to Kafka
    // TODO: Send verification email with token

    // Return only userId and message - no sensitive data (AC1)
    return {
      message: 'Registration successful. Please verify your email.',
      userId: user.id,
    };
  }

  /**
   * Login user and generate tokens (AC1, AC5)
   * @param user - Basic user info from authentication
   * @param requestContext - Request context for audit logging
   * @returns Full user details, access token, and refresh token
   */
  async login(
    user: { id: string; email: string },
    requestContext?: { ipAddress?: string; userAgent?: string }
  ) {
    // Get full user details for response
    const fullUser = await this.usersService.findById(user.id);

    if (!fullUser) {
      throw new UnauthorizedException('User not found');
    }

    const tokens = await this.generateTokens(user.id, user.email);

    // Audit log: successful login (AC5)
    await this.logAuthAudit({
      userId: user.id,
      email: user.email,
      eventType: 'LOGIN_SUCCESS',
      success: true,
      ipAddress: requestContext?.ipAddress,
      userAgent: requestContext?.userAgent,
    });

    // TODO: Publish auth.user.logged-in event to Kafka

    return {
      user: {
        id: fullUser.id,
        email: fullUser.email,
        name: fullUser.name,
        emailVerified: fullUser.emailVerified,
      },
      ...tokens,
    };
  }

  async staffLogin(user: { id: string; email: string }) {
    // Use StaffAuthService for authentication
    const staffUser = await this.staffAuthService.authenticateStaff(user.id);
    const tokens = await this.staffAuthService.generateStaffTokens(staffUser);

    // Audit log: staff login successful
    await this.logAuthAudit({
      userId: user.id,
      email: user.email,
      eventType: 'LOGIN_SUCCESS',
      success: true,
      metadata: { loginType: 'staff' },
    });

    return {
      user: staffUser,
      ...tokens,
    };
  }

  /**
   * Generate a TOTP secret for 2FA setup (AC4)
   * Creates a base32-encoded secret for authenticator apps
   */
  generateTOTPSecret(): string {
    return randomBytes(32).toString('base64').replace(/[+/=]/g, '').substring(0, 32);
  }

  /**
   * Generate TOTP code from secret (for testing)
   */
  private generateTOTP(secret: string, timeCounter?: number): string {
    const counter = timeCounter ?? Math.floor(Date.now() / 1000 / 30);
    const timeHex = counter.toString(16).padStart(16, '0');
    const secretBuffer = Buffer.from(secret, 'base64');

    const hmac = createHmac('sha1', secretBuffer);
    hmac.update(Buffer.from(timeHex, 'hex'));
    const hmacResult = hmac.digest();

    const offset = hmacResult[hmacResult.length - 1] & 0xf;
    const code =
      ((hmacResult[offset] & 0x7f) << 24) |
      ((hmacResult[offset + 1] & 0xff) << 16) |
      ((hmacResult[offset + 2] & 0xff) << 8) |
      (hmacResult[offset + 3] & 0xff);

    return (code % 1000000).toString().padStart(6, '0');
  }

  /**
   * Verify TOTP code against secret (AC4)
   */
  verifyTOTP(secret: string, code: string): boolean {
    // Check current time window and adjacent windows for clock drift
    for (let i = -1; i <= 1; i++) {
      const timeCounter = Math.floor((Date.now() / 1000 + i * 30) / 30);
      const expectedCode = this.generateTOTP(secret, timeCounter);
      if (expectedCode === code) {
        return true;
      }
    }
    return false;
  }

  /**
   * Enable 2FA for user (AC4)
   */
  async enable2FA(userId: string, secret: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        twoFactorSecret: secret,
        twoFactorEnabled: true,
      },
    });

    // Audit log: 2FA enabled
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    await this.logAuthAudit({
      userId,
      email: user?.email || '',
      eventType: 'LOGIN_SUCCESS',
      success: true,
      metadata: { action: '2fa_enabled' },
    });
  }

  /**
   * Disable 2FA for user
   */
  async disable2FA(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        twoFactorSecret: null,
        twoFactorEnabled: false,
      },
    });

    // Audit log: 2FA disabled
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    await this.logAuthAudit({
      userId,
      email: user?.email || '',
      eventType: 'LOGIN_SUCCESS',
      success: true,
      metadata: { action: '2fa_disabled' },
    });
  }

  /**
   * Check if user has 2FA enabled
   */
  async has2FAEnabled(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { twoFactorEnabled: true },
    });
    return user?.twoFactorEnabled ?? false;
  }

  /**
   * Log authentication audit event to database (AC5)
   * Stores comprehensive audit trail for security monitoring
   */
  public async logAuthAudit(event: {
    userId?: string;
    email: string;
    eventType:
      | 'LOGIN_SUCCESS'
      | 'LOGIN_FAILED'
      | 'LOGOUT'
      | 'TOKEN_REFRESH'
      | 'ADMIN_ACCESS_ATTEMPT';
    success: boolean;
    reason?: string | null;
    ipAddress?: string;
    userAgent?: string;
    metadata?: Record<string, any>;
  }): Promise<void> {
    try {
      // Try to log to database if Prisma is available and connected
      if (this.prisma && typeof this.prisma.authAuditLog?.create === 'function') {
        await this.prisma.authAuditLog.create({
          data: {
            userId: event.userId,
            email: event.email,
            eventType: event.eventType,
            success: event.success,
            reason: event.reason,
            ipAddress: event.ipAddress,
            userAgent: event.userAgent,
            metadata: event.metadata || {},
          },
        });
      }

      // Always log to application logs for immediate visibility
      const logLevel = event.success ? 'log' : 'warn';
      const logMessage = `${event.eventType}: ${event.email}${event.userId ? ` (ID: ${event.userId})` : ''} - ${event.success ? 'SUCCESS' : `FAILED${event.reason ? `: ${event.reason}` : ''}`}`;

      this.logger[logLevel](logMessage);

      // TODO: Publish to Kafka auth.audit topic when event streaming is fully implemented
    } catch (error) {
      // Log audit failures but don't fail the operation
      this.logger.error(`Failed to log auth audit event: ${error}`);
    }
  }

  /**
   * Refresh access token using refresh token (AC1-AC5)
   * Implements token rotation and atomic reuse detection
   * @param refreshToken - The refresh token from cookie or body
   * @returns New access token and refresh token
   */
  async refreshToken(refreshToken: string) {
    // Hash the token for Redis tracking (don't store full token)
    const tokenHash = this.hashToken(refreshToken);

    try {
      const payload = this.jwtService.verify<JwtPayload>(refreshToken);

      // AC4 + AC5: Atomically consume token (prevents race conditions)
      // Uses SETNX: first request wins, others get false
      const consumed = await this.redisService.consumeTokenIfNotConsumed(tokenHash);

      if (!consumed) {
        // Token was already consumed - this is a reuse attempt!
        this.logRefreshAudit({
          userId: payload.sub,
          success: false,
          reason: 'TOKEN_REUSE_DETECTED',
        });

        // Security: Invalidate all user tokens on potential theft
        await this.invalidateAllUserTokens(payload.sub);

        throw new UnauthorizedException(
          'Token reuse detected. All sessions invalidated. Please re-login.'
        );
      }

      // Verify token exists in database and is not expired
      const storedToken = await this.prisma.refreshToken.findUnique({
        where: { token: refreshToken },
        include: { user: true },
      });

      if (!storedToken) {
        this.logRefreshAudit({
          userId: payload.sub,
          success: false,
          reason: 'TOKEN_NOT_FOUND',
        });
        throw new UnauthorizedException('Invalid refresh token');
      }

      if (storedToken.expiresAt < new Date()) {
        // Clean up expired token
        await this.prisma.refreshToken.delete({ where: { id: storedToken.id } });
        this.logRefreshAudit({
          userId: payload.sub,
          success: false,
          reason: 'TOKEN_EXPIRED',
        });
        throw new UnauthorizedException('Refresh token expired');
      }

      // Delete old token (rotation)
      await this.prisma.refreshToken.delete({ where: { id: storedToken.id } });

      // Generate new tokens
      const tokens = await this.generateTokens(payload.sub, payload.email);

      // Audit log: successful refresh
      this.logRefreshAudit({
        userId: payload.sub,
        success: true,
        reason: null,
      });

      return tokens;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      // Check if it's a Redis unavailability error
      if (error instanceof Error && error.message.includes('unavailable')) {
        throw new UnauthorizedException('Service temporarily unavailable. Please try again.');
      }
      // Log failed attempt (invalid JWT signature, etc.)
      this.logRefreshAudit({
        userId: undefined,
        success: false,
        reason: 'INVALID_TOKEN_SIGNATURE',
      });
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  /**
   * Hash a token for safe Redis storage
   * @param token - The token to hash
   * @returns SHA256 hash of the token
   */
  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /**
   * Invalidate all refresh tokens for a user (security measure)
   * Called when token reuse is detected (potential theft)
   * @param userId - The user whose tokens should be invalidated
   */
  private async invalidateAllUserTokens(userId: string): Promise<void> {
    await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });
    this.logger.warn(`Invalidated all tokens for user ${userId} due to potential token theft`);
  }

  /**
   * Log refresh token audit event
   * Currently logs to application logs; will be extended to Kafka events
   */
  private logRefreshAudit(event: {
    userId?: string;
    success: boolean;
    reason: string | null;
  }): void {
    const logData = {
      type: 'REFRESH_AUDIT',
      timestamp: new Date().toISOString(),
      ...event,
    };

    if (event.success) {
      this.logger.log(`Token refresh successful: ${JSON.stringify(logData)}`);
    } else {
      this.logger.warn(`Token refresh failed: ${JSON.stringify(logData)}`);
    }
    // TODO: Publish to Kafka auth.refresh.audit topic
  }

  /**
   * Logout user by invalidating refresh tokens (AC1, AC2, AC4)
   * Supports single-session logout (default) or all-devices logout
   *
   * @param userId - The user's ID
   * @param currentRefreshToken - The current refresh token (for single-session logout)
   * @param allDevices - If true, invalidate ALL refresh tokens; otherwise only current session
   * @param ipAddress - Optional IP address for audit logging
   */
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

      this.logLogoutAudit({
        userId,
        allDevices: true,
        sessionsTerminated: deleted.count,
        ipAddress,
      });
    } else {
      // Delete only the current session's token (AC1)
      const deleted = await this.prisma.refreshToken.deleteMany({
        where: { userId, token: currentRefreshToken },
      });

      this.logLogoutAudit({
        userId,
        allDevices: false,
        sessionsTerminated: deleted.count,
        ipAddress,
      });
    }

    // TODO: Publish auth.user.logged-out event to Kafka
  }

  /**
   * Log logout audit event (AC4)
   * Records all logout events for security monitoring
   *
   * @param event - Audit event details
   * @param event.userId - User ID
   * @param event.allDevices - Whether all devices were logged out
   * @param event.sessionsTerminated - Number of sessions terminated
   * @param event.ipAddress - Client IP address if available
   */
  private logLogoutAudit(event: {
    userId: string;
    allDevices: boolean;
    sessionsTerminated: number;
    ipAddress?: string;
  }): void {
    const logData = {
      type: 'LOGOUT_AUDIT',
      timestamp: new Date().toISOString(),
      success: true, // AC4: Success indicator
      ...event,
    };

    this.logger.log(`Logout successful: ${JSON.stringify(logData)}`);
    // TODO: Store in database audit table when implemented
    // TODO: Publish to Kafka auth.logout.audit topic
  }

  async getProfile(userId: string) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return user;
  }

  /**
   * Request password reset (AC1-AC5)
   * Generates a reset token and stores it in Redis
   * Always returns same response to prevent email enumeration
   *
   * @param email - The user's email address
   * @param ipAddress - Optional IP address for audit logging
   * @returns Success message (always, regardless of email existence)
   */
  async forgotPassword(email: string, ipAddress?: string): Promise<ForgotPasswordResponseDto> {
    const user = await this.usersService.findByEmail(email);

    if (user) {
      try {
        // Generate 32-byte reset token (AC3)
        const resetToken = this.redisService.generateVerificationToken();

        // Store token in Redis with 1-hour TTL (AC3)
        await this.redisService.storePasswordResetToken(resetToken, user.id);

        // Build reset link for email (AC4)
        const frontendUrl = this.configService.get<string>('frontendUrl');
        const resetLink = `${frontendUrl}/reset-password?token=${resetToken}`;

        // Log for debugging (will be replaced with email queue)
        this.logger.debug(`Password reset link generated for ${email}: ${resetLink}`);

        // Audit log: successful token generation (AC5)
        this.logPasswordResetAudit({
          email,
          userId: user.id,
          tokenGenerated: true,
          ipAddress,
        });

        // TODO: Queue email with reset link (Epic 5 - Notification Service)
        // TODO: Publish auth.password.reset event to Kafka
      } catch (error) {
        // Log error but still return success (no enumeration)
        this.logger.error(`Failed to generate password reset token for ${email}: ${error}`);
        this.logPasswordResetAudit({
          email,
          userId: user.id,
          tokenGenerated: false,
          ipAddress,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    } else {
      // User doesn't exist - still log for security monitoring (AC5)
      this.logPasswordResetAudit({
        email,
        tokenGenerated: false,
        ipAddress,
      });
    }

    // Always return same response (AC2 - no email enumeration)
    return {
      message: 'If the email exists, a reset link has been sent',
    };
  }

  /**
   * Log password reset audit event (AC5)
   * Records all password reset requests for security monitoring
   */
  private logPasswordResetAudit(event: {
    email: string;
    userId?: string;
    tokenGenerated: boolean;
    ipAddress?: string;
    error?: string;
  }): void {
    const logData = {
      type: 'PASSWORD_RESET_AUDIT',
      timestamp: new Date().toISOString(),
      ...event,
    };

    if (event.tokenGenerated) {
      this.logger.log(`Password reset requested: ${JSON.stringify(logData)}`);
    } else if (event.error) {
      this.logger.error(`Password reset failed: ${JSON.stringify(logData)}`);
    } else {
      // Non-existent email - log as info (not warning) to avoid log noise
      this.logger.log(`Password reset requested for unknown email: ${JSON.stringify(logData)}`);
    }
    // TODO: Store in database audit table when implemented
    // TODO: Publish to Kafka auth.password.reset.audit topic
  }

  /**
   * Complete password reset using token (AC1-AC6)
   * Validates token, updates password, invalidates sessions, and logs audit
   *
   * @param token - The reset token from email link
   * @param newPassword - The new password (validated by DTO)
   * @param ipAddress - Optional IP address for audit logging
   * @returns Success response
   * @throws InvalidPasswordResetTokenException if token is invalid or expired
   */
  async resetPassword(
    token: string,
    newPassword: string,
    ipAddress?: string
  ): Promise<ResetPasswordResponseDto> {
    // 1. Validate token exists in Redis (AC3, AC4)
    const userId = await this.redisService.getPasswordResetToken(token);

    if (!userId) {
      this.logPasswordResetCompleteAudit({
        userId: undefined,
        success: false,
        reason: 'INVALID_OR_EXPIRED_TOKEN',
        ipAddress,
      });
      throw new InvalidPasswordResetTokenException();
    }

    // 2. Verify user exists (AC3)
    const user = await this.usersService.findById(userId);

    if (!user) {
      // Clean up orphaned token
      await this.redisService.deletePasswordResetToken(token);
      this.logPasswordResetCompleteAudit({
        userId,
        success: false,
        reason: 'USER_NOT_FOUND',
        ipAddress,
      });
      throw new InvalidPasswordResetTokenException();
    }

    // 3. Update password (hash with Argon2id) (AC1, AC2)
    await this.usersService.updatePassword(userId, newPassword);

    // 4. Consume token (single-use) (AC4)
    await this.redisService.deletePasswordResetToken(token);

    // 5. Invalidate all sessions (AC5)
    await this.invalidateAllUserTokens(userId);

    // 6. Audit log (AC6)
    this.logPasswordResetCompleteAudit({
      userId,
      email: user.email,
      success: true,
      tokenConsumed: true,
      ipAddress,
    });

    // TODO: Queue confirmation email (Epic 5 - Notification Service)
    // TODO: Publish auth.password.changed event to Kafka

    return {
      message: 'Password reset successful. Please log in with your new password.',
    };
  }

  /**
   * Log password reset completion audit event (AC6)
   * Records all password reset completions for security monitoring
   *
   * @param event - Audit event details
   * @param event.userId - User ID if known
   * @param event.email - User email if available
   * @param event.success - Whether the reset was successful
   * @param event.reason - Failure reason if unsuccessful
   * @param event.tokenConsumed - Whether the token was consumed
   * @param event.ipAddress - Client IP address if available
   */
  private logPasswordResetCompleteAudit(event: {
    userId?: string;
    email?: string;
    success: boolean;
    reason?: string;
    tokenConsumed?: boolean;
    ipAddress?: string;
  }): void {
    const logData = {
      type: 'PASSWORD_RESET_COMPLETE_AUDIT',
      timestamp: new Date().toISOString(),
      ...event,
    };

    if (event.success) {
      this.logger.log(`Password reset completed: ${JSON.stringify(logData)}`);
    } else {
      this.logger.warn(`Password reset failed: ${JSON.stringify(logData)}`);
    }
    // TODO: Store in database audit table when implemented
    // TODO: Publish to Kafka auth.password.reset.complete.audit topic
  }

  /**
   * Verify user's email using the verification token
   * @param token - The verification token from email
   * @returns Verification status response
   * @throws InvalidVerificationTokenException if token is invalid/expired
   * @throws EmailAlreadyVerifiedException if email is already verified
   */
  async verifyEmail(token: string): Promise<VerifyEmailResponseDto> {
    // 1. Get userId from Redis using token
    const userId = await this.redisService.getEmailVerificationToken(token);

    if (!userId) {
      throw new InvalidVerificationTokenException();
    }

    // 2. Get user and check if already verified
    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new InvalidVerificationTokenException();
    }

    if (user.emailVerified) {
      // Token exists but user already verified - clean up and reject
      await this.redisService.deleteEmailVerificationToken(token);
      throw new EmailAlreadyVerifiedException();
    }

    // 3. Mark email as verified
    await this.usersService.markEmailVerified(userId);

    // 4. Delete token (single-use)
    await this.redisService.deleteEmailVerificationToken(token);

    // TODO: Publish auth.email.verified event to Kafka

    return {
      message: 'Email verified successfully',
      verified: true,
      userId,
    };
  }

  /**
   * Resend verification email to user
   * Always returns success to prevent email enumeration (AC4)
   * @param email - The user's email address
   * @returns Success message (always)
   */
  async resendVerificationEmail(email: string): Promise<ResendVerificationResponseDto> {
    const user = await this.usersService.findByEmail(email);

    if (user && !user.emailVerified) {
      // Generate new token
      const token = this.redisService.generateVerificationToken();

      // Store new token (old token will expire naturally via TTL)
      await this.redisService.storeEmailVerificationToken(token, user.id);

      // TODO: Send verification email with token
    }

    // Always return success (no email enumeration)
    return {
      message: 'If the email exists and is not verified, a new verification email has been sent',
    };
  }

  private async generateTokens(userId: string, email: string) {
    const payload: JwtPayload = { sub: userId, email };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

    // Store refresh token in database
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days from now

    await this.prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  // ============================================================================
  // Guest Token Methods (Story 2.12)
  // ============================================================================

  /**
   * Generate a guest token for reservation management (AC2)
   * Token expires 30 days from reservation date
   *
   * @param dto - Guest token generation data
   * @returns Generated token and expiration date
   */
  generateGuestToken(dto: GenerateGuestTokenDto): GenerateGuestTokenResponseDto {
    const { guestEmail, guestName, reservationId } = dto;

    // Calculate expiration: 30 days from now
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const payload: Omit<GuestTokenPayload, 'iat' | 'exp'> = {
      sub: 'guest',
      email: guestEmail,
      name: guestName,
      reservationId,
    };

    // Sign token with 30-day expiration
    const token = this.jwtService.sign(payload, { expiresIn: '30d' });

    this.logger.log(
      `Guest token generated for reservation ${reservationId} (email: ${guestEmail})`
    );

    return {
      token,
      expiresAt: expiresAt.toISOString(),
    };
  }

  /**
   * Validate a guest token and return payload if valid (AC8)
   *
   * @param token - The guest token to validate
   * @returns Validation result with payload if valid
   */
  validateGuestToken(token: string): ValidateGuestTokenResponseDto {
    try {
      const payload = this.jwtService.verify<GuestTokenPayload>(token);

      // Verify this is actually a guest token
      if (payload.sub !== 'guest') {
        this.logger.warn('Token validation failed: not a guest token');
        return { valid: false };
      }

      // Token is valid
      const expiresAt = new Date(payload.exp * 1000).toISOString();

      return {
        valid: true,
        payload: {
          email: payload.email,
          name: payload.name,
          reservationId: payload.reservationId,
          expiresAt,
        },
      };
    } catch (error) {
      // Token is invalid or expired
      this.logger.warn(`Guest token validation failed: ${error}`);
      return { valid: false };
    }
  }

  /**
   * Decode a guest token without validation (for reading payload)
   * Use this when you need to read the payload but don't need to verify signature
   *
   * @param token - The guest token to decode
   * @returns Decoded payload or null if malformed
   */
  decodeGuestToken(token: string): GuestTokenPayload | null {
    try {
      const decoded = this.jwtService.decode(token) as GuestTokenPayload;

      if (!decoded || decoded.sub !== 'guest') {
        return null;
      }

      return decoded;
    } catch {
      return null;
    }
  }

  /**
   * Get guest token error code based on validation result
   *
   * @param token - The guest token to check
   * @returns Error code and message, or null if valid
   */
  getGuestTokenError(token: string): { code: GuestTokenErrorCode; message: string } | null {
    try {
      // First try to decode without verification
      const decoded = this.jwtService.decode(token) as GuestTokenPayload;

      if (!decoded) {
        return {
          code: GuestTokenErrorCode.MALFORMED,
          message: GuestTokenErrorMessages[GuestTokenErrorCode.MALFORMED],
        };
      }

      if (decoded.sub !== 'guest') {
        return {
          code: GuestTokenErrorCode.INVALID,
          message: GuestTokenErrorMessages[GuestTokenErrorCode.INVALID],
        };
      }

      // Try to verify - this will throw if expired or invalid signature
      this.jwtService.verify(token);

      // Token is valid
      return null;
    } catch (error) {
      // Check if it's an expiration error
      if (error instanceof Error && error.name === 'TokenExpiredError') {
        return {
          code: GuestTokenErrorCode.EXPIRED,
          message: GuestTokenErrorMessages[GuestTokenErrorCode.EXPIRED],
        };
      }

      // Invalid signature or other error
      return {
        code: GuestTokenErrorCode.INVALID,
        message: GuestTokenErrorMessages[GuestTokenErrorCode.INVALID],
      };
    }
  }

  /**
   * Admin login - authenticate platform admin and return tokens (AC1, AC5)
   * @param user - Basic user info from authentication
   * @param requestContext - Request context for audit logging
   * @returns Full user details, access token, and refresh token
   */
  async adminLogin(
    user: { id: string; email: string },
    requestContext?: { ipAddress?: string; userAgent?: string; twoFactorCode?: string }
  ) {
    // Get full user details for response
    const fullUser = await this.usersService.findById(user.id);

    if (!fullUser) {
      throw new UnauthorizedException('User not found');
    }

    // Check if user account is active (not soft deleted)
    if (fullUser.deletedAt) {
      throw new UnauthorizedException('Account deactivated');
    }

    // Check if user has admin role
    if (fullUser.role !== 'admin' && fullUser.role !== 'super_admin') {
      // Audit log: admin access attempt denied (AC5)
      await this.logAuthAudit({
        userId: fullUser.id,
        email: fullUser.email,
        eventType: 'ADMIN_ACCESS_ATTEMPT',
        success: false,
        reason: 'Insufficient privileges: admin role required',
        ipAddress: requestContext?.ipAddress,
        userAgent: requestContext?.userAgent,
        metadata: { attemptedRole: fullUser.role, requiredRole: 'admin' },
      });

      throw new UnauthorizedException('Access denied: admin role required');
    }

    // Check if 2FA is required and enabled (AC4)
    const has2FA = fullUser.twoFactorEnabled && fullUser.twoFactorSecret;
    if (has2FA && !requestContext?.twoFactorCode) {
      // Return intermediate response indicating 2FA is required
      return {
        requires2FA: true,
        user: {
          id: fullUser.id,
          email: fullUser.email,
          name: fullUser.name,
          emailVerified: !!fullUser.emailVerifiedAt,
          role: fullUser.role,
        },
      };
    }

    // Verify 2FA code if provided
    if (has2FA && requestContext?.twoFactorCode && fullUser.twoFactorSecret) {
      const isValid2FA = this.verifyTOTP(fullUser.twoFactorSecret, requestContext.twoFactorCode);
      if (!isValid2FA) {
        // Audit log: 2FA verification failed
        await this.logAuthAudit({
          userId: fullUser.id,
          email: fullUser.email,
          eventType: 'ADMIN_ACCESS_ATTEMPT',
          success: false,
          reason: 'Invalid 2FA code',
          ipAddress: requestContext?.ipAddress,
          userAgent: requestContext?.userAgent,
          metadata: { adminRole: fullUser.role, step: '2fa_verification' },
        });

        throw new UnauthorizedException('Invalid 2FA code');
      }
    }

    // Generate JWT payload with admin role
    const payload = {
      sub: fullUser.id,
      email: fullUser.email,
      role: fullUser.role,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, { expiresIn: '7d' });

    // Store refresh token in database
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: fullUser.id,
        expiresAt,
      },
    });

    // Audit log: admin login successful (AC5)
    await this.logAuthAudit({
      userId: fullUser.id,
      email: fullUser.email,
      eventType: 'ADMIN_ACCESS_ATTEMPT',
      success: true,
      ipAddress: requestContext?.ipAddress,
      userAgent: requestContext?.userAgent,
      metadata: {
        adminRole: fullUser.role,
        twoFactorUsed: has2FA,
      },
    });

    return {
      user: {
        id: fullUser.id,
        email: fullUser.email,
        name: fullUser.name,
        emailVerified: !!fullUser.emailVerifiedAt,
        role: fullUser.role,
      },
      accessToken,
      refreshToken,
    };
  }
}
