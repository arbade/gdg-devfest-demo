import { registerUser, loginUser, getErrorMessage, ApiError, NetworkError } from '@/lib/api/auth';

// Mock fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('registerUser', () => {
  beforeEach(() => {
    mockFetch.mockClear();
  });

  const validData = {
    name: 'John Doe',
    email: 'john@example.com',
    password: 'Password123',
  };

  it('should call the register endpoint with correct data', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        user: { id: '123', email: 'john@example.com', name: 'John Doe' },
        message: 'Registration successful',
      }),
    });

    await registerUser(validData);

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/auth/register'),
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validData),
      })
    );
  });

  it('should return user data on success', async () => {
    const mockResponse = {
      user: { id: '123', email: 'john@example.com', name: 'John Doe' },
      message: 'Registration successful',
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    });

    const result = await registerUser(validData);

    expect(result).toEqual(mockResponse);
  });

  it('should throw ApiError on 400 response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input',
        },
      }),
    });

    try {
      await registerUser(validData);
      fail('Expected error to be thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('VALIDATION_ERROR');
      expect((error as ApiError).message).toBe('Invalid input');
    }
  });

  it('should throw ApiError with EMAIL_EXISTS code on 409 response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          code: 'EMAIL_EXISTS',
          message: 'Email already registered',
        },
      }),
    });

    try {
      await registerUser(validData);
      fail('Expected error to be thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('EMAIL_EXISTS');
    }
  });

  it('should throw NetworkError on fetch failure', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(registerUser(validData)).rejects.toThrow(NetworkError);
  });
});

describe('loginUser', () => {
  beforeEach(() => {
    mockFetch.mockClear();
  });

  const validCredentials = {
    email: 'john@example.com',
    password: 'Password123',
  };

  it('should call the login endpoint with correct data', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        accessToken: 'test-access-token',
      }),
    });

    await loginUser(validCredentials);

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/auth/login'),
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', // For httpOnly cookie refresh token
        body: JSON.stringify(validCredentials),
      })
    );
  });

  it('should return access token on success', async () => {
    const mockResponse = {
      accessToken: 'test-access-token-123',
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse,
    });

    const result = await loginUser(validCredentials);

    expect(result).toEqual(mockResponse);
  });

  it('should throw ApiError with INVALID_CREDENTIALS on 401 response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      }),
    });

    try {
      await loginUser(validCredentials);
      fail('Expected error to be thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('INVALID_CREDENTIALS');
    }
  });

  it('should throw ApiError on account locked response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          code: 'ACCOUNT_LOCKED',
          message: 'Account locked',
        },
      }),
    });

    try {
      await loginUser(validCredentials);
      fail('Expected error to be thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('ACCOUNT_LOCKED');
    }
  });

  it('should throw NetworkError on fetch failure', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(loginUser(validCredentials)).rejects.toThrow(NetworkError);
  });
});

describe('getErrorMessage', () => {
  describe('registration errors', () => {
    it('should return specific message for EMAIL_EXISTS error', () => {
      const error = new ApiError('EMAIL_EXISTS', 'Email already exists');
      const message = getErrorMessage(error);

      expect(message).toContain('already exists');
      expect(message).toContain('logging in');
    });

    it('should return specific message for USER_ALREADY_EXISTS error', () => {
      const error = new ApiError('USER_ALREADY_EXISTS', 'User already exists');
      const message = getErrorMessage(error);

      expect(message).toContain('already exists');
    });
  });

  describe('login errors', () => {
    it('should return generic credentials message for INVALID_CREDENTIALS (no sensitive info)', () => {
      const error = new ApiError('INVALID_CREDENTIALS', 'Invalid credentials');
      const message = getErrorMessage(error);

      expect(message).toBe('Invalid email or password. Please try again.');
      // Should NOT reveal which field was wrong
      expect(message).not.toContain('wrong password');
      expect(message).not.toContain('email not found');
    });

    it('should return generic credentials message for UNAUTHORIZED', () => {
      const error = new ApiError('UNAUTHORIZED', 'Unauthorized');
      const message = getErrorMessage(error);

      expect(message).toBe('Invalid email or password. Please try again.');
    });

    it('should return specific message for ACCOUNT_LOCKED error', () => {
      const error = new ApiError('ACCOUNT_LOCKED', 'Account locked');
      const message = getErrorMessage(error);

      expect(message).toContain('locked');
      expect(message).toContain('too many failed attempts');
    });

    it('should return specific message for EMAIL_NOT_VERIFIED error', () => {
      const error = new ApiError('EMAIL_NOT_VERIFIED', 'Email not verified');
      const message = getErrorMessage(error);

      expect(message).toContain('verify your email');
    });
  });

  describe('common errors', () => {
    it('should return specific message for RATE_LIMITED error', () => {
      const error = new ApiError('RATE_LIMITED', 'Rate limited');
      const message = getErrorMessage(error);

      expect(message).toContain('Too many attempts');
    });

    it('should return error message for VALIDATION_ERROR', () => {
      const error = new ApiError('VALIDATION_ERROR', 'Invalid email format');
      const message = getErrorMessage(error);

      expect(message).toBe('Invalid email format');
    });

    it('should return NetworkError message for network errors', () => {
      const error = new NetworkError();
      const message = getErrorMessage(error);

      expect(message).toContain('internet connection');
    });

    it('should return generic message for unknown errors', () => {
      const error = new Error('Unknown error');
      const message = getErrorMessage(error);

      expect(message).toBe('Something went wrong. Please try again.');
    });

    it('should return generic message for non-Error objects', () => {
      const message = getErrorMessage('string error');

      expect(message).toBe('Something went wrong. Please try again.');
    });
  });
});

describe('ApiError', () => {
  it('should have correct properties', () => {
    const error = new ApiError('TEST_CODE', 'Test message', { field: 'email' });

    expect(error.code).toBe('TEST_CODE');
    expect(error.message).toBe('Test message');
    expect(error.details).toEqual({ field: 'email' });
    expect(error.name).toBe('ApiError');
  });
});

describe('NetworkError', () => {
  it('should have default message', () => {
    const error = new NetworkError();

    expect(error.message).toContain('internet connection');
    expect(error.name).toBe('NetworkError');
  });

  it('should accept custom message', () => {
    const error = new NetworkError('Custom network error');

    expect(error.message).toBe('Custom network error');
  });
});

describe('logoutUser', () => {
  beforeEach(() => {
    mockFetch.mockClear();
  });

  it('should call the logout endpoint', async () => {
    const { logoutUser } = await import('@/lib/api/auth');

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'Logged out successfully' }),
    });

    await logoutUser();

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/auth/logout'),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
      })
    );
  });

  it('should not throw on successful logout', async () => {
    const { logoutUser } = await import('@/lib/api/auth');

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'Logged out successfully' }),
    });

    await expect(logoutUser()).resolves.not.toThrow();
  });

  it('should throw ApiError on logout failure', async () => {
    const { logoutUser } = await import('@/lib/api/auth');

    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          code: 'LOGOUT_FAILED',
          message: 'Logout failed',
        },
      }),
    });

    await expect(logoutUser()).rejects.toThrow(ApiError);
  });

  it('should throw NetworkError on fetch failure', async () => {
    const { logoutUser } = await import('@/lib/api/auth');

    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(logoutUser()).rejects.toThrow(NetworkError);
  });
});
