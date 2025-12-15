import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Response, Request } from 'express';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { LocalAuthGuard } from '../common/guards/local-auth.guard';
import { StaffLocalAuthGuard } from '../common/guards/staff-local-auth.guard';
import { AuthService } from './auth.service';
import {
  ForgotPasswordDto,
  ForgotPasswordResponseDto,
  LoginDto,
  LoginResponseDto,
  LogoutDto,
  RefreshTokenDto,
  RefreshResponseDto,
  RegisterDto,
  ResetPasswordDto,
  ResetPasswordResponseDto,
  VerifyEmailDto,
  VerifyEmailResponseDto,
  ResendVerificationDto,
  ResendVerificationResponseDto,
  GenerateGuestTokenDto,
  GenerateGuestTokenResponseDto,
  ValidateGuestTokenResponseDto,
  AdminLoginDto,
  AdminLoginResponseDto,
} from './dto';
import { RegisterResponseDto } from './dto/register-response.dto';

// Cookie configuration constants
const REFRESH_TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/auth/refresh', // Narrowed path - only available to refresh endpoint
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
};

const ACCESS_TOKEN_EXPIRY_SECONDS = 900; // 15 minutes

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({
    summary: 'Register a new user',
    description:
      'Creates a new user account with email and password. Generates an email verification token stored in Redis (24hr TTL).',
  })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({
    status: 201,
    description:
      'User registered successfully. Returns userId and success message only (no tokens).',
    type: RegisterResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data - email format invalid or password does not meet requirements',
  })
  @ApiResponse({
    status: 409,
    description: 'Email already exists - a user with this email is already registered',
  })
  @ApiResponse({
    status: 500,
    description: 'Internal server error',
  })
  async register(@Body() registerDto: RegisterDto): Promise<RegisterResponseDto> {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(LocalAuthGuard)
  @ApiOperation({
    summary: 'Login with email and password',
    description: `Authenticates user credentials and returns access token in response body. 
    Refresh token is set as httpOnly cookie for security.
    
    **Security Features:**
    - Email must be verified before login (AC2)
    - Rate limited: 5 attempts per 15 minutes per email (AC4)
    - Generic error messages prevent credential enumeration (AC3)
    
    **Token Details:**
    - Access token: JWT, 15 min expiry, returned in response body
    - Refresh token: 7 day expiry, httpOnly cookie at /auth/refresh path`,
  })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 200,
    description: 'Login successful. Access token in response, refresh token in httpOnly cookie.',
    type: LoginResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials OR email not verified',
    schema: {
      oneOf: [
        {
          type: 'object',
          properties: {
            statusCode: { type: 'number', example: 401 },
            error: { type: 'string', example: 'Unauthorized' },
            message: { type: 'string', example: 'Invalid credentials' },
          },
        },
        {
          type: 'object',
          properties: {
            statusCode: { type: 'number', example: 401 },
            error: { type: 'string', example: 'Unauthorized' },
            message: { type: 'string', example: 'Please verify your email before logging in' },
          },
        },
      ],
    },
  })
  @ApiResponse({
    status: 429,
    description: 'Too many login attempts (rate limited)',
    schema: {
      type: 'object',
      properties: {
        statusCode: { type: 'number', example: 429 },
        error: { type: 'string', example: 'Too Many Requests' },
        message: {
          type: 'string',
          example: 'Too many login attempts. Please try again in 15 minutes.',
        },
        retryAfter: { type: 'number', example: 900 },
      },
    },
  })
  async login(
    @Body() _loginDto: LoginDto,
    @CurrentUser() user: { id: string; email: string },
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ): Promise<LoginResponseDto> {
    // Extract IP and user agent for audit logging
    const ipAddress =
      (request.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      request.socket?.remoteAddress;
    const userAgent = request.headers['user-agent'] as string;

    const result = await this.authService.login(user, { ipAddress, userAgent });

    // Set refresh token as httpOnly cookie (AC1, AC5)
    response.cookie('refreshToken', result.refreshToken, REFRESH_TOKEN_COOKIE_OPTIONS);

    // Return user info and access token (refresh token NOT in response body)
    return {
      user: result.user,
      accessToken: result.accessToken,
      expiresIn: ACCESS_TOKEN_EXPIRY_SECONDS,
    };
  }

  @Post('admin/login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(LocalAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 900000 } }) // 5 attempts per 15 minutes for admin
  @ApiOperation({
    summary: 'Admin login with email, password, and optional 2FA (AC1, AC4, AC5)',
    description: `Authenticates platform admin credentials and returns access token with admin role.
    Only users with platform admin role can login via this endpoint.
    JWT contains role='admin' for admin-only API access.
    Supports optional 2FA/TOTP verification.`,
  })
  @ApiBody({ type: AdminLoginDto })
  @ApiResponse({
    status: 200,
    description:
      'Admin login successful. Access token in response, refresh token in httpOnly cookie.',
    type: LoginResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials or not an admin user',
    schema: {
      oneOf: [
        {
          type: 'object',
          properties: {
            statusCode: { type: 'number', example: 401 },
            error: { type: 'string', example: 'Unauthorized' },
            message: { type: 'string', example: 'Invalid credentials' },
          },
        },
        {
          type: 'object',
          properties: {
            statusCode: { type: 'number', example: 401 },
            error: { type: 'string', example: 'Unauthorized' },
            message: { type: 'string', example: 'Access denied: admin role required' },
          },
        },
      ],
    },
  })
  @ApiResponse({
    status: 429,
    description: 'Too many login attempts (rate limited)',
    schema: {
      type: 'object',
      properties: {
        statusCode: { type: 'number', example: 429 },
        error: { type: 'string', example: 'Too Many Requests' },
        message: {
          type: 'string',
          example: 'Too many login attempts. Please try again in 15 minutes.',
        },
        retryAfter: { type: 'number', example: 900 },
      },
    },
  })
  async adminLogin(
    @Body() loginDto: AdminLoginDto,
    @CurrentUser() user: { id: string; email: string },
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ): Promise<AdminLoginResponseDto> {
    // Extract IP and user agent for audit logging (AC5)
    const ipAddress =
      (request.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      request.socket?.remoteAddress;
    const userAgent = request.headers['user-agent'] as string;

    const result = await this.authService.adminLogin(user, {
      ipAddress,
      userAgent,
      twoFactorCode: loginDto.twoFactorCode,
    });

    // If 2FA is required, return intermediate response
    if ('requires2FA' in result && result.requires2FA) {
      return {
        requires2FA: true,
        user: result.user,
      };
    }

    // Set refresh token as httpOnly cookie (AC1, AC5)
    response.cookie('refreshToken', (result as any).refreshToken, REFRESH_TOKEN_COOKIE_OPTIONS);

    // Return admin info and access token (refresh token NOT in response body)
    return {
      user: result.user,
      accessToken: result.accessToken,
      expiresIn: ACCESS_TOKEN_EXPIRY_SECONDS,
    };
  }

  @Post('staff/login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(StaffLocalAuthGuard)
  @ApiOperation({
    summary: 'Staff login with email and password',
    description: `Authenticates staff credentials and returns access token with restaurant context.
    Only users with restaurant staff roles can login via this endpoint.`,
  })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 200,
    description: 'Staff login successful',
    schema: {
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            email: { type: 'string' },
            role: { type: 'string', enum: ['staff', 'manager', 'admin'] },
            restaurantId: { type: 'string' },
            restaurantIds: { type: 'array', items: { type: 'string' } },
          },
        },
        accessToken: { type: 'string' },
        expiresIn: { type: 'number' },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials or not a staff member',
  })
  async staffLogin(
    @Body() _loginDto: LoginDto,
    @CurrentUser() user: { id: string; email: string },
    @Res({ passthrough: true }) response: Response
  ): Promise<LoginResponseDto> {
    const result = await this.authService.staffLogin(user);

    // Set refresh token as httpOnly cookie
    response.cookie('refreshToken', result.refreshToken, REFRESH_TOKEN_COOKIE_OPTIONS);

    // Return staff info and access token
    return {
      user: result.user,
      accessToken: result.accessToken,
      expiresIn: ACCESS_TOKEN_EXPIRY_SECONDS,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Refresh access token (AC1-AC5)',
    description: `Exchange refresh token for new access token with rotation and reuse detection.

**Token Sources:**
- httpOnly cookie (preferred): Automatically included from previous login/refresh
- Request body: For clients that cannot use cookies

**Security Features (AC4-AC5):**
- Token rotation: Old refresh token invalidated immediately on use
- Reuse detection: Consumed tokens tracked in Redis for 1 hour
- Theft protection: All user sessions invalidated if token reuse detected
- Concurrent protection: First request wins, others receive 401

**Token Details:**
- New access token: 15 min expiry, returned in response body
- New refresh token: 7 day expiry, set as httpOnly cookie`,
  })
  @ApiCookieAuth('refreshToken')
  @ApiBody({ type: RefreshTokenDto, required: false })
  @ApiResponse({
    status: 200,
    description: 'Token refreshed successfully',
    type: RefreshResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Refresh token required',
    schema: {
      type: 'object',
      properties: {
        statusCode: { type: 'number', example: 400 },
        message: { type: 'string', example: 'Refresh token required' },
        error: { type: 'string', example: 'Bad Request' },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid, expired, or reused refresh token',
    schema: {
      oneOf: [
        {
          type: 'object',
          properties: {
            statusCode: { type: 'number', example: 401 },
            message: { type: 'string', example: 'Invalid refresh token' },
            error: { type: 'string', example: 'Unauthorized' },
          },
        },
        {
          type: 'object',
          properties: {
            statusCode: { type: 'number', example: 401 },
            message: { type: 'string', example: 'Refresh token expired' },
            error: { type: 'string', example: 'Unauthorized' },
          },
        },
        {
          type: 'object',
          properties: {
            statusCode: { type: 'number', example: 401 },
            message: {
              type: 'string',
              example: 'Token reuse detected. All sessions invalidated. Please re-login.',
            },
            error: { type: 'string', example: 'Unauthorized' },
          },
        },
      ],
    },
  })
  async refresh(
    @Body() refreshTokenDto: RefreshTokenDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ): Promise<RefreshResponseDto> {
    // Get refresh token from cookie or body
    const refreshToken = (request.cookies?.refreshToken as string) || refreshTokenDto.refreshToken;

    if (!refreshToken) {
      throw new BadRequestException('Refresh token required');
    }

    const result = await this.authService.refreshToken(refreshToken);

    // Set new refresh token cookie (rotation)
    response.cookie('refreshToken', result.refreshToken, REFRESH_TOKEN_COOKIE_OPTIONS);

    return {
      accessToken: result.accessToken,
      expiresIn: ACCESS_TOKEN_EXPIRY_SECONDS,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Logout user (AC1-AC5)',
    description: `End user session by invalidating refresh token.

**Options:**
- Default: Logout current session only (single device)
- allDevices: true - Logout from ALL devices (invalidates all refresh tokens)

**Security Features:**
- Requires valid access token (JwtAuthGuard)
- Cookie cleared with exact same options as set (prevents orphan cookies)
- All logout events are logged for security monitoring

**Response:** 204 No Content (no body)`,
  })
  @ApiBody({ type: LogoutDto, required: false })
  @ApiResponse({ status: 204, description: 'Logout successful' })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - invalid or missing access token',
    schema: {
      type: 'object',
      properties: {
        statusCode: { type: 'number', example: 401 },
        message: { type: 'string', example: 'Unauthorized' },
        error: { type: 'string', example: 'Unauthorized' },
      },
    },
  })
  async logout(
    @CurrentUser() user: { id: string },
    @Body() logoutDto: LogoutDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ): Promise<void> {
    // Extract current refresh token from cookie (for single-session logout)
    const currentRefreshToken = request.cookies?.refreshToken as string;

    // Extract IP address for audit logging (AC4)
    const ipAddress =
      (request.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      request.socket?.remoteAddress;

    await this.authService.logout(user.id, currentRefreshToken, logoutDto?.allDevices, ipAddress);

    // Clear refresh token cookie (must match path from REFRESH_TOKEN_COOKIE_OPTIONS) (AC3)
    response.clearCookie('refreshToken', {
      httpOnly: REFRESH_TOKEN_COOKIE_OPTIONS.httpOnly,
      secure: REFRESH_TOKEN_COOKIE_OPTIONS.secure,
      sameSite: REFRESH_TOKEN_COOKIE_OPTIONS.sameSite,
      path: REFRESH_TOKEN_COOKIE_OPTIONS.path,
    });

    // 204 No Content - no return value
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'User profile returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getProfile(@CurrentUser() user: { id: string; email: string }) {
    return this.authService.getProfile(user.id);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Request password reset (AC1-AC5)',
    description: `Request a password reset link for the provided email address.

**Security Features:**
- Always returns 200 OK regardless of email existence (prevents email enumeration)
- Reset token expires in 1 hour
- Token is single-use (consumed on password reset)
- All requests are logged for security monitoring

**Token Properties:**
- 32-byte random hex string (64 characters)
- Stored in Redis with 1-hour TTL
- Link format: {FRONTEND_URL}/reset-password?token={token}

**Note:** Email sending is handled by Notification Service (Epic 5)`,
  })
  @ApiBody({ type: ForgotPasswordDto })
  @ApiResponse({
    status: 200,
    description: 'Request processed (always returns success)',
    type: ForgotPasswordResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid email format',
    schema: {
      type: 'object',
      properties: {
        statusCode: { type: 'number', example: 400 },
        message: {
          type: 'array',
          items: { type: 'string' },
          example: ['Please provide a valid email address'],
        },
        error: { type: 'string', example: 'Bad Request' },
      },
    },
  })
  async forgotPassword(
    @Body() forgotPasswordDto: ForgotPasswordDto,
    @Req() request: Request
  ): Promise<ForgotPasswordResponseDto> {
    // Extract IP address for audit logging
    const ipAddress =
      (request.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      request.socket?.remoteAddress;

    return this.authService.forgotPassword(forgotPasswordDto.email, ipAddress);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Complete password reset (AC1-AC6)',
    description: `Complete a password reset using the token from forgot-password email.

**Security Features:**
- Token is single-use (consumed on successful reset)
- Token expires in 1 hour
- All existing sessions are invalidated on password reset
- Password must meet same requirements as registration
- All requests are logged for security monitoring

**Password Requirements (AC2):**
- Minimum 8 characters
- At least 1 uppercase letter
- At least 1 lowercase letter
- At least 1 number
- At least 1 special character

**After Success:**
- User must log in again with new password
- All refresh tokens are deleted
- Confirmation email queued (Epic 5)`,
  })
  @ApiBody({ type: ResetPasswordDto })
  @ApiResponse({
    status: 200,
    description: 'Password reset successful',
    type: ResetPasswordResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or expired token, or password validation failed',
    schema: {
      oneOf: [
        {
          type: 'object',
          properties: {
            statusCode: { type: 'number', example: 400 },
            message: {
              type: 'string',
              example: 'Invalid or expired password reset token. Please request a new reset link.',
            },
            error: { type: 'string', example: 'Bad Request' },
          },
        },
        {
          type: 'object',
          properties: {
            statusCode: { type: 'number', example: 400 },
            message: {
              type: 'array',
              items: { type: 'string' },
              example: [
                'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
              ],
            },
            error: { type: 'string', example: 'Bad Request' },
          },
        },
      ],
    },
  })
  async resetPassword(
    @Body() resetPasswordDto: ResetPasswordDto,
    @Req() request: Request
  ): Promise<ResetPasswordResponseDto> {
    // Extract IP address for audit logging (AC6)
    const ipAddress =
      (request.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      request.socket?.remoteAddress;

    return this.authService.resetPassword(
      resetPasswordDto.token,
      resetPasswordDto.newPassword,
      ipAddress
    );
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify email address',
    description:
      'Validates the verification token and marks the user email as verified. Token is single-use.',
  })
  @ApiBody({ type: VerifyEmailDto })
  @ApiResponse({
    status: 200,
    description: 'Email verified successfully',
    type: VerifyEmailResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or expired token, or email already verified',
  })
  async verifyEmail(@Body() verifyEmailDto: VerifyEmailDto): Promise<VerifyEmailResponseDto> {
    return this.authService.verifyEmail(verifyEmailDto.token);
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Resend verification email',
    description:
      'Generates a new verification token and sends a verification email. Always returns success to prevent email enumeration.',
  })
  @ApiBody({ type: ResendVerificationDto })
  @ApiResponse({
    status: 200,
    description: 'Request processed (success regardless of email existence)',
    type: ResendVerificationResponseDto,
  })
  async resendVerification(
    @Body() resendVerificationDto: ResendVerificationDto
  ): Promise<ResendVerificationResponseDto> {
    return this.authService.resendVerificationEmail(resendVerificationDto.email);
  }

  // ==========================================================================
  // Guest Token Endpoints (Story 2.12)
  // ==========================================================================

  @Post('guest/token')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(ThrottlerGuard)
  @Throttle({ guest: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Generate guest token (internal use)',
    description: `Generate a JWT token for guest reservation management.

**Purpose:**
This endpoint is used internally when creating a reservation for a guest (non-registered user).
The token allows the guest to manage their reservation via a magic link.

**Token Properties:**
- Signed JWT with 30-day expiration
- Contains: guest email, name, reservation ID
- Subject (sub) is set to 'guest' to distinguish from user tokens

**Security:**
- This endpoint should be called from the reservation service, not directly by clients
- Consider adding API key or service-to-service authentication in production`,
  })
  @ApiBody({ type: GenerateGuestTokenDto })
  @ApiResponse({
    status: 201,
    description: 'Guest token generated successfully',
    type: GenerateGuestTokenResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
    schema: {
      type: 'object',
      properties: {
        statusCode: { type: 'number', example: 400 },
        message: {
          type: 'array',
          items: { type: 'string' },
          example: ['Please provide a valid email address', 'Reservation ID must be a valid UUID'],
        },
        error: { type: 'string', example: 'Bad Request' },
      },
    },
  })
  generateGuestToken(
    @Body() generateGuestTokenDto: GenerateGuestTokenDto
  ): GenerateGuestTokenResponseDto {
    return this.authService.generateGuestToken(generateGuestTokenDto);
  }

  @Get('guest/validate/:token')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ guest: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Validate guest token (AC8)',
    description: `Validate a guest token and return the decoded payload if valid.

**Use Cases:**
- Guest management page validates token before showing reservation details
- Reservation service validates token before allowing modifications

**Token States:**
- Valid: Returns payload with email, name, reservation ID, expiration
- Expired: Returns 401 with GUEST_TOKEN_EXPIRED code
- Invalid signature: Returns 401 with GUEST_TOKEN_INVALID code
- Malformed: Returns 401 with GUEST_TOKEN_MALFORMED code

**Security:**
- Token signature is verified against server's JWT secret
- Expiration is checked
- Only tokens with sub='guest' are accepted`,
  })
  @ApiResponse({
    status: 200,
    description: 'Token is valid',
    type: ValidateGuestTokenResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Token is invalid, expired, or malformed',
    schema: {
      type: 'object',
      properties: {
        error: {
          type: 'object',
          properties: {
            code: {
              type: 'string',
              enum: ['GUEST_TOKEN_EXPIRED', 'GUEST_TOKEN_INVALID', 'GUEST_TOKEN_MALFORMED'],
              example: 'GUEST_TOKEN_EXPIRED',
            },
            message: {
              type: 'string',
              example: 'This link has expired. Please contact the restaurant directly.',
            },
          },
        },
      },
    },
  })
  validateGuestToken(@Param('token') token: string): ValidateGuestTokenResponseDto {
    // Check for specific error conditions
    const tokenError = this.authService.getGuestTokenError(token);

    if (tokenError) {
      throw new UnauthorizedException({
        error: {
          code: tokenError.code,
          message: tokenError.message,
        },
      });
    }

    // Token is valid, return full validation result
    return this.authService.validateGuestToken(token);
  }
}
