import {
  createDraftRestaurant,
  getDraftRestaurants,
  getDraftRestaurantById,
  updateDraftRestaurant,
  deleteDraftRestaurant,
  activateDraftRestaurant,
  DraftRestaurantData,
} from '@/lib/api/admin-restaurants';

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('Admin Restaurants Draft API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockDraftData: DraftRestaurantData = {
    name: 'Test Restaurant',
    description: 'A test restaurant description',
    cuisine: ['Italian', 'Mediterranean'],
    priceRange: 3,
    address: {
      street: '123 Main St',
      city: 'San Francisco',
      state: 'CA',
      postalCode: '94102',
      country: 'US',
    },
    location: {
      lat: 37.7749,
      lng: -122.4194,
    },
    timezone: 'America/Los_Angeles',
    phone: '+14155551234',
    email: 'test@restaurant.com',
  };

  const mockDraftResponse = {
    id: 'draft-123',
    ...mockDraftData,
    slug: 'test-restaurant',
    status: 'draft',
    onboardingStep: 1,
    createdAt: '2025-12-12T00:00:00Z',
    updatedAt: '2025-12-12T00:00:00Z',
  };

  describe('createDraftRestaurant', () => {
    it('creates a draft restaurant successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockDraftResponse,
      });

      const result = await createDraftRestaurant(mockDraftData);

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/admin/restaurants/drafts',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(mockDraftData),
        })
      );

      expect(result).toEqual(mockDraftResponse);
    });

    it('throws error on API failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ message: 'Validation error' }),
      });

      await expect(createDraftRestaurant(mockDraftData)).rejects.toThrow('Validation error');
    });

    it('handles network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await expect(createDraftRestaurant(mockDraftData)).rejects.toThrow('Network error');
    });
  });

  describe('getDraftRestaurants', () => {
    it('fetches all draft restaurants', async () => {
      const mockResponse = {
        data: [mockDraftResponse],
        total: 1,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await getDraftRestaurants();

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/admin/restaurants/drafts',
        expect.objectContaining({
          method: 'GET',
        })
      );

      expect(result).toEqual(mockResponse);
    });

    it('returns empty list when no drafts exist', async () => {
      const mockResponse = {
        data: [],
        total: 0,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await getDraftRestaurants();

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  describe('getDraftRestaurantById', () => {
    it('fetches a specific draft restaurant', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockDraftResponse,
      });

      const result = await getDraftRestaurantById('draft-123');

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/admin/restaurants/drafts/draft-123',
        expect.objectContaining({
          method: 'GET',
        })
      );

      expect(result).toEqual(mockDraftResponse);
    });

    it('throws error when draft not found', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ message: 'Draft restaurant not found' }),
      });

      await expect(getDraftRestaurantById('invalid-id')).rejects.toThrow('Draft restaurant not found');
    });
  });

  describe('updateDraftRestaurant', () => {
    it('updates a draft restaurant', async () => {
      const updateData = {
        name: 'Updated Restaurant Name',
        onboardingStep: 2,
      };

      const updatedResponse = {
        ...mockDraftResponse,
        name: 'Updated Restaurant Name',
        onboardingStep: 2,
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => updatedResponse,
      });

      const result = await updateDraftRestaurant('draft-123', updateData);

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/admin/restaurants/drafts/draft-123',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify(updateData),
        })
      );

      expect(result.name).toBe('Updated Restaurant Name');
      expect(result.onboardingStep).toBe(2);
    });

    it('throws error on update failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ message: 'Invalid data' }),
      });

      await expect(updateDraftRestaurant('draft-123', {})).rejects.toThrow('Invalid data');
    });
  });

  describe('deleteDraftRestaurant', () => {
    it('deletes a draft restaurant', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
      });

      await deleteDraftRestaurant('draft-123');

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/admin/restaurants/drafts/draft-123',
        expect.objectContaining({
          method: 'DELETE',
        })
      );
    });

    it('throws error when draft not found', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ message: 'Draft not found' }),
      });

      await expect(deleteDraftRestaurant('invalid-id')).rejects.toThrow('Draft not found');
    });
  });

  describe('activateDraftRestaurant', () => {
    it('activates a draft restaurant', async () => {
      const activatedResponse = {
        ...mockDraftResponse,
        status: 'pending',
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => activatedResponse,
      });

      const result = await activateDraftRestaurant('draft-123');

      expect(mockFetch).toHaveBeenCalledWith(
        '/api/admin/restaurants/drafts/draft-123/activate',
        expect.objectContaining({
          method: 'POST',
        })
      );

      expect(result.status).toBe('pending');
    });

    it('throws error when activation fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ message: 'Restaurant not ready for activation' }),
      });

      await expect(activateDraftRestaurant('draft-123')).rejects.toThrow('Restaurant not ready for activation');
    });
  });
});

