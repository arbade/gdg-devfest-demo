import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import slugify from 'slugify';

import { PrismaService } from '../prisma/prisma.service';
import {
  CreateRestaurantDto,
  UpdateRestaurantDto,
  RestaurantQueryDto,
  RestaurantSortField,
  SortDirection,
  RestaurantStatusEnum,
  AdminRestaurantQueryDto,
  AdminRestaurantSummaryDto,
  AdminPaginatedRestaurantResponseDto,
  CreateDraftRestaurantDto,
  UpdateDraftRestaurantDto,
} from './dto';

/**
 * Default restaurant settings
 */
const DEFAULT_SETTINGS = {
  minPartySize: 1,
  maxPartySize: 10,
  defaultDuration: 90,
  slotInterval: 15,
  advanceBookingDays: 30,
  cancellationDeadlineHours: 24,
  autoConfirm: true,
  requireCreditCard: false,
};

/**
 * Default radius for location-based search (in km)
 */
const DEFAULT_RADIUS_KM = 5;

/**
 * Approximate kilometers per degree of latitude
 * Earth's circumference ≈ 40,075 km / 360° ≈ 111.32 km per degree
 */
const KM_PER_DEGREE_LAT = 111;

/**
 * Minimum cosine value to prevent division by near-zero at poles
 * cos(89.5°) ≈ 0.0087, so 0.01 provides a safe margin
 */
const MIN_COS_LAT = 0.01;

/**
 * Calculate distance between two points using Haversine formula
 * @returns Distance in kilometers
 */
function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371; // Earth's radius in km
  const toRad = (deg: number) => deg * (Math.PI / 180);

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c * 100) / 100; // Round to 2 decimal places
}

/**
 * Restaurant service - handles all restaurant CRUD operations
 */
@Injectable()
export class RestaurantService {
  private readonly logger = new Logger(RestaurantService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Generate a unique slug for a restaurant
   */
  private async generateUniqueSlug(name: string): Promise<string> {
    const baseSlug = slugify(name, { lower: true, strict: true });
    let slug = baseSlug;
    let counter = 1;

    while (await this.prisma.restaurant.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    return slug;
  }

  /**
   * Create a new restaurant
   */
  async create(dto: CreateRestaurantDto) {
    this.logger.log(`Creating restaurant: ${dto.name}`);

    const slug = await this.generateUniqueSlug(dto.name);

    const restaurant = await this.prisma.restaurant.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description,
        cuisine: dto.cuisine,
        priceRange: dto.priceRange,
        address: dto.address as unknown as Prisma.InputJsonValue,
        latitude: dto.location.lat,
        longitude: dto.location.lng,
        timezone: dto.timezone,
        settings: { ...DEFAULT_SETTINGS, ...dto.settings } as unknown as Prisma.InputJsonValue,
        operatingHours: (dto.operatingHours || []) as unknown as Prisma.InputJsonValue,
        status: RestaurantStatusEnum.PENDING,
      },
    });

    this.logger.log(`Restaurant created: ${restaurant.id} (${slug})`);

    return this.mapToResponse(restaurant);
  }

  /**
   * Find all restaurants with filtering, pagination, and sorting
   */
  async findAll(query: RestaurantQueryDto) {
    const {
      q,
      cuisine,
      priceRange,
      minRating,
      status,
      city,
      lat,
      lng,
      radius,
      page = 1,
      limit = 20,
      sortBy = RestaurantSortField.CREATED_AT,
      sortDir = SortDirection.DESC,
    } = query;

    // Build where clause
    const where: Prisma.RestaurantWhereInput = {
      deletedAt: null, // Exclude soft-deleted
    };

    // Text search
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    // Cuisine filter
    if (cuisine && cuisine.length > 0) {
      where.cuisine = { hasSome: cuisine };
    }

    // Price range filter
    if (priceRange && priceRange.length > 0) {
      where.priceRange = { in: priceRange };
    }

    // Rating filter (skip when minRating=0 as it matches all restaurants)
    if (minRating !== undefined && minRating > 0) {
      where.rating = { gte: minRating };
    }

    // Status filter
    if (status) {
      where.status = status;
    }

    // City filter (JSON query)
    if (city) {
      where.address = {
        path: ['city'],
        string_contains: city,
      };
    }

    // Location-based search with default radius
    const effectiveRadius = lat !== undefined && lng !== undefined
      ? (radius ?? DEFAULT_RADIUS_KM)
      : undefined;
    const isLocationSearch = lat !== undefined && lng !== undefined;

    if (isLocationSearch && effectiveRadius !== undefined) {
      // Approximate bounding box using latitude/longitude deltas
      const latDelta = effectiveRadius / KM_PER_DEGREE_LAT;

      // Calculate longitude delta with pole protection
      // At poles, cos(lat) approaches 0, causing division issues
      const cosLat = Math.cos((lat * Math.PI) / 180);
      const safeCosLat = Math.max(cosLat, MIN_COS_LAT);
      const lngDelta = effectiveRadius / (KM_PER_DEGREE_LAT * safeCosLat);

      where.latitude = {
        gte: lat - latDelta,
        lte: lat + latDelta,
      };
      where.longitude = {
        gte: lng - lngDelta,
        lte: lng + lngDelta,
      };
    }

    // Build orderBy (DISTANCE sorting is handled post-query)
    const orderBy: Prisma.RestaurantOrderByWithRelationInput = {};
    const sortFieldMap: Record<RestaurantSortField, keyof Prisma.RestaurantOrderByWithRelationInput | null> = {
      [RestaurantSortField.NAME]: 'name',
      [RestaurantSortField.RATING]: 'rating',
      [RestaurantSortField.PRICE_RANGE]: 'priceRange',
      [RestaurantSortField.REVIEW_COUNT]: 'reviewCount',
      [RestaurantSortField.CREATED_AT]: 'createdAt',
      [RestaurantSortField.DISTANCE]: null, // Handled post-query
    };

    // Only apply DB sorting if not sorting by distance
    if (sortBy !== RestaurantSortField.DISTANCE && sortFieldMap[sortBy]) {
      orderBy[sortFieldMap[sortBy]!] = sortDir;
    } else if (sortBy === RestaurantSortField.DISTANCE && !isLocationSearch) {
      // Fall back to createdAt when sorting by distance without location filter
      orderBy.createdAt = sortDir;
    } else if (sortBy !== RestaurantSortField.DISTANCE) {
      // Default sort if no valid sort field
      orderBy.createdAt = sortDir;
    }
    // Note: When sortBy === DISTANCE and isLocationSearch is true, orderBy is empty
    // because sorting is done post-query after distance calculation

    // Execute query with pagination
    const skip = (page - 1) * limit;

    const [restaurants, total] = await Promise.all([
      this.prisma.restaurant.findMany({
        where,
        orderBy: Object.keys(orderBy).length > 0 ? orderBy : undefined,
        skip,
        take: limit,
      }),
      this.prisma.restaurant.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    // Map to summary with optional distance calculation
    let results = restaurants.map((r) =>
      this.mapToSummary(r, isLocationSearch ? { lat: lat!, lng: lng! } : undefined),
    );

    // Sort by distance if requested and location search is active
    if (sortBy === RestaurantSortField.DISTANCE && isLocationSearch) {
      results = results.sort((a, b) => {
        const distA = a.distance ?? Infinity;
        const distB = b.distance ?? Infinity;
        return sortDir === SortDirection.ASC ? distA - distB : distB - distA;
      });
    }

    return {
      data: results,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  /**
   * Admin restaurant list with enhanced data including reservation counts
   */
  async findAllAdmin(query: AdminRestaurantQueryDto): Promise<AdminPaginatedRestaurantResponseDto> {
    const {
      q,
      cuisine,
      status,
      city,
      page = 1,
      limit = 50,
      sortBy = RestaurantSortField.CREATED_AT,
      sortDir = SortDirection.DESC,
    } = query;

    // Build where clause
    const where: Prisma.RestaurantWhereInput = {
      deletedAt: null, // Exclude soft-deleted
    };

    // Text search
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    // Cuisine filter
    if (cuisine && cuisine.length > 0) {
      where.cuisine = { hasSome: cuisine };
    }

    // Status filter
    if (status) {
      where.status = status;
    }

    // City filter (JSON query)
    if (city) {
      where.address = {
        path: ['city'],
        string_contains: city,
      };
    }

    // Build orderBy
    const orderBy: Prisma.RestaurantOrderByWithRelationInput = {};
    const sortFieldMap: Record<RestaurantSortField, keyof Prisma.RestaurantOrderByWithRelationInput | null> = {
      [RestaurantSortField.NAME]: 'name',
      [RestaurantSortField.RATING]: 'rating',
      [RestaurantSortField.PRICE_RANGE]: 'priceRange',
      [RestaurantSortField.REVIEW_COUNT]: 'reviewCount',
      [RestaurantSortField.CREATED_AT]: 'createdAt',
      [RestaurantSortField.DISTANCE]: null, // Not used for admin
    };

    // Apply sorting
    if (sortFieldMap[sortBy]) {
      orderBy[sortFieldMap[sortBy]!] = sortDir;
    } else {
      // Default sort
      orderBy.createdAt = sortDir;
    }

    // Execute query with pagination and include reservation count
    const skip = (page - 1) * limit;

    const [restaurants, total] = await Promise.all([
      this.prisma.restaurant.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          _count: {
            select: {
              reservations: true,
            },
          },
        },
      }),
      this.prisma.restaurant.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    // Map to admin summary format
    const results: AdminRestaurantSummaryDto[] = restaurants.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      cuisine: r.cuisine,
      priceRange: r.priceRange,
      city: (r.address as any)?.city || '',
      status: r.status,
      rating: r.rating,
      reviewCount: r.reviewCount,
      reservationCount: r._count.reservations,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt || undefined,
    }));

    return {
      data: results,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      filters: {
        ...(q && { q }),
        ...(cuisine && { cuisine }),
        ...(status && { status }),
        ...(city && { city }),
      },
    };
  }

  /**
   * Find a restaurant by ID
   */
  async findById(id: string) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { id, deletedAt: null },
    });

    if (!restaurant) {
      throw new NotFoundException(`Restaurant with ID ${id} not found`);
    }

    return this.mapToResponse(restaurant);
  }

  /**
   * Find a restaurant by slug
   */
  async findBySlug(slug: string) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { slug, deletedAt: null },
    });

    if (!restaurant) {
      throw new NotFoundException(`Restaurant with slug "${slug}" not found`);
    }

    return this.mapToResponse(restaurant);
  }

  /**
   * Update a restaurant
   */
  async update(id: string, dto: UpdateRestaurantDto) {
    // Check if restaurant exists
    const existing = await this.prisma.restaurant.findFirst({
      where: { id, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException(`Restaurant with ID ${id} not found`);
    }

    // Build update data
    const updateData: Prisma.RestaurantUpdateInput = {};

    if (dto.name !== undefined) {
      updateData.name = dto.name;
      // Don't auto-update slug on name change to preserve URLs
    }
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.cuisine !== undefined) updateData.cuisine = dto.cuisine;
    if (dto.priceRange !== undefined) updateData.priceRange = dto.priceRange;
    if (dto.address !== undefined) updateData.address = dto.address as unknown as Prisma.InputJsonValue;
    if (dto.location !== undefined) {
      updateData.latitude = dto.location.lat;
      updateData.longitude = dto.location.lng;
    }
    if (dto.timezone !== undefined) updateData.timezone = dto.timezone;
    if (dto.settings !== undefined) {
      // Merge with existing settings
      const existingSettings = (existing.settings as object) || {};
      updateData.settings = { ...existingSettings, ...dto.settings } as unknown as Prisma.InputJsonValue;
    }
    if (dto.operatingHours !== undefined) {
      updateData.operatingHours = dto.operatingHours as unknown as Prisma.InputJsonValue;
    }
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.photos !== undefined) updateData.photos = dto.photos;

    const restaurant = await this.prisma.restaurant.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Restaurant updated: ${id}`);

    return this.mapToResponse(restaurant);
  }

  /**
   * Soft delete a restaurant
   */
  async delete(id: string): Promise<void> {
    const existing = await this.prisma.restaurant.findFirst({
      where: { id, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException(`Restaurant with ID ${id} not found`);
    }

    await this.prisma.restaurant.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.logger.log(`Restaurant soft-deleted: ${id}`);
  }

  /**
   * Restore a soft-deleted restaurant
   */
  async restore(id: string) {
    const existing = await this.prisma.restaurant.findFirst({
      where: { id, deletedAt: { not: null } },
    });

    if (!existing) {
      throw new NotFoundException(`Deleted restaurant with ID ${id} not found`);
    }

    const restaurant = await this.prisma.restaurant.update({
      where: { id },
      data: { deletedAt: null },
    });

    this.logger.log(`Restaurant restored: ${id}`);

    return this.mapToResponse(restaurant);
  }

  /**
   * Check if a slug is available
   */
  async isSlugAvailable(slug: string): Promise<boolean> {
    const existing = await this.prisma.restaurant.findUnique({
      where: { slug },
    });
    return !existing;
  }

  /**
   * Map database entity to response DTO
   * Note: Using 'any' for restaurant parameter due to Prisma JSON field typing complexity
   */
  private mapToResponse(restaurant: any) {
    const address = restaurant.address as Record<string, string> | null;
    return {
      id: restaurant.id,
      name: restaurant.name,
      slug: restaurant.slug,
      description: restaurant.description,
      cuisine: restaurant.cuisine,
      priceRange: restaurant.priceRange,
      address: {
        street: address?.street || '',
        city: address?.city || '',
        state: address?.state || '',
        postalCode: address?.postalCode || '',
        country: address?.country || '',
      },
      location: {
        lat: restaurant.latitude,
        lng: restaurant.longitude,
      },
      timezone: restaurant.timezone,
      rating: restaurant.rating,
      reviewCount: restaurant.reviewCount,
      photos: restaurant.photos,
      settings: restaurant.settings || DEFAULT_SETTINGS,
      operatingHours: restaurant.operatingHours || [],
      status: restaurant.status,
      createdAt: restaurant.createdAt,
      updatedAt: restaurant.updatedAt,
      deletedAt: restaurant.deletedAt,
    };
  }

  /**
   * Map database entity to summary DTO (for list views)
   * Note: Using 'any' for restaurant parameter due to Prisma JSON field typing complexity
   * @param restaurant - The restaurant entity from database
   * @param searchCenter - Optional search center coordinates for distance calculation
   */
  private mapToSummary(
    restaurant: any,
    searchCenter?: { lat: number; lng: number },
  ) {
    const address = restaurant.address as Record<string, string> | null;

    // Calculate distance if search center is provided
    const distance =
      searchCenter && restaurant.latitude && restaurant.longitude
        ? haversineDistance(
            searchCenter.lat,
            searchCenter.lng,
            restaurant.latitude,
            restaurant.longitude,
          )
        : undefined;

    return {
      id: restaurant.id,
      name: restaurant.name,
      slug: restaurant.slug,
      cuisine: restaurant.cuisine,
      priceRange: restaurant.priceRange,
      address: {
        street: address?.street || '',
        city: address?.city || '',
        state: address?.state || '',
        postalCode: address?.postalCode || '',
        country: address?.country || '',
      },
      location: {
        lat: restaurant.latitude,
        lng: restaurant.longitude,
      },
      rating: restaurant.rating,
      reviewCount: restaurant.reviewCount,
      photoUrl: restaurant.photos?.[0] || null,
      distance, // Distance in km from search center (only when lat/lng provided)
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Draft Restaurant Methods (Story 8.3 - Onboarding Wizard)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Create a draft restaurant (Step 1 of onboarding wizard)
   */
  async createDraft(dto: CreateDraftRestaurantDto) {
    this.logger.log(`Creating draft restaurant: ${dto.name}`);

    const slug = await this.generateUniqueSlug(dto.name);

    const restaurant = await this.prisma.restaurant.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description,
        cuisine: dto.cuisine,
        priceRange: dto.priceRange,
        address: dto.address as unknown as Prisma.InputJsonValue,
        latitude: dto.location.lat,
        longitude: dto.location.lng,
        timezone: dto.timezone,
        phone: dto.phone,
        email: dto.email,
        status: 'draft',
        onboardingStep: 1,
        settings: DEFAULT_SETTINGS as unknown as Prisma.InputJsonValue,
        operatingHours: [] as unknown as Prisma.InputJsonValue,
      },
    });

    this.logger.log(`Draft restaurant created: ${restaurant.id} (${slug})`);

    return this.mapToDraftResponse(restaurant);
  }

  /**
   * Update a draft restaurant
   */
  async updateDraft(id: string, dto: UpdateDraftRestaurantDto) {
    // Check if restaurant exists and is a draft
    const existing = await this.prisma.restaurant.findFirst({
      where: { id, status: 'draft', deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException(`Draft restaurant with ID ${id} not found`);
    }

    // Build update data
    const updateData: Prisma.RestaurantUpdateInput = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.cuisine !== undefined) updateData.cuisine = dto.cuisine;
    if (dto.priceRange !== undefined) updateData.priceRange = dto.priceRange;
    if (dto.address !== undefined) {
      updateData.address = dto.address as unknown as Prisma.InputJsonValue;
    }
    if (dto.location !== undefined) {
      updateData.latitude = dto.location.lat;
      updateData.longitude = dto.location.lng;
    }
    if (dto.timezone !== undefined) updateData.timezone = dto.timezone;
    if (dto.phone !== undefined) updateData.phone = dto.phone;
    if (dto.email !== undefined) updateData.email = dto.email;
    if (dto.onboardingStep !== undefined) updateData.onboardingStep = dto.onboardingStep;

    const restaurant = await this.prisma.restaurant.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Draft restaurant updated: ${id}`);

    return this.mapToDraftResponse(restaurant);
  }

  /**
   * Get a draft restaurant by ID
   */
  async findDraftById(id: string) {
    const restaurant = await this.prisma.restaurant.findFirst({
      where: { id, status: 'draft', deletedAt: null },
    });

    if (!restaurant) {
      throw new NotFoundException(`Draft restaurant with ID ${id} not found`);
    }

    return this.mapToDraftResponse(restaurant);
  }

  /**
   * List all draft restaurants (for admin resume functionality)
   */
  async findAllDrafts() {
    const restaurants = await this.prisma.restaurant.findMany({
      where: { status: 'draft', deletedAt: null },
      orderBy: { updatedAt: 'desc' },
    });

    return {
      data: restaurants.map((r) => this.mapToDraftResponse(r)),
      total: restaurants.length,
    };
  }

  /**
   * Delete a draft restaurant
   */
  async deleteDraft(id: string): Promise<void> {
    const existing = await this.prisma.restaurant.findFirst({
      where: { id, status: 'draft', deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException(`Draft restaurant with ID ${id} not found`);
    }

    // Hard delete draft restaurants (they're not published yet)
    await this.prisma.restaurant.delete({
      where: { id },
    });

    this.logger.log(`Draft restaurant deleted: ${id}`);
  }

  /**
   * Complete onboarding and activate restaurant
   */
  async activateDraft(id: string) {
    const existing = await this.prisma.restaurant.findFirst({
      where: { id, status: 'draft', deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException(`Draft restaurant with ID ${id} not found`);
    }

    const restaurant = await this.prisma.restaurant.update({
      where: { id },
      data: { status: 'pending' }, // Set to pending for review before activation
    });

    this.logger.log(`Draft restaurant activated (pending): ${id}`);

    return this.mapToResponse(restaurant);
  }

  /**
   * Map database entity to draft response DTO
   */
  private mapToDraftResponse(restaurant: any) {
    const address = restaurant.address as Record<string, string> | null;
    return {
      id: restaurant.id,
      name: restaurant.name,
      slug: restaurant.slug,
      description: restaurant.description,
      cuisine: restaurant.cuisine,
      priceRange: restaurant.priceRange,
      address: {
        street: address?.street || '',
        city: address?.city || '',
        state: address?.state || '',
        postalCode: address?.postalCode || '',
        country: address?.country || '',
      },
      location: {
        lat: restaurant.latitude,
        lng: restaurant.longitude,
      },
      timezone: restaurant.timezone,
      phone: restaurant.phone || '',
      email: restaurant.email || '',
      status: restaurant.status,
      onboardingStep: restaurant.onboardingStep,
      createdAt: restaurant.createdAt,
      updatedAt: restaurant.updatedAt,
    };
  }
}
