import { AdminPaginatedRestaurantResponseDto } from '@/lib/types/restaurant';

/**
 * Fetch admin restaurant list with filters
 */
export async function getAdminRestaurants(params: Record<string, any> = {}): Promise<AdminPaginatedRestaurantResponseDto> {
  const queryString = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      if (Array.isArray(value)) {
        value.forEach(v => queryString.append(key, v));
      } else {
        queryString.append(key, String(value));
      }
    }
  });

  const response = await fetch(`/api/admin/restaurants?${queryString.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to fetch restaurants: ${response.status}`);
  }

  return response.json();
}

/**
 * Get admin restaurant by ID
 */
export async function getAdminRestaurantById(id: string): Promise<any> {
  const response = await fetch(`/api/admin/restaurants/${id}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to fetch restaurant: ${response.status}`);
  }

  return response.json();
}

/**
 * Update admin restaurant
 */
export async function updateAdminRestaurant(id: string, data: any): Promise<any> {
  const response = await fetch(`/api/admin/restaurants/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to update restaurant: ${response.status}`);
  }

  return response.json();
}

/**
 * Delete admin restaurant
 */
export async function deleteAdminRestaurant(id: string): Promise<void> {
  const response = await fetch(`/api/admin/restaurants/${id}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`Failed to delete restaurant: ${response.status}`);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// Draft Restaurant API Functions (Story 8.3 - Onboarding Wizard)
// ═══════════════════════════════════════════════════════════════════════════

export interface DraftRestaurantData {
  name: string;
  description: string;
  cuisine: string[];
  priceRange: number;
  address: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  location: {
    lat: number;
    lng: number;
  };
  timezone: string;
  phone: string;
  email: string;
}

export interface DraftRestaurant extends DraftRestaurantData {
  id: string;
  slug: string;
  status: string;
  onboardingStep: number;
  createdAt: string;
  updatedAt: string;
}

export interface DraftRestaurantsListResponse {
  data: DraftRestaurant[];
  total: number;
}

/**
 * Create a draft restaurant (Step 1 of onboarding)
 */
export async function createDraftRestaurant(data: DraftRestaurantData): Promise<DraftRestaurant> {
  const response = await fetch('/api/admin/restaurants/drafts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to create draft restaurant: ${response.status}`);
  }

  return response.json();
}

/**
 * Get all draft restaurants
 */
export async function getDraftRestaurants(): Promise<DraftRestaurantsListResponse> {
  const response = await fetch('/api/admin/restaurants/drafts', {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to fetch draft restaurants: ${response.status}`);
  }

  return response.json();
}

/**
 * Get a draft restaurant by ID
 */
export async function getDraftRestaurantById(id: string): Promise<DraftRestaurant> {
  const response = await fetch(`/api/admin/restaurants/drafts/${id}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to fetch draft restaurant: ${response.status}`);
  }

  return response.json();
}

/**
 * Update a draft restaurant
 */
export async function updateDraftRestaurant(
  id: string, 
  data: Partial<DraftRestaurantData> & { onboardingStep?: number }
): Promise<DraftRestaurant> {
  const response = await fetch(`/api/admin/restaurants/drafts/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to update draft restaurant: ${response.status}`);
  }

  return response.json();
}

/**
 * Delete a draft restaurant
 */
export async function deleteDraftRestaurant(id: string): Promise<void> {
  const response = await fetch(`/api/admin/restaurants/drafts/${id}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to delete draft restaurant: ${response.status}`);
  }
}

/**
 * Activate a draft restaurant (complete onboarding)
 */
export async function activateDraftRestaurant(id: string): Promise<any> {
  const response = await fetch(`/api/admin/restaurants/drafts/${id}/activate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to activate draft restaurant: ${response.status}`);
  }

  return response.json();
}
