/**
 * User API client functions
 * Handles profile-related API calls
 */

import type { UserProfile, UpdateUserDto, UpdatePreferencesDto } from '@/lib/types/user';

import { ApiError, NetworkError } from './auth';

/**
 * API base URL - reads from environment or defaults to localhost
 */
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/**
 * Get current user profile
 *
 * @param accessToken - JWT access token for authorization
 * @returns Promise with user profile data
 * @throws ApiError for backend errors
 * @throws NetworkError for connection issues
 */
export async function getProfile(accessToken: string): Promise<UserProfile> {
  try {
    const response = await fetch(`${API_BASE}/api/v1/users/me`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      credentials: 'include',
    });

    const data = await response.json();

    if (!response.ok) {
      const errorCode = data.error?.code || 'UNKNOWN_ERROR';
      const errorMessage = data.error?.message || 'Failed to load profile';
      throw new ApiError(errorCode, errorMessage);
    }

    return data.user;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

/**
 * Update current user profile (AC4)
 *
 * @param accessToken - JWT access token for authorization
 * @param data - Profile data to update (name, phone)
 * @returns Promise with updated user profile
 * @throws ApiError for backend errors (validation, etc.)
 * @throws NetworkError for connection issues
 */
export async function updateProfile(
  accessToken: string,
  data: UpdateUserDto
): Promise<UserProfile> {
  try {
    const response = await fetch(`${API_BASE}/api/v1/users/me`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(data),
    });

    const responseData = await response.json();

    if (!response.ok) {
      const errorCode = responseData.error?.code || 'UNKNOWN_ERROR';
      const errorMessage = responseData.error?.message || 'Failed to update profile';
      const errorDetails = responseData.error?.details;
      throw new ApiError(errorCode, errorMessage, errorDetails);
    }

    return responseData.user;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}

/**
 * Update current user preferences (Story 2-11)
 *
 * @param accessToken - JWT access token for authorization
 * @param data - Preferences data to update (cuisine, priceRange, notifications)
 * @returns Promise with updated user profile
 * @throws ApiError for backend errors (validation, etc.)
 * @throws NetworkError for connection issues
 */
export async function updatePreferences(
  accessToken: string,
  data: UpdatePreferencesDto
): Promise<UserProfile> {
  try {
    const response = await fetch(`${API_BASE}/api/v1/users/me/preferences`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(data),
    });

    const responseData = await response.json();

    if (!response.ok) {
      const errorCode = responseData.error?.code || 'UNKNOWN_ERROR';
      const errorMessage = responseData.error?.message || 'Failed to update preferences';
      const errorDetails = responseData.error?.details;
      throw new ApiError(errorCode, errorMessage, errorDetails);
    }

    return responseData.user;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new NetworkError();
    }
    throw error;
  }
}
