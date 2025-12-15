import { getProfile, updateProfile, updatePreferences } from '@/lib/api/user';
import { ApiError, NetworkError } from '@/lib/api/auth';

// Mock fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('getProfile', () => {
  const mockAccessToken = 'test-access-token';

  beforeEach(() => {
    mockFetch.mockClear();
  });

  it('should call the profile endpoint with authorization header', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        user: {
          id: '123',
          email: 'john@example.com',
          name: 'John Doe',
          phone: null,
          avatarUrl: null,
        },
      }),
    });

    await getProfile(mockAccessToken);

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/users/me'),
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: `Bearer ${mockAccessToken}`,
        }),
      })
    );
  });

  it('should return user profile on success', async () => {
    const mockUser = {
      id: '123',
      email: 'john@example.com',
      name: 'John Doe',
      phone: '+1234567890',
      avatarUrl: null,
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ user: mockUser }),
    });

    const result = await getProfile(mockAccessToken);

    expect(result).toEqual(mockUser);
  });

  it('should throw ApiError on 401 response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired token',
        },
      }),
    });

    await expect(getProfile(mockAccessToken)).rejects.toThrow(ApiError);
  });

  it('should throw NetworkError on fetch failure', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(getProfile(mockAccessToken)).rejects.toThrow(NetworkError);
  });
});

describe('updateProfile', () => {
  const mockAccessToken = 'test-access-token';

  beforeEach(() => {
    mockFetch.mockClear();
  });

  it('should call the update endpoint with correct data', async () => {
    const updateData = { name: 'Jane Doe', phone: '+9876543210' };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        user: {
          id: '123',
          email: 'john@example.com',
          ...updateData,
        },
      }),
    });

    await updateProfile(mockAccessToken, updateData);

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/users/me'),
      expect.objectContaining({
        method: 'PUT',
        headers: expect.objectContaining({
          Authorization: `Bearer ${mockAccessToken}`,
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify(updateData),
      })
    );
  });

  it('should return updated user profile on success', async () => {
    const updateData = { name: 'Jane Doe' };
    const mockUpdatedUser = {
      id: '123',
      email: 'john@example.com',
      name: 'Jane Doe',
      phone: null,
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ user: mockUpdatedUser }),
    });

    const result = await updateProfile(mockAccessToken, updateData);

    expect(result).toEqual(mockUpdatedUser);
  });

  it('should throw ApiError on validation error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Name is required',
        },
      }),
    });

    try {
      await updateProfile(mockAccessToken, { name: '' });
      fail('Expected error to be thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('VALIDATION_ERROR');
    }
  });

  it('should throw NetworkError on fetch failure', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(updateProfile(mockAccessToken, { name: 'Test' })).rejects.toThrow(NetworkError);
  });
});

describe('updatePreferences', () => {
  const mockAccessToken = 'test-access-token';

  beforeEach(() => {
    mockFetch.mockClear();
  });

  it('should call the preferences endpoint with correct data', async () => {
    const preferencesData = {
      cuisine: ['Italian', 'Japanese'],
      priceRange: 2 as const,
      notifications: { email: true, sms: false, push: true },
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        user: {
          id: '123',
          email: 'john@example.com',
          name: 'John Doe',
          preferences: preferencesData,
        },
      }),
    });

    await updatePreferences(mockAccessToken, preferencesData);

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/users/me/preferences'),
      expect.objectContaining({
        method: 'PUT',
        headers: expect.objectContaining({
          Authorization: `Bearer ${mockAccessToken}`,
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify(preferencesData),
      })
    );
  });

  it('should return updated user profile on success', async () => {
    const preferencesData = {
      cuisine: ['Thai', 'Mexican'],
      priceRange: 3 as const,
    };
    const mockUpdatedUser = {
      id: '123',
      email: 'john@example.com',
      name: 'John Doe',
      preferences: {
        cuisine: ['Thai', 'Mexican'],
        priceRange: 3,
        notifications: { email: true, sms: false, push: true },
      },
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ user: mockUpdatedUser }),
    });

    const result = await updatePreferences(mockAccessToken, preferencesData);

    expect(result).toEqual(mockUpdatedUser);
  });

  it('should throw ApiError on validation error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid price range',
        },
      }),
    });

    try {
      await updatePreferences(mockAccessToken, { priceRange: 5 as unknown as 1 });
      fail('Expected error to be thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('VALIDATION_ERROR');
    }
  });

  it('should throw ApiError on unauthorized response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired token',
        },
      }),
    });

    await expect(updatePreferences(mockAccessToken, { cuisine: ['Italian'] })).rejects.toThrow(
      ApiError
    );
  });

  it('should throw NetworkError on fetch failure', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(
      updatePreferences(mockAccessToken, { cuisine: ['Italian'] })
    ).rejects.toThrow(NetworkError);
  });

  it('should handle partial preferences update', async () => {
    const partialUpdate = { cuisine: ['French'] };
    const mockUpdatedUser = {
      id: '123',
      email: 'john@example.com',
      preferences: {
        cuisine: ['French'],
        priceRange: 2,
        notifications: { email: true, sms: false, push: true },
      },
    };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ user: mockUpdatedUser }),
    });

    const result = await updatePreferences(mockAccessToken, partialUpdate);

    expect(result.preferences.cuisine).toEqual(['French']);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify(partialUpdate),
      })
    );
  });
});
