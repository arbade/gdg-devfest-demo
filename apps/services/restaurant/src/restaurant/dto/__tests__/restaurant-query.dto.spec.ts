import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

import {
  RestaurantQueryDto,
  RestaurantSortField,
  SortDirection,
} from '../restaurant-query.dto';
import { RestaurantStatusEnum } from '../update-restaurant.dto';

describe('RestaurantQueryDto', () => {
  describe('default values', () => {
    it('should have default page value of 1', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {});
      expect(dto.page).toBe(1);
    });

    it('should have default limit value of 20', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {});
      expect(dto.limit).toBe(20);
    });

    it('should have default sortBy value of createdAt', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {});
      expect(dto.sortBy).toBe(RestaurantSortField.CREATED_AT);
    });

    it('should have default sortDir value of desc', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {});
      expect(dto.sortDir).toBe(SortDirection.DESC);
    });
  });

  describe('pagination validation', () => {
    it('should pass with valid pagination', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        page: 1,
        limit: 50,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail when page is less than 1', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        page: 0,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('page');
    });

    it('should fail when limit exceeds 100', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        limit: 150,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('limit');
    });

    it('should fail when limit is less than 1', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        limit: 0,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('limit');
    });
  });

  describe('search query (Story 3.2)', () => {
    it('should accept search query string', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        q: 'italian',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.q).toBe('italian');
    });

    it('should accept empty search query', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        q: '',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept search query with maximum length (100 chars)', async () => {
      const longQuery = 'a'.repeat(100);
      const dto = plainToInstance(RestaurantQueryDto, {
        q: longQuery,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.q).toBe(longQuery);
    });

    it('should fail when search query exceeds 100 characters', async () => {
      const tooLongQuery = 'a'.repeat(101);
      const dto = plainToInstance(RestaurantQueryDto, {
        q: tooLongQuery,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('q');
      expect(errors[0].constraints?.maxLength).toBeDefined();
    });

    it('should trim whitespace from search query', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        q: '  italian  ',
      });
      expect(dto.q).toBe('italian');
    });

    it('should accept search query with special characters', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        q: "Joe's Café & Bar",
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.q).toBe("Joe's Café & Bar");
    });

    it('should accept short search queries (1-2 chars)', async () => {
      const dto1 = plainToInstance(RestaurantQueryDto, { q: 'a' });
      const dto2 = plainToInstance(RestaurantQueryDto, { q: 'ab' });

      const errors1 = await validate(dto1);
      const errors2 = await validate(dto2);

      expect(errors1).toHaveLength(0);
      expect(errors2).toHaveLength(0);
    });

    it('should accept search query with unicode characters', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        q: '寿司 レストラン', // "Sushi restaurant" in Japanese
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should not be required (optional field)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {});
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.q).toBeUndefined();
    });
  });

  describe('cuisine filter (Story 3.3)', () => {
    it('should transform comma-separated string to array', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: 'Italian,Mediterranean',
      });
      expect(dto.cuisine).toEqual(['Italian', 'Mediterranean']);
    });

    it('should accept array directly', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: ['Italian', 'Mediterranean'],
      });
      expect(dto.cuisine).toEqual(['Italian', 'Mediterranean']);
    });

    it('should accept single cuisine value', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: 'Italian',
      });
      expect(dto.cuisine).toEqual(['Italian']);
    });

    it('should accept single cuisine value in array', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: ['Japanese'],
      });
      expect(dto.cuisine).toEqual(['Japanese']);
    });

    it('should preserve case sensitivity in cuisine values', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: 'Italian,italian,ITALIAN',
      });
      expect(dto.cuisine).toEqual(['Italian', 'italian', 'ITALIAN']);
    });

    it('should handle empty string cuisine (transforms to empty array per AC4)', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: '',
      });
      // Empty string should result in empty array so no filter is applied (AC4)
      expect(dto.cuisine).toEqual([]);
    });

    it('should filter out empty values from comma-separated cuisine', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: 'Italian,,Japanese,',
      });
      // Should filter out empty strings between/after commas
      expect(dto.cuisine).toEqual(['Italian', 'Japanese']);
    });

    it('should trim leading/trailing whitespace from cuisine values', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: '  Italian  ,  Japanese  ',
      });
      // Leading/trailing whitespace should be trimmed
      expect(dto.cuisine).toEqual(['Italian', 'Japanese']);
    });

    it('should filter out whitespace-only cuisine values', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: 'Italian,   ,Japanese',
      });
      // Whitespace-only values should be filtered out
      expect(dto.cuisine).toEqual(['Italian', 'Japanese']);
    });

    it('should handle empty array cuisine', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: [],
      });
      expect(dto.cuisine).toEqual([]);
    });

    it('should validate cuisine array contains only strings', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: ['Italian', 'Japanese'],
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept cuisine values with spaces', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: 'New American,Modern European',
      });
      expect(dto.cuisine).toEqual(['New American', 'Modern European']);
    });

    it('should accept cuisine values with special characters', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: "Café Style,Tex-Mex,Thai & Vietnamese",
      });
      expect(dto.cuisine).toEqual(["Café Style", "Tex-Mex", "Thai & Vietnamese"]);
    });

    it('should accept multiple cuisines (multi-select scenario)', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: 'Italian,Japanese,Mexican,Indian,Thai',
      });
      expect(dto.cuisine).toHaveLength(5);
      expect(dto.cuisine).toContain('Italian');
      expect(dto.cuisine).toContain('Japanese');
      expect(dto.cuisine).toContain('Mexican');
      expect(dto.cuisine).toContain('Indian');
      expect(dto.cuisine).toContain('Thai');
    });

    it('should be optional (not required)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {});
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.cuisine).toBeUndefined();
    });

    it('should handle unicode cuisine names', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        cuisine: '日本料理,中華料理,한식',
      });
      expect(dto.cuisine).toEqual(['日本料理', '中華料理', '한식']);
    });
  });

  describe('price range filter', () => {
    it('should transform comma-separated numbers to array', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        priceRange: '2,3',
      });
      expect(dto.priceRange).toEqual([2, 3]);
    });

    it('should accept array of numbers directly', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        priceRange: [2, 3],
      });
      expect(dto.priceRange).toEqual([2, 3]);
    });
  });

  // === Story 3.5: Filter by Rating DTO Validation Tests ===

  describe('rating filter (Story 3.5)', () => {
    it('should accept valid minRating', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 4,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail when minRating is below 0', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: -1,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('minRating');
    });

    it('should fail when minRating is above 5', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 6,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('minRating');
    });

    it('should accept decimal rating', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 4.5,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    // Additional Story 3.5 tests for AC3: Edge Cases

    it('should accept minRating of 0 (no filtering)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 0,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.minRating).toBe(0);
    });

    it('should accept minRating of exactly 5 (5-star only)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 5,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.minRating).toBe(5);
    });

    it('should accept minRating of 3 (common filter option)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 3,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept minRating of 3.5 (common filter option)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 3.5,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept minRating of 4 (common filter option)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 4,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept minRating of 4.5 (common filter option)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 4.5,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail when minRating is greater than 5 (invalid)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 5.1,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('minRating');
    });

    it('should fail when minRating is less than 0 (invalid)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: -0.1,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('minRating');
    });

    it('should accept arbitrary decimal values like 3.7', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 3.7,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.minRating).toBe(3.7);
    });

    it('should accept minRating with many decimal places (e.g., 4.25)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 4.25,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.minRating).toBe(4.25);
    });

    it('should transform string minRating to number', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: '4.5',
      });
      expect(typeof dto.minRating).toBe('number');
      expect(dto.minRating).toBe(4.5);
    });

    it('should be optional (not required)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {});
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.minRating).toBeUndefined();
    });

    it('should combine minRating with other query parameters', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 4,
        cuisine: 'Italian',
        q: 'pizza',
        page: 1,
        limit: 20,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail validation for minRating = 10 (way above max)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: 10,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('minRating');
    });

    it('should fail validation for minRating = -5 (way below min)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        minRating: -5,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('minRating');
    });

    it('should handle minRating at boundary values correctly', async () => {
      // Test exactly at boundaries (0 and 5)
      const dtoMin = plainToInstance(RestaurantQueryDto, { minRating: 0 });
      const dtoMax = plainToInstance(RestaurantQueryDto, { minRating: 5 });

      const errorsMin = await validate(dtoMin);
      const errorsMax = await validate(dtoMax);

      expect(errorsMin).toHaveLength(0);
      expect(errorsMax).toHaveLength(0);
    });
  });

  describe('status filter', () => {
    it('should accept valid status', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        status: RestaurantStatusEnum.ACTIVE,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail with invalid status', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        status: 'invalid-status',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('status');
    });
  });

  // === Story 3.4: Filter by Location and Radius Tests ===

  describe('location filter (Story 3.4)', () => {
    it('should accept valid coordinates', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.7749,
        lng: -122.4194,
        radius: 10,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail when latitude is out of range (> 90)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 95,
        lng: -122.4194,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('lat');
    });

    it('should fail when latitude is out of range (< -90)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: -95,
        lng: -122.4194,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('lat');
    });

    it('should fail when longitude is out of range (> 180)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.7749,
        lng: 200,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('lng');
    });

    it('should fail when longitude is out of range (< -180)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.7749,
        lng: -200,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('lng');
    });

    it('should accept boundary latitude values (-90 and 90)', async () => {
      const dtoMin = plainToInstance(RestaurantQueryDto, { lat: -90, lng: 0 });
      const dtoMax = plainToInstance(RestaurantQueryDto, { lat: 90, lng: 0 });

      const errorsMin = await validate(dtoMin);
      const errorsMax = await validate(dtoMax);

      expect(errorsMin).toHaveLength(0);
      expect(errorsMax).toHaveLength(0);
    });

    it('should accept boundary longitude values (-180 and 180)', async () => {
      const dtoMin = plainToInstance(RestaurantQueryDto, { lat: 0, lng: -180 });
      const dtoMax = plainToInstance(RestaurantQueryDto, { lat: 0, lng: 180 });

      const errorsMin = await validate(dtoMin);
      const errorsMax = await validate(dtoMax);

      expect(errorsMin).toHaveLength(0);
      expect(errorsMax).toHaveLength(0);
    });

    it('should fail when radius is too small (< 0.1km)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.7749,
        lng: -122.4194,
        radius: 0.05,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('radius');
      expect(errors[0].constraints?.min).toContain('at least 0.1km');
    });

    it('should accept minimum radius of 0.1km', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.7749,
        lng: -122.4194,
        radius: 0.1,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail when radius exceeds max (50km per AC4)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.7749,
        lng: -122.4194,
        radius: 51, // 51km exceeds the 50km max
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('radius');
      expect(errors[0].constraints?.max).toContain('must not exceed 50km');
    });

    it('should accept maximum radius of 50km', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.7749,
        lng: -122.4194,
        radius: 50,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should allow lat and lng without radius (default 5km used by service)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.7749,
        lng: -122.4194,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.radius).toBeUndefined(); // Service handles default
    });

    it('should allow radius alone without lat/lng (ignored by service)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        radius: 10,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should allow only lat without lng (service ignores location filter)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.7749,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should allow only lng without lat (service ignores location filter)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lng: -122.4194,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept decimal coordinates', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.774929,
        lng: -122.419416,
        radius: 5.5,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should transform string coordinates to numbers', () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: '37.7749',
        lng: '-122.4194',
        radius: '10',
      });
      expect(typeof dto.lat).toBe('number');
      expect(typeof dto.lng).toBe('number');
      expect(typeof dto.radius).toBe('number');
      expect(dto.lat).toBeCloseTo(37.7749, 4);
      expect(dto.lng).toBeCloseTo(-122.4194, 4);
      expect(dto.radius).toBe(10);
    });

    it('should combine location filter with other filters', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        lat: 37.7749,
        lng: -122.4194,
        radius: 10,
        q: 'pizza',
        cuisine: 'Italian',
        minRating: 4,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });
  });

  describe('sorting', () => {
    it('should accept valid sort field', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        sortBy: RestaurantSortField.RATING,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail with invalid sort field', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        sortBy: 'invalid-field',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('sortBy');
    });

    it('should accept valid sort direction', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        sortDir: SortDirection.ASC,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail with invalid sort direction', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        sortDir: 'invalid',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('sortDir');
    });

    it('should accept all valid sort fields', async () => {
      const fields = [
        RestaurantSortField.NAME,
        RestaurantSortField.RATING,
        RestaurantSortField.PRICE_RANGE,
        RestaurantSortField.REVIEW_COUNT,
        RestaurantSortField.CREATED_AT,
        RestaurantSortField.DISTANCE, // Added in Story 3.4
      ];

      for (const sortBy of fields) {
        const dto = plainToInstance(RestaurantQueryDto, { sortBy });
        const errors = await validate(dto);
        expect(errors).toHaveLength(0);
      }
    });

    it('should accept DISTANCE sort field (Story 3.4)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        sortBy: RestaurantSortField.DISTANCE,
        lat: 37.7749,
        lng: -122.4194,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should allow DISTANCE sort without location (service handles fallback)', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        sortBy: RestaurantSortField.DISTANCE,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });
  });

  describe('city filter', () => {
    it('should accept city string', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        city: 'San Francisco',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.city).toBe('San Francisco');
    });
  });

  describe('combined filters', () => {
    it('should accept multiple filters together', async () => {
      const dto = plainToInstance(RestaurantQueryDto, {
        q: 'pizza',
        cuisine: 'Italian,American',
        priceRange: '2,3',
        minRating: 4,
        status: RestaurantStatusEnum.ACTIVE,
        city: 'San Francisco',
        page: 1,
        limit: 10,
        sortBy: RestaurantSortField.RATING,
        sortDir: SortDirection.DESC,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });
  });
});
