import { Test, TestingModule } from '@nestjs/testing';
import { StaffAuthGuard } from '../staff-auth.guard';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';

describe('StaffAuthGuard', () => {
  let guard: StaffAuthGuard;
  let jwtService: JwtService;
  let reflector: Reflector;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffAuthGuard,
        {
          provide: JwtService,
          useValue: {
            verifyAsync: jest.fn(),
          },
        },
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<StaffAuthGuard>(StaffAuthGuard);
    jwtService = module.get<JwtService>(JwtService);
    reflector = module.get<Reflector>(Reflector);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should return true for valid staff token', async () => {
    const mockToken = 'valid-staff-token';
    const mockPayload = {
      sub: 'user-id',
      email: 'staff@example.com',
      role: 'staff' as const,
      restaurantId: 'restaurant-id',
    };

    jest.spyOn(jwtService, 'verifyAsync').mockResolvedValue(mockPayload);
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

    const mockRequest = {
      headers: { authorization: `Bearer ${mockToken}` },
      user: undefined,
    };

    const mockContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    };

    const result = await guard.canActivate(mockContext as any);

    expect(result).toBe(true);
    expect(mockRequest.user).toEqual({
      id: 'user-id',
      email: 'staff@example.com',
      role: 'staff',
      restaurantId: 'restaurant-id',
      restaurantIds: [],
    });
  });

  it('should throw UnauthorizedException for invalid token', async () => {
    jest.spyOn(jwtService, 'verifyAsync').mockRejectedValue(new Error('Invalid token'));

    const mockRequest = {
      headers: { authorization: 'Bearer invalid-token' },
    };

    const mockContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    };

    await expect(guard.canActivate(mockContext as any)).rejects.toThrow('Invalid staff token');
  });

  it('should throw UnauthorizedException for non-staff role', async () => {
    const mockPayload = {
      sub: 'user-id',
      email: 'user@example.com',
      role: 'customer',
    };

    jest.spyOn(jwtService, 'verifyAsync').mockResolvedValue(mockPayload);

    const mockRequest = {
      headers: { authorization: 'Bearer customer-token' },
    };

    const mockContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    };

    await expect(guard.canActivate(mockContext as any)).rejects.toThrow(
      'Invalid staff credentials'
    );
  });

  it('should check role requirements', async () => {
    const mockPayload = {
      sub: 'user-id',
      email: 'manager@example.com',
      role: 'staff' as const,
    };

    jest.spyOn(jwtService, 'verifyAsync').mockResolvedValue(mockPayload);
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['manager']);

    const mockRequest = {
      headers: { authorization: 'Bearer staff-token' },
    };

    const mockContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    };

    await expect(guard.canActivate(mockContext as any)).rejects.toThrow(
      'Insufficient staff permissions'
    );
  });
});
