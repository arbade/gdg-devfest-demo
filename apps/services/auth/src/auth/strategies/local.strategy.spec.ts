import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';

import { LocalStrategy } from './local.strategy';
import { AuthService } from '../auth.service';
import { UsersService } from '../../users/users.service';
import { RedisService, RATE_LIMIT } from '../../common/services/redis.service';
import {
  EmailNotVerifiedException,
  TooManyLoginAttemptsException,
} from '../../common/exceptions/login.exceptions';

describe('LocalStrategy', () => {
  let strategy: LocalStrategy;

  const mockAuthService = {
    validateUser: jest.fn(),
  };

  const mockUsersService = {
    findById: jest.fn(),
  };

  const mockRedisService = {
    getLoginAttempts: jest.fn(),
    getLoginAttemptsRemainingTTL: jest.fn(),
    incrementLoginAttempts: jest.fn(),
    clearLoginAttempts: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LocalStrategy,
        { provide: AuthService, useValue: mockAuthService },
        { provide: UsersService, useValue: mockUsersService },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    strategy = module.get<LocalStrategy>(LocalStrategy);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  describe('validate', () => {
    const email = 'test@example.com';
    const password = 'password123';
    const userId = 'user-uuid-123';

    describe('AC2: Email Verification Check', () => {
      it('should throw EmailNotVerifiedException for unverified user', async () => {
        mockRedisService.getLoginAttempts.mockResolvedValue(0);
        mockAuthService.validateUser.mockResolvedValue({ id: userId, email });
        mockUsersService.findById.mockResolvedValue({
          id: userId,
          email,
          emailVerified: false, // Not verified
        });

        await expect(strategy.validate(email, password)).rejects.toThrow(EmailNotVerifiedException);

        // Should NOT increment rate limit for unverified user (legitimate)
        expect(mockRedisService.incrementLoginAttempts).not.toHaveBeenCalled();
      });

      it('should return user for verified email', async () => {
        mockRedisService.getLoginAttempts.mockResolvedValue(0);
        mockAuthService.validateUser.mockResolvedValue({ id: userId, email });
        mockUsersService.findById.mockResolvedValue({
          id: userId,
          email,
          emailVerified: true,
        });

        const result = await strategy.validate(email, password);

        expect(result).toEqual({ id: userId, email });
        expect(mockRedisService.clearLoginAttempts).toHaveBeenCalledWith(email.toLowerCase());
      });
    });

    describe('AC3: Invalid Credentials Handling', () => {
      it('should throw UnauthorizedException with generic message for invalid credentials', async () => {
        mockRedisService.getLoginAttempts.mockResolvedValue(0);
        mockAuthService.validateUser.mockResolvedValue(null); // Invalid credentials

        await expect(strategy.validate(email, password)).rejects.toThrow(
          new UnauthorizedException('Invalid credentials')
        );

        // Should increment rate limit for failed login
        expect(mockRedisService.incrementLoginAttempts).toHaveBeenCalledWith(email.toLowerCase());
      });

      it('should normalize email to lowercase before validation', async () => {
        const upperCaseEmail = 'TEST@EXAMPLE.COM';
        mockRedisService.getLoginAttempts.mockResolvedValue(0);
        mockAuthService.validateUser.mockResolvedValue(null);

        await expect(strategy.validate(upperCaseEmail, password)).rejects.toThrow(
          UnauthorizedException
        );

        expect(mockAuthService.validateUser).toHaveBeenCalledWith(
          upperCaseEmail.toLowerCase(),
          password
        );
      });
    });

    describe('AC4: Rate Limiting', () => {
      it('should throw TooManyLoginAttemptsException when rate limit exceeded', async () => {
        mockRedisService.getLoginAttempts.mockResolvedValue(RATE_LIMIT.MAX_LOGIN_ATTEMPTS);
        mockRedisService.getLoginAttemptsRemainingTTL.mockResolvedValue(600);

        await expect(strategy.validate(email, password)).rejects.toThrow(
          TooManyLoginAttemptsException
        );

        // Should NOT try to validate credentials when rate limited
        expect(mockAuthService.validateUser).not.toHaveBeenCalled();
      });

      it('should allow login attempt when under rate limit', async () => {
        mockRedisService.getLoginAttempts.mockResolvedValue(RATE_LIMIT.MAX_LOGIN_ATTEMPTS - 1);
        mockAuthService.validateUser.mockResolvedValue({ id: userId, email });
        mockUsersService.findById.mockResolvedValue({
          id: userId,
          email,
          emailVerified: true,
        });

        const result = await strategy.validate(email, password);

        expect(result).toEqual({ id: userId, email });
      });

      it('should clear rate limit on successful login', async () => {
        mockRedisService.getLoginAttempts.mockResolvedValue(3);
        mockAuthService.validateUser.mockResolvedValue({ id: userId, email });
        mockUsersService.findById.mockResolvedValue({
          id: userId,
          email,
          emailVerified: true,
        });

        await strategy.validate(email, password);

        expect(mockRedisService.clearLoginAttempts).toHaveBeenCalledWith(email.toLowerCase());
      });

      it('should handle Redis unavailable error gracefully', async () => {
        mockRedisService.getLoginAttempts.mockRejectedValue(
          new Error('Authentication service temporarily unavailable')
        );

        await expect(strategy.validate(email, password)).rejects.toThrow(
          'Authentication service temporarily unavailable'
        );
      });
    });

    describe('Edge Cases', () => {
      it('should handle null user from findById', async () => {
        mockRedisService.getLoginAttempts.mockResolvedValue(0);
        mockAuthService.validateUser.mockResolvedValue({ id: userId, email });
        mockUsersService.findById.mockResolvedValue(null);

        await expect(strategy.validate(email, password)).rejects.toThrow(EmailNotVerifiedException);
      });
    });
  });
});
