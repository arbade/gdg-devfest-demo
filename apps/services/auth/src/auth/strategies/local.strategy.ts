import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-local';

import { AuthService } from '../auth.service';
import { UsersService } from '../../users/users.service';
import { RedisService, RATE_LIMIT } from '../../common/services/redis.service';
import {
  EmailNotVerifiedException,
  TooManyLoginAttemptsException,
} from '../../common/exceptions/login.exceptions';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
    private readonly redisService: RedisService
  ) {
    super({
      usernameField: 'email',
      passwordField: 'password',
    });
  }

  /**
   * Validate user credentials with email verification and rate limiting
   * @param email - User email
   * @param password - User password
   * @returns User object if valid
   * @throws TooManyLoginAttemptsException if rate limited (AC4)
   * @throws UnauthorizedException if credentials invalid (AC3)
   * @throws EmailNotVerifiedException if email not verified (AC2)
   */
  async validate(email: string, password: string): Promise<{ id: string; email: string }> {
    const normalizedEmail = email.toLowerCase();

    // Check rate limit first (AC4)
    const attempts = await this.redisService.getLoginAttempts(normalizedEmail);
    if (attempts >= RATE_LIMIT.MAX_LOGIN_ATTEMPTS) {
      const remainingTTL = await this.redisService.getLoginAttemptsRemainingTTL(normalizedEmail);
      throw new TooManyLoginAttemptsException(remainingTTL > 0 ? remainingTTL : undefined);
    }

    // Validate credentials (AC3)
    const user = await this.authService.validateUser(normalizedEmail, password);

    if (!user) {
      // Increment failed attempts counter
      await this.redisService.incrementLoginAttempts(normalizedEmail);

      // Audit log: failed login attempt (AC5)
      await this.authService.logAuthAudit({
        email: normalizedEmail,
        eventType: 'LOGIN_FAILED',
        success: false,
        reason: 'Invalid credentials',
      });

      // Generic message - don't reveal if email exists or password was wrong
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check email verification (AC2)
    const fullUser = await this.usersService.findById(user.id);
    if (!fullUser?.emailVerified) {
      // Don't increment rate limit for unverified emails - user is legitimate
      throw new EmailNotVerifiedException();
    }

    // Clear rate limit on successful login
    await this.redisService.clearLoginAttempts(normalizedEmail);

    return user;
  }
}
