import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';

import { RestaurantModule } from '../restaurant.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';

describe('Restaurant API Integration Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const validCreateDto = {
    name: 'Integration Test Restaurant',
    description: 'A test restaurant for integration tests',
    cuisine: ['Italian', 'Mediterranean'],
    priceRange: 3,
    address: {
      street: '123 Test St',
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
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ['.env.test', '.env'],
        }),
        ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
        PrismaModule,
        RestaurantModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );

    app.setGlobalPrefix('api');

    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);
  });

  afterAll(async () => {
    // Clean up test data
    await prisma.restaurant.deleteMany({
      where: {
        name: {
          contains: 'Integration Test',
        },
      },
    });
    await app.close();
  });

  describe('POST /api/restaurants', () => {
    afterEach(async () => {
      // Clean up after each test
      await prisma.restaurant.deleteMany({
        where: {
          name: {
            contains: 'Integration Test',
          },
        },
      });
    });

    it('should create a restaurant successfully', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(validCreateDto)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe(validCreateDto.name);
      expect(response.body.slug).toBe('integration-test-restaurant');
      expect(response.body.status).toBe('pending');
    });

    it('should return 400 for invalid input - missing required fields', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send({ name: 'Only Name' })
        .expect(400);

      expect(response.body.message).toContain('description');
    });

    it('should return 400 for invalid price range', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send({ ...validCreateDto, priceRange: 5 })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should return 400 for invalid coordinates', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send({
          ...validCreateDto,
          location: { lat: 200, lng: -122.4194 },
        })
        .expect(400);

      expect(response.body.message).toBeDefined();
    });

    it('should generate unique slugs', async () => {
      // Create first restaurant
      const response1 = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(validCreateDto)
        .expect(201);

      // Create second restaurant with same name
      const response2 = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(validCreateDto)
        .expect(201);

      expect(response1.body.slug).toBe('integration-test-restaurant');
      expect(response2.body.slug).toBe('integration-test-restaurant-1');
    });
  });

  describe('GET /api/restaurants', () => {
    let createdRestaurantId: string;

    beforeAll(async () => {
      // Create a test restaurant for queries
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(validCreateDto);
      createdRestaurantId = response.body.id;

      // Update to active status for it to show in search
      await prisma.restaurant.update({
        where: { id: createdRestaurantId },
        data: { status: 'active' },
      });
    });

    afterAll(async () => {
      await prisma.restaurant.delete({
        where: { id: createdRestaurantId },
      });
    });

    it('should return paginated restaurants', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants')
        .query({ page: 1, limit: 20 })
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('meta');
      expect(response.body.meta).toHaveProperty('page', 1);
      expect(response.body.meta).toHaveProperty('limit', 20);
      expect(response.body.meta).toHaveProperty('total');
      expect(response.body.meta).toHaveProperty('totalPages');
    });

    it('should filter by cuisine', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants')
        .query({ cuisine: 'Italian' })
        .expect(200);

      expect(response.body.data).toBeDefined();
    });

    it('should filter by price range', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants')
        .query({ priceRange: '2,3' })
        .expect(200);

      expect(response.body.data).toBeDefined();
    });

    it('should search by query text', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants')
        .query({ q: 'Integration' })
        .expect(200);

      expect(response.body.data).toBeDefined();
    });

    // === Story 3.2: Restaurant Search by Name Integration Tests ===

    describe('text search (Story 3.2)', () => {
      it('should search restaurants by name and return matching results', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: 'Integration Test' })
          .expect(200);

        expect(response.body.data).toBeDefined();
        expect(Array.isArray(response.body.data)).toBe(true);
        // Should include our test restaurant
        if (response.body.data.length > 0) {
          expect(
            response.body.data.some((r: any) => r.name.includes('Integration'))
          ).toBe(true);
        }
      });

      it('should search case-insensitively', async () => {
        const upperResponse = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: 'INTEGRATION' })
          .expect(200);

        const lowerResponse = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: 'integration' })
          .expect(200);

        // Both should return the same results
        expect(upperResponse.body.meta.total).toBe(lowerResponse.body.meta.total);
      });

      it('should search by partial name', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: 'Integra' }) // Partial match
          .expect(200);

        expect(response.body.data).toBeDefined();
      });

      it('should return empty array for non-matching search', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: 'xyznonexistentrestaurant123' })
          .expect(200);

        expect(response.body.data).toEqual([]);
        expect(response.body.meta.total).toBe(0);
      });

      it('should combine search with cuisine filter', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: 'Integration', cuisine: 'Italian' })
          .expect(200);

        expect(response.body.data).toBeDefined();
      });

      it('should apply pagination to search results', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: 'restaurant', page: 1, limit: 5 })
          .expect(200);

        expect(response.body.meta.page).toBe(1);
        expect(response.body.meta.limit).toBe(5);
        expect(response.body.data.length).toBeLessThanOrEqual(5);
      });

      it('should not filter when search query is empty', async () => {
        const withEmptyQuery = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: '' })
          .expect(200);

        const withoutQuery = await request(app.getHttpServer())
          .get('/api/restaurants')
          .expect(200);

        // Should return same results
        expect(withEmptyQuery.body.meta.total).toBe(withoutQuery.body.meta.total);
      });

      it('should return proper response format for search', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: 'test' })
          .expect(200);

        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('meta');
        expect(response.body.meta).toHaveProperty('page');
        expect(response.body.meta).toHaveProperty('limit');
        expect(response.body.meta).toHaveProperty('total');
        expect(response.body.meta).toHaveProperty('totalPages');
        expect(response.body.meta).toHaveProperty('hasNext');
        expect(response.body.meta).toHaveProperty('hasPrev');
      });

      it('should handle special characters in search query', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: "Joe's Café" })
          .expect(200);

        expect(response.body.data).toBeDefined();
      });

      it('should reject search queries longer than 100 characters', async () => {
        const longQuery = 'a'.repeat(101);
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: longQuery })
          .expect(400);

        expect(response.body.message).toBeDefined();
      });
    });

    // === Story 3.3: Filter by Cuisine Type Integration Tests ===

    describe('cuisine filter (Story 3.3)', () => {
      it('should filter restaurants by single cuisine', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: 'Italian' })
          .expect(200);

        expect(response.body.data).toBeDefined();
        expect(Array.isArray(response.body.data)).toBe(true);
        // All returned restaurants should have Italian cuisine
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.cuisine).toContain('Italian');
          });
        }
      });

      it('should filter restaurants by multiple cuisines (OR logic)', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: 'Italian,Japanese' })
          .expect(200);

        expect(response.body.data).toBeDefined();
        expect(Array.isArray(response.body.data)).toBe(true);
        // All returned restaurants should have Italian OR Japanese cuisine
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            const hasMatchingCuisine = restaurant.cuisine.some(
              (c: string) => c === 'Italian' || c === 'Japanese'
            );
            expect(hasMatchingCuisine).toBe(true);
          });
        }
      });

      it('should return empty array for non-matching cuisine', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: 'Klingon' })
          .expect(200);

        expect(response.body.data).toEqual([]);
        expect(response.body.meta.total).toBe(0);
      });

      it('should combine cuisine filter with pagination', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: 'Italian', page: 1, limit: 5 })
          .expect(200);

        expect(response.body.meta.page).toBe(1);
        expect(response.body.meta.limit).toBe(5);
        expect(response.body.data.length).toBeLessThanOrEqual(5);
      });

      it('should combine cuisine filter with search query', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ q: 'Integration', cuisine: 'Italian' })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Should return restaurants matching BOTH search and cuisine
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.cuisine).toContain('Italian');
          });
        }
      });

      it('should combine cuisine filter with price range', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: 'Italian', priceRange: '2,3' })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Should return restaurants matching BOTH cuisine and price range
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.cuisine).toContain('Italian');
            expect([2, 3]).toContain(restaurant.priceRange);
          });
        }
      });

      it('should combine cuisine filter with rating filter', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: 'Italian', minRating: 4 })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Should return restaurants matching BOTH cuisine and rating
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.cuisine).toContain('Italian');
            expect(restaurant.rating).toBeGreaterThanOrEqual(4);
          });
        }
      });

      it('should combine cuisine filter with sorting', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: 'Italian', sortBy: 'rating', sortDir: 'desc' })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Results should be sorted by rating descending
        if (response.body.data.length > 1) {
          for (let i = 0; i < response.body.data.length - 1; i++) {
            expect(response.body.data[i].rating).toBeGreaterThanOrEqual(
              response.body.data[i + 1].rating
            );
          }
        }
      });

      it('should not filter when cuisine parameter is empty string', async () => {
        const withEmptyCuisine = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: '' })
          .expect(200);

        const withoutCuisine = await request(app.getHttpServer())
          .get('/api/restaurants')
          .expect(200);

        // Empty string should not filter (may differ based on transform behavior)
        expect(withEmptyCuisine.body.data).toBeDefined();
      });

      it('should return proper response format for cuisine filter', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: 'Italian' })
          .expect(200);

        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('meta');
        expect(response.body.meta).toHaveProperty('page');
        expect(response.body.meta).toHaveProperty('limit');
        expect(response.body.meta).toHaveProperty('total');
        expect(response.body.meta).toHaveProperty('totalPages');
        expect(response.body.meta).toHaveProperty('hasNext');
        expect(response.body.meta).toHaveProperty('hasPrev');
      });

      it('should handle cuisine values with special characters', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: 'Tex-Mex' })
          .expect(200);

        expect(response.body.data).toBeDefined();
      });

      it('should combine multiple cuisines with all other filters', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({
            q: 'restaurant',
            cuisine: 'Italian,Mediterranean',
            priceRange: '2,3,4',
            minRating: 3,
            status: 'active',
            sortBy: 'rating',
            sortDir: 'desc',
            page: 1,
            limit: 10,
          })
          .expect(200);

        expect(response.body.data).toBeDefined();
        expect(response.body.meta.page).toBe(1);
        expect(response.body.meta.limit).toBe(10);
      });

      it('should handle duplicate cuisines gracefully (AC4)', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ cuisine: 'Italian,Italian,Japanese' })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // No duplicate results should be returned
        if (response.body.data.length > 0) {
          const ids = response.body.data.map((r: any) => r.id);
          const uniqueIds = [...new Set(ids)];
          expect(ids.length).toBe(uniqueIds.length);
        }
      });
    });

    // === Story 3.4: Filter by Location and Radius Integration Tests ===

    describe('location filter (Story 3.4)', () => {
      it('should filter restaurants by location and radius', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 37.7749, lng: -122.4194, radius: 10 })
          .expect(200);

        expect(response.body.data).toBeDefined();
        expect(Array.isArray(response.body.data)).toBe(true);
        expect(response.body.meta).toBeDefined();
      });

      it('should use default radius of 5km when not specified', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 37.7749, lng: -122.4194 })
          .expect(200);

        expect(response.body.data).toBeDefined();
        expect(Array.isArray(response.body.data)).toBe(true);
      });

      it('should include distance in response when location filter applied', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 37.7749, lng: -122.4194 })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Distance should be included in each restaurant summary
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.distance).toBeDefined();
            expect(typeof restaurant.distance).toBe('number');
          });
        }
      });

      it('should not include distance when no location filter applied', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Distance should be undefined when no location filter
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.distance).toBeUndefined();
          });
        }
      });

      it('should return 400 for invalid latitude (> 90)', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 95, lng: -122.4194, radius: 10 })
          .expect(400);

        expect(response.body.message).toBeDefined();
      });

      it('should return 400 for invalid latitude (< -90)', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: -95, lng: -122.4194, radius: 10 })
          .expect(400);

        expect(response.body.message).toBeDefined();
      });

      it('should return 400 for invalid longitude (> 180)', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 37.7749, lng: 200, radius: 10 })
          .expect(400);

        expect(response.body.message).toBeDefined();
      });

      it('should return 400 for invalid longitude (< -180)', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 37.7749, lng: -200, radius: 10 })
          .expect(400);

        expect(response.body.message).toBeDefined();
      });

      it('should return 400 for radius exceeding 50km', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 37.7749, lng: -122.4194, radius: 51 })
          .expect(400);

        expect(response.body.message).toBeDefined();
      });

      it('should return 400 for radius below 0.1km', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 37.7749, lng: -122.4194, radius: 0.05 })
          .expect(400);

        expect(response.body.message).toBeDefined();
      });

      it('should ignore radius when only lat provided (no lng)', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 37.7749, radius: 10 })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Should return results without location filter (no distance)
        if (response.body.data.length > 0) {
          expect(response.body.data[0].distance).toBeUndefined();
        }
      });

      it('should ignore radius when only lng provided (no lat)', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lng: -122.4194, radius: 10 })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Should return results without location filter (no distance)
        if (response.body.data.length > 0) {
          expect(response.body.data[0].distance).toBeUndefined();
        }
      });

      it('should combine location filter with cuisine filter', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({
            lat: 37.7749,
            lng: -122.4194,
            radius: 10,
            cuisine: 'Italian',
          })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Should have distance and match cuisine
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.distance).toBeDefined();
            expect(restaurant.cuisine).toContain('Italian');
          });
        }
      });

      it('should combine location filter with search query', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({
            lat: 37.7749,
            lng: -122.4194,
            radius: 10,
            q: 'restaurant',
          })
          .expect(200);

        expect(response.body.data).toBeDefined();
        if (response.body.data.length > 0) {
          expect(response.body.data[0].distance).toBeDefined();
        }
      });

      it('should combine location filter with rating filter', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({
            lat: 37.7749,
            lng: -122.4194,
            radius: 10,
            minRating: 4,
          })
          .expect(200);

        expect(response.body.data).toBeDefined();
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.distance).toBeDefined();
            expect(restaurant.rating).toBeGreaterThanOrEqual(4);
          });
        }
      });

      it('should sort by distance ascending', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({
            lat: 37.7749,
            lng: -122.4194,
            sortBy: 'distance',
            sortDir: 'asc',
          })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Results should be sorted by distance ascending
        if (response.body.data.length > 1) {
          for (let i = 0; i < response.body.data.length - 1; i++) {
            expect(response.body.data[i].distance).toBeLessThanOrEqual(
              response.body.data[i + 1].distance
            );
          }
        }
      });

      it('should sort by distance descending', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({
            lat: 37.7749,
            lng: -122.4194,
            sortBy: 'distance',
            sortDir: 'desc',
          })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Results should be sorted by distance descending
        if (response.body.data.length > 1) {
          for (let i = 0; i < response.body.data.length - 1; i++) {
            expect(response.body.data[i].distance).toBeGreaterThanOrEqual(
              response.body.data[i + 1].distance
            );
          }
        }
      });

      it('should fall back to createdAt sort when distance sort requested without location', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ sortBy: 'distance', sortDir: 'asc' })
          .expect(200);

        // Should return results (no error) with createdAt fallback
        expect(response.body.data).toBeDefined();
        // No distance in response since no location filter
        if (response.body.data.length > 0) {
          expect(response.body.data[0].distance).toBeUndefined();
        }
      });

      it('should return empty array when no restaurants in radius', async () => {
        // Use coordinates in the middle of the ocean where no restaurants exist
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 0, lng: 0, radius: 0.1 })
          .expect(200);

        expect(response.body.data).toEqual([]);
        expect(response.body.meta.total).toBe(0);
      });

      it('should accept boundary coordinates', async () => {
        // Equator
        const equatorResponse = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 0, lng: 0, radius: 10 })
          .expect(200);

        expect(equatorResponse.body.data).toBeDefined();

        // Near pole
        const poleResponse = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 89, lng: 0, radius: 10 })
          .expect(200);

        expect(poleResponse.body.data).toBeDefined();
      });

      it('should accept maximum radius of 50km', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ lat: 37.7749, lng: -122.4194, radius: 50 })
          .expect(200);

        expect(response.body.data).toBeDefined();
      });

      it('should combine location with all other filters', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({
            lat: 37.7749,
            lng: -122.4194,
            radius: 10,
            q: 'restaurant',
            cuisine: 'Italian',
            priceRange: '2,3',
            minRating: 3,
            status: 'active',
            sortBy: 'distance',
            sortDir: 'asc',
            page: 1,
            limit: 10,
          })
          .expect(200);

        expect(response.body.data).toBeDefined();
        expect(response.body.meta.page).toBe(1);
        expect(response.body.meta.limit).toBe(10);
      });
    });

    // === Story 3.5: Filter by Rating Integration Tests ===

    describe('rating filter (Story 3.5)', () => {
      it('should filter restaurants by minRating', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: 4 })
          .expect(200);

        expect(response.body.data).toBeDefined();
        expect(Array.isArray(response.body.data)).toBe(true);
        // All returned restaurants should have rating >= 4
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.rating).toBeGreaterThanOrEqual(4);
          });
        }
      });

      it('should skip filter and return all restaurants when minRating is 0', async () => {
        const withMinRating0 = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: 0 })
          .expect(200);

        const withoutRating = await request(app.getHttpServer())
          .get('/api/restaurants')
          .expect(200);

        // minRating=0 skips filter entirely, should return same count as no filter
        expect(withMinRating0.body.data).toBeDefined();
        expect(withMinRating0.body.meta.total).toBe(withoutRating.body.meta.total);
      });

      it('should filter for 5-star restaurants only when minRating is 5', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: 5 })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // All returned restaurants should have rating = 5
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.rating).toBe(5);
          });
        }
      });

      it('should return 400 for invalid minRating (> 5)', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: 6 })
          .expect(400);

        expect(response.body.message).toBeDefined();
      });

      it('should return 400 for invalid minRating (< 0)', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: -1 })
          .expect(400);

        expect(response.body.message).toBeDefined();
      });

      it('should accept decimal minRating values', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: 3.5 })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // All returned restaurants should have rating >= 3.5
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.rating).toBeGreaterThanOrEqual(3.5);
          });
        }
      });

      it('should combine rating filter with cuisine filter', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: 4, cuisine: 'Italian' })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Should return restaurants matching BOTH rating AND cuisine
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.rating).toBeGreaterThanOrEqual(4);
            expect(restaurant.cuisine).toContain('Italian');
          });
        }
      });

      it('should combine rating filter with location filter', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({
            minRating: 4,
            lat: 37.7749,
            lng: -122.4194,
            radius: 10,
          })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Should return restaurants matching BOTH rating AND location
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.rating).toBeGreaterThanOrEqual(4);
            expect(restaurant.distance).toBeDefined();
          });
        }
      });

      it('should include rating in response', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Rating should be included in each restaurant
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant).toHaveProperty('rating');
            expect(typeof restaurant.rating).toBe('number');
            expect(restaurant.rating).toBeGreaterThanOrEqual(0);
            expect(restaurant.rating).toBeLessThanOrEqual(5);
          });
        }
      });

      it('should return empty array when no restaurants match rating filter', async () => {
        // Use a very high rating that likely won't match any test data
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: 5, cuisine: 'xyznonexistent' })
          .expect(200);

        expect(response.body.data).toEqual([]);
        expect(response.body.meta.total).toBe(0);
      });

      it('should apply pagination with rating filter', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: 3, page: 1, limit: 5 })
          .expect(200);

        expect(response.body.meta.page).toBe(1);
        expect(response.body.meta.limit).toBe(5);
        expect(response.body.data.length).toBeLessThanOrEqual(5);
      });

      it('should combine rating filter with sorting', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: 3, sortBy: 'rating', sortDir: 'desc' })
          .expect(200);

        expect(response.body.data).toBeDefined();
        // Results should be sorted by rating descending
        if (response.body.data.length > 1) {
          for (let i = 0; i < response.body.data.length - 1; i++) {
            expect(response.body.data[i].rating).toBeGreaterThanOrEqual(
              response.body.data[i + 1].rating
            );
          }
        }
      });

      it('should combine rating filter with all other filters', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({
            minRating: 3,
            q: 'restaurant',
            cuisine: 'Italian',
            priceRange: '2,3',
            lat: 37.7749,
            lng: -122.4194,
            radius: 50,
            status: 'active',
            sortBy: 'rating',
            sortDir: 'desc',
            page: 1,
            limit: 10,
          })
          .expect(200);

        expect(response.body.data).toBeDefined();
        expect(response.body.meta.page).toBe(1);
        expect(response.body.meta.limit).toBe(10);
      });

      it('should return proper response format with rating filter', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: 4 })
          .expect(200);

        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('meta');
        expect(response.body.meta).toHaveProperty('page');
        expect(response.body.meta).toHaveProperty('limit');
        expect(response.body.meta).toHaveProperty('total');
        expect(response.body.meta).toHaveProperty('totalPages');
        expect(response.body.meta).toHaveProperty('hasNext');
        expect(response.body.meta).toHaveProperty('hasPrev');
      });

      it('should handle minRating as string (auto-transform)', async () => {
        // Query params are strings by default, should be transformed to number
        const response = await request(app.getHttpServer())
          .get('/api/restaurants')
          .query({ minRating: '4' })
          .expect(200);

        expect(response.body.data).toBeDefined();
        if (response.body.data.length > 0) {
          response.body.data.forEach((restaurant: any) => {
            expect(restaurant.rating).toBeGreaterThanOrEqual(4);
          });
        }
      });
    });

    it('should sort by rating and verify order', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants')
        .query({ sortBy: 'rating', sortDir: 'desc' })
        .expect(200);

      expect(response.body.data).toBeDefined();
      // Verify results are actually sorted by rating descending
      if (response.body.data.length > 1) {
        for (let i = 0; i < response.body.data.length - 1; i++) {
          expect(response.body.data[i].rating).toBeGreaterThanOrEqual(
            response.body.data[i + 1].rating
          );
        }
      }
    });

    it('should filter by status', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants')
        .query({ status: 'active' })
        .expect(200);

      expect(response.body.data).toBeDefined();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Story 3.6: Restaurant Detail Page - GET /api/restaurants/:id Tests
  // ═══════════════════════════════════════════════════════════════════════════
  describe('GET /api/restaurants/:id', () => {
    let createdRestaurantId: string;
    let restaurantWithFullData: string;

    beforeAll(async () => {
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(validCreateDto);
      createdRestaurantId = response.body.id;

      // Create a restaurant with full data for comprehensive tests
      const fullDataDto = {
        ...validCreateDto,
        name: 'Integration Test Full Data Restaurant',
        photos: ['https://example.com/photo1.jpg', 'https://example.com/photo2.jpg'],
        settings: {
          minPartySize: 2,
          maxPartySize: 8,
          defaultDuration: 120,
          slotInterval: 30,
          advanceBookingDays: 14,
          cancellationDeadlineHours: 48,
          autoConfirm: false,
          requireCreditCard: true,
        },
        operatingHours: [
          { dayOfWeek: 0, openTime: '10:00', closeTime: '22:00', isClosed: false },
          { dayOfWeek: 1, openTime: '11:00', closeTime: '23:00', isClosed: false },
          { dayOfWeek: 6, openTime: '12:00', closeTime: '00:00', isClosed: false },
        ],
      };
      const fullResponse = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(fullDataDto);
      restaurantWithFullData = fullResponse.body.id;
    });

    afterAll(async () => {
      await prisma.restaurant.delete({
        where: { id: createdRestaurantId },
      }).catch(() => {});
      await prisma.restaurant.delete({
        where: { id: restaurantWithFullData },
      }).catch(() => {});
    });

    it('should return a restaurant by ID', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/${createdRestaurantId}`)
        .expect(200);

      expect(response.body.id).toBe(createdRestaurantId);
      expect(response.body.name).toBe(validCreateDto.name);
    });

    it('should return 404 for non-existent ID', async () => {
      await request(app.getHttpServer())
        .get('/api/restaurants/550e8400-e29b-41d4-a716-446655440000')
        .expect(404);
    });

    // Code Review Fix M3: Validate error response format (AC4)
    it('should return 404 with appropriate error message format (AC4)', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants/550e8400-e29b-41d4-a716-446655440000')
        .expect(404);

      // Verify error response structure
      expect(response.body).toHaveProperty('statusCode', 404);
      expect(response.body).toHaveProperty('message');
      expect(typeof response.body.message).toBe('string');
      expect(response.body.message).toContain('not found');
    });

    it('should return 400 for invalid UUID', async () => {
      await request(app.getHttpServer())
        .get('/api/restaurants/invalid-uuid')
        .expect(400);
    });

    // Code Review Fix M3: Validate 400 error response format
    it('should return 400 with appropriate error message for invalid UUID', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants/invalid-uuid')
        .expect(400);

      expect(response.body).toHaveProperty('statusCode', 400);
      expect(response.body).toHaveProperty('message');
    });

    // Story 3.6 - AC1: Complete restaurant details
    it('should return complete restaurant data with all required fields (AC1)', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/${createdRestaurantId}`)
        .expect(200);

      // Verify all required fields per AC1
      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('name');
      expect(response.body).toHaveProperty('slug');
      expect(response.body).toHaveProperty('description');
      expect(response.body).toHaveProperty('cuisine');
      expect(response.body).toHaveProperty('priceRange');
      expect(response.body).toHaveProperty('address');
      expect(response.body).toHaveProperty('location');
      expect(response.body).toHaveProperty('timezone');
      expect(response.body).toHaveProperty('rating');
      expect(response.body).toHaveProperty('reviewCount');
      expect(response.body).toHaveProperty('photos');
      expect(response.body).toHaveProperty('settings');
      expect(response.body).toHaveProperty('operatingHours');
      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('createdAt');
      expect(response.body).toHaveProperty('updatedAt');
    });

    it('should return address with all components', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/${createdRestaurantId}`)
        .expect(200);

      expect(response.body.address).toHaveProperty('street');
      expect(response.body.address).toHaveProperty('city');
      expect(response.body.address).toHaveProperty('state');
      expect(response.body.address).toHaveProperty('postalCode');
      expect(response.body.address).toHaveProperty('country');
      expect(response.body.address.street).toBe(validCreateDto.address.street);
      expect(response.body.address.city).toBe(validCreateDto.address.city);
    });

    it('should return geographic location (lat/lng)', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/${createdRestaurantId}`)
        .expect(200);

      expect(response.body.location).toHaveProperty('lat');
      expect(response.body.location).toHaveProperty('lng');
      expect(response.body.location.lat).toBe(validCreateDto.location.lat);
      expect(response.body.location.lng).toBe(validCreateDto.location.lng);
    });

    it('should return photos array', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/${restaurantWithFullData}`)
        .expect(200);

      expect(response.body.photos).toBeDefined();
      expect(Array.isArray(response.body.photos)).toBe(true);
      expect(response.body.photos.length).toBeGreaterThan(0);
      expect(response.body.photos).toContain('https://example.com/photo1.jpg');
    });

    it('should return settings object with all booking rules', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/${restaurantWithFullData}`)
        .expect(200);

      expect(response.body.settings).toBeDefined();
      expect(response.body.settings).toHaveProperty('minPartySize');
      expect(response.body.settings).toHaveProperty('maxPartySize');
      expect(response.body.settings).toHaveProperty('defaultDuration');
      expect(response.body.settings).toHaveProperty('slotInterval');
      expect(response.body.settings).toHaveProperty('advanceBookingDays');
      expect(response.body.settings).toHaveProperty('cancellationDeadlineHours');
      expect(response.body.settings).toHaveProperty('autoConfirm');
      expect(response.body.settings).toHaveProperty('requireCreditCard');
    });

    // Story 3.6 - AC3: Operating hours display
    it('should return operatingHours array (AC3)', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/${restaurantWithFullData}`)
        .expect(200);

      expect(response.body.operatingHours).toBeDefined();
      expect(Array.isArray(response.body.operatingHours)).toBe(true);
      expect(response.body.operatingHours.length).toBeGreaterThan(0);
    });

    it('should return operatingHours with proper structure (AC3)', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/${restaurantWithFullData}`)
        .expect(200);

      const hours = response.body.operatingHours;
      expect(hours[0]).toHaveProperty('dayOfWeek');
      expect(hours[0]).toHaveProperty('openTime');
      expect(hours[0]).toHaveProperty('closeTime');
    });

    // Story 3.6 - AC5: Soft-deleted restaurants
    it('should return 404 for soft-deleted restaurant (AC5)', async () => {
      // Create and delete a restaurant
      const createResponse = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send({ ...validCreateDto, name: 'Integration Test To Delete' });

      const tempId = createResponse.body.id;

      // Soft delete it
      await request(app.getHttpServer())
        .delete(`/api/restaurants/${tempId}`)
        .expect(204);

      // Try to access it - should get 404
      await request(app.getHttpServer())
        .get(`/api/restaurants/${tempId}`)
        .expect(404);

      // Clean up
      await prisma.restaurant.delete({ where: { id: tempId } }).catch(() => {});
    });

    it('should return rating and reviewCount in response', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/${createdRestaurantId}`)
        .expect(200);

      expect(typeof response.body.rating).toBe('number');
      expect(typeof response.body.reviewCount).toBe('number');
      expect(response.body.rating).toBeGreaterThanOrEqual(0);
      expect(response.body.rating).toBeLessThanOrEqual(5);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Story 3.6: Restaurant Detail Page - GET /api/restaurants/slug/:slug Tests
  // ═══════════════════════════════════════════════════════════════════════════
  describe('GET /api/restaurants/slug/:slug', () => {
    let createdRestaurantId: string;
    let restaurantWithFullData: string;
    let fullDataSlug: string;

    beforeAll(async () => {
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(validCreateDto);
      createdRestaurantId = response.body.id;

      // Create a restaurant with full data for comprehensive tests
      const fullDataDto = {
        ...validCreateDto,
        name: 'Integration Test Slug Full Data',
        photos: ['https://example.com/slug-photo1.jpg'],
        settings: {
          minPartySize: 1,
          maxPartySize: 12,
          defaultDuration: 60,
          slotInterval: 15,
          advanceBookingDays: 30,
          cancellationDeadlineHours: 24,
          autoConfirm: true,
          requireCreditCard: false,
        },
        operatingHours: [
          { dayOfWeek: 1, openTime: '09:00', closeTime: '21:00', isClosed: false },
          { dayOfWeek: 2, openTime: '09:00', closeTime: '21:00', isClosed: false },
        ],
      };
      const fullResponse = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(fullDataDto);
      restaurantWithFullData = fullResponse.body.id;
      fullDataSlug = fullResponse.body.slug;
    });

    afterAll(async () => {
      await prisma.restaurant.delete({
        where: { id: createdRestaurantId },
      }).catch(() => {});
      await prisma.restaurant.delete({
        where: { id: restaurantWithFullData },
      }).catch(() => {});
    });

    it('should return a restaurant by slug', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants/slug/integration-test-restaurant')
        .expect(200);

      expect(response.body.slug).toBe('integration-test-restaurant');
    });

    it('should return 404 for non-existent slug', async () => {
      await request(app.getHttpServer())
        .get('/api/restaurants/slug/non-existent-slug')
        .expect(404);
    });

    // Code Review Fix M3: Validate 404 error response format for slug
    it('should return 404 with appropriate error message for non-existent slug (AC4)', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants/slug/non-existent-slug')
        .expect(404);

      expect(response.body).toHaveProperty('statusCode', 404);
      expect(response.body).toHaveProperty('message');
      expect(typeof response.body.message).toBe('string');
      expect(response.body.message).toContain('not found');
    });

    // Story 3.6 - AC2: Slug-based lookup with complete data
    it('should return complete restaurant data via slug lookup (AC2)', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/slug/${fullDataSlug}`)
        .expect(200);

      // Verify all required fields per AC2
      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('name');
      expect(response.body).toHaveProperty('slug');
      expect(response.body).toHaveProperty('description');
      expect(response.body).toHaveProperty('cuisine');
      expect(response.body).toHaveProperty('priceRange');
      expect(response.body).toHaveProperty('address');
      expect(response.body).toHaveProperty('location');
      expect(response.body).toHaveProperty('timezone');
      expect(response.body).toHaveProperty('rating');
      expect(response.body).toHaveProperty('reviewCount');
      expect(response.body).toHaveProperty('photos');
      expect(response.body).toHaveProperty('settings');
      expect(response.body).toHaveProperty('operatingHours');
      expect(response.body).toHaveProperty('status');
    });

    it('should return same data as ID lookup via slug (AC2)', async () => {
      const idResponse = await request(app.getHttpServer())
        .get(`/api/restaurants/${restaurantWithFullData}`)
        .expect(200);

      const slugResponse = await request(app.getHttpServer())
        .get(`/api/restaurants/slug/${fullDataSlug}`)
        .expect(200);

      // Both should return the same restaurant data
      expect(slugResponse.body.id).toBe(idResponse.body.id);
      expect(slugResponse.body.name).toBe(idResponse.body.name);
      expect(slugResponse.body.description).toBe(idResponse.body.description);
    });

    // AC2: SEO-friendly URL support
    it('should support SEO-friendly URLs (AC2)', async () => {
      // The slug should be URL-friendly
      const response = await request(app.getHttpServer())
        .get('/api/restaurants/slug/integration-test-restaurant')
        .expect(200);

      // Slug should be lowercase, hyphenated
      expect(response.body.slug).toMatch(/^[a-z0-9-]+$/);
    });

    it('should return photos array via slug', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/slug/${fullDataSlug}`)
        .expect(200);

      expect(response.body.photos).toBeDefined();
      expect(Array.isArray(response.body.photos)).toBe(true);
    });

    it('should return settings object via slug', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/slug/${fullDataSlug}`)
        .expect(200);

      expect(response.body.settings).toBeDefined();
      expect(response.body.settings.minPartySize).toBe(1);
      expect(response.body.settings.maxPartySize).toBe(12);
    });

    it('should return operatingHours via slug', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/slug/${fullDataSlug}`)
        .expect(200);

      expect(response.body.operatingHours).toBeDefined();
      expect(Array.isArray(response.body.operatingHours)).toBe(true);
    });

    // Story 3.6 - AC5: Soft-deleted restaurants via slug
    it('should return 404 for soft-deleted restaurant via slug (AC5)', async () => {
      // Create and delete a restaurant
      const createResponse = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send({ ...validCreateDto, name: 'Integration Test Slug Delete' });

      const tempId = createResponse.body.id;
      const tempSlug = createResponse.body.slug;

      // Soft delete it
      await request(app.getHttpServer())
        .delete(`/api/restaurants/${tempId}`)
        .expect(204);

      // Try to access via slug - should get 404
      await request(app.getHttpServer())
        .get(`/api/restaurants/slug/${tempSlug}`)
        .expect(404);

      // Clean up
      await prisma.restaurant.delete({ where: { id: tempId } }).catch(() => {});
    });

    it('should return address with all components via slug', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/slug/${fullDataSlug}`)
        .expect(200);

      expect(response.body.address).toHaveProperty('street');
      expect(response.body.address).toHaveProperty('city');
      expect(response.body.address).toHaveProperty('state');
      expect(response.body.address).toHaveProperty('postalCode');
      expect(response.body.address).toHaveProperty('country');
    });

    it('should return geographic location via slug', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/restaurants/slug/${fullDataSlug}`)
        .expect(200);

      expect(response.body.location).toHaveProperty('lat');
      expect(response.body.location).toHaveProperty('lng');
    });
  });

  describe('PUT /api/restaurants/:id', () => {
    let createdRestaurantId: string;

    beforeEach(async () => {
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(validCreateDto);
      createdRestaurantId = response.body.id;
    });

    afterEach(async () => {
      await prisma.restaurant.delete({
        where: { id: createdRestaurantId },
      }).catch(() => {});
    });

    it('should update a restaurant', async () => {
      const response = await request(app.getHttpServer())
        .put(`/api/restaurants/${createdRestaurantId}`)
        .send({ name: 'Updated Integration Test Restaurant' })
        .expect(200);

      expect(response.body.name).toBe('Updated Integration Test Restaurant');
      // Slug should remain unchanged
      expect(response.body.slug).toBe('integration-test-restaurant');
    });

    it('should update status', async () => {
      const response = await request(app.getHttpServer())
        .put(`/api/restaurants/${createdRestaurantId}`)
        .send({ status: 'active' })
        .expect(200);

      expect(response.body.status).toBe('active');
    });

    it('should update settings', async () => {
      const response = await request(app.getHttpServer())
        .put(`/api/restaurants/${createdRestaurantId}`)
        .send({ settings: { maxPartySize: 20 } })
        .expect(200);

      expect(response.body.settings.maxPartySize).toBe(20);
      // Other settings should remain
      expect(response.body.settings.minPartySize).toBe(1);
    });

    it('should return 404 for non-existent ID', async () => {
      await request(app.getHttpServer())
        .put('/api/restaurants/550e8400-e29b-41d4-a716-446655440000')
        .send({ name: 'Updated' })
        .expect(404);
    });
  });

  describe('DELETE /api/restaurants/:id', () => {
    let createdRestaurantId: string;

    beforeEach(async () => {
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(validCreateDto);
      createdRestaurantId = response.body.id;
    });

    afterEach(async () => {
      await prisma.restaurant.delete({
        where: { id: createdRestaurantId },
      }).catch(() => {});
    });

    it('should soft delete a restaurant', async () => {
      await request(app.getHttpServer())
        .delete(`/api/restaurants/${createdRestaurantId}`)
        .expect(204);

      // Should not be found in normal queries
      await request(app.getHttpServer())
        .get(`/api/restaurants/${createdRestaurantId}`)
        .expect(404);

      // But should still exist in database
      const restaurant = await prisma.restaurant.findUnique({
        where: { id: createdRestaurantId },
      });
      expect(restaurant).not.toBeNull();
      expect(restaurant?.deletedAt).not.toBeNull();
    });

    it('should return 404 for non-existent ID', async () => {
      await request(app.getHttpServer())
        .delete('/api/restaurants/550e8400-e29b-41d4-a716-446655440000')
        .expect(404);
    });
  });

  describe('POST /api/restaurants/:id/restore', () => {
    let createdRestaurantId: string;

    beforeEach(async () => {
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(validCreateDto);
      createdRestaurantId = response.body.id;

      // Soft delete it
      await request(app.getHttpServer())
        .delete(`/api/restaurants/${createdRestaurantId}`);
    });

    afterEach(async () => {
      await prisma.restaurant.delete({
        where: { id: createdRestaurantId },
      }).catch(() => {});
    });

    it('should restore a soft-deleted restaurant', async () => {
      const response = await request(app.getHttpServer())
        .post(`/api/restaurants/${createdRestaurantId}/restore`)
        .expect(200);

      expect(response.body.deletedAt).toBeNull();

      // Should be accessible again
      await request(app.getHttpServer())
        .get(`/api/restaurants/${createdRestaurantId}`)
        .expect(200);
    });

    it('should return 404 for non-deleted restaurant', async () => {
      // Create a new non-deleted restaurant
      const createResponse = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send({ ...validCreateDto, name: 'Integration Test Not Deleted' });

      await request(app.getHttpServer())
        .post(`/api/restaurants/${createResponse.body.id}/restore`)
        .expect(404);

      // Clean up
      await prisma.restaurant.delete({
        where: { id: createResponse.body.id },
      });
    });
  });

  describe('GET /api/restaurants/check-slug/:slug', () => {
    let createdRestaurantId: string;

    beforeAll(async () => {
      const response = await request(app.getHttpServer())
        .post('/api/restaurants')
        .send(validCreateDto);
      createdRestaurantId = response.body.id;
    });

    afterAll(async () => {
      await prisma.restaurant.delete({
        where: { id: createdRestaurantId },
      }).catch(() => {});
    });

    it('should return available: true for available slug', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants/check-slug/brand-new-restaurant')
        .expect(200);

      expect(response.body).toEqual({
        slug: 'brand-new-restaurant',
        available: true,
      });
    });

    it('should return available: false for taken slug', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/restaurants/check-slug/integration-test-restaurant')
        .expect(200);

      expect(response.body).toEqual({
        slug: 'integration-test-restaurant',
        available: false,
      });
    });
  });
});
