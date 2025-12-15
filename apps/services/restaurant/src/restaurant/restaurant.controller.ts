import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { RestaurantService } from './restaurant.service';
import {
  CreateRestaurantDto,
  UpdateRestaurantDto,
  RestaurantQueryDto,
  RestaurantResponseDto,
  RestaurantSummaryDto,
  PaginatedRestaurantResponseDto,
  AdminRestaurantQueryDto,
  AdminPaginatedRestaurantResponseDto,
  CreateDraftRestaurantDto,
  UpdateDraftRestaurantDto,
  DraftRestaurantResponseDto,
  DraftRestaurantsListResponseDto,
} from './dto';

/**
 * Restaurant controller - handles all restaurant-related HTTP endpoints
 *
 * Public endpoints (no auth required):
 * - GET /restaurants - List restaurants with filters
 * - GET /restaurants/:id - Get restaurant by ID
 * - GET /restaurants/slug/:slug - Get restaurant by slug
 *
 * Admin endpoints (require authentication - to be added in Epic 8):
 * - POST /restaurants - Create restaurant
 * - PUT /restaurants/:id - Update restaurant
 * - DELETE /restaurants/:id - Soft delete restaurant
 * - POST /restaurants/:id/restore - Restore deleted restaurant
 */
@ApiTags('Restaurants')
@Controller('restaurants')
export class RestaurantController {
  constructor(private readonly restaurantService: RestaurantService) {}

  /**
   * Create a new restaurant
   * TODO: Add admin authentication guard in Epic 8
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new restaurant (Admin Only)' })
  @ApiResponse({
    status: 201,
    description: 'Restaurant created successfully',
    type: RestaurantResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async create(@Body() dto: CreateRestaurantDto): Promise<RestaurantResponseDto> {
    return this.restaurantService.create(dto);
  }

  /**
   * List restaurants with filtering, pagination, and sorting
   */
  @Get()
  @Throttle({ default: { limit: 30, ttl: 60000 } }) // 30 requests per minute for search
  @ApiOperation({ summary: 'List restaurants with filtering and pagination' })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of restaurants',
    type: PaginatedRestaurantResponseDto,
  })
  async findAll(@Query() query: RestaurantQueryDto): Promise<PaginatedRestaurantResponseDto> {
    return this.restaurantService.findAll(query);
  }

  /**
   * Admin list restaurants with enhanced data and management features
   */
  @Get('admin')
  @Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute for admin
  @ApiOperation({ summary: 'Admin restaurant list with enhanced data (Admin Only)' })
  @ApiResponse({
    status: 200,
    description: 'Admin restaurant list with reservation counts and management data',
    type: AdminPaginatedRestaurantResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async findAllAdmin(@Query() query: AdminRestaurantQueryDto): Promise<AdminPaginatedRestaurantResponseDto> {
    return this.restaurantService.findAllAdmin(query);
  }

  /**
   * Check if a slug is available
   * NOTE: Must be defined BEFORE :id route to avoid route conflicts
   */
  @Get('check-slug/:slug')
  @ApiOperation({ summary: 'Check if a slug is available' })
  @ApiParam({ name: 'slug', description: 'Slug to check' })
  @ApiResponse({
    status: 200,
    description: 'Slug availability',
    schema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
        available: { type: 'boolean' },
      },
    },
  })
  async checkSlug(
    @Param('slug') slug: string,
  ): Promise<{ slug: string; available: boolean }> {
    const available = await this.restaurantService.isSlugAvailable(slug);
    return { slug, available };
  }

  /**
   * Get restaurant by slug
   * NOTE: Must be defined BEFORE :id route to avoid route conflicts
   */
  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get restaurant by slug' })
  @ApiParam({ name: 'slug', description: 'Restaurant slug', example: 'the-golden-fork' })
  @ApiResponse({
    status: 200,
    description: 'Restaurant found',
    type: RestaurantResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Restaurant not found' })
  async findBySlug(@Param('slug') slug: string): Promise<RestaurantResponseDto> {
    return this.restaurantService.findBySlug(slug);
  }

  /**
   * Get restaurant by ID
   */
  @Get(':id')
  @ApiOperation({ summary: 'Get restaurant by ID' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Restaurant found',
    type: RestaurantResponseDto,
  })
  @ApiResponse({ status: 404, description: 'Restaurant not found' })
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RestaurantResponseDto> {
    return this.restaurantService.findById(id);
  }

  /**
   * Update a restaurant
   * TODO: Add admin authentication guard in Epic 8
   */
  @Put(':id')
  @ApiOperation({ summary: 'Update a restaurant (Admin Only)' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Restaurant updated successfully',
    type: RestaurantResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiResponse({ status: 404, description: 'Restaurant not found' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRestaurantDto,
  ): Promise<RestaurantResponseDto> {
    return this.restaurantService.update(id, dto);
  }

  /**
   * Soft delete a restaurant
   * TODO: Add admin authentication guard in Epic 8
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft delete a restaurant (Admin Only)' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  @ApiResponse({ status: 204, description: 'Restaurant deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiResponse({ status: 404, description: 'Restaurant not found' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async delete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.restaurantService.delete(id);
  }

  /**
   * Restore a soft-deleted restaurant
   * TODO: Add admin authentication guard in Epic 8
   */
  @Post(':id/restore')
  @ApiOperation({ summary: 'Restore a soft-deleted restaurant (Admin Only)' })
  @ApiParam({ name: 'id', description: 'Restaurant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Restaurant restored successfully',
    type: RestaurantResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiResponse({ status: 404, description: 'Deleted restaurant not found' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RestaurantResponseDto> {
    return this.restaurantService.restore(id);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Draft Restaurant Endpoints (Story 8.3 - Onboarding Wizard)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Create a draft restaurant (Step 1 of onboarding wizard)
   */
  @Post('drafts')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a draft restaurant (Admin Only)' })
  @ApiResponse({
    status: 201,
    description: 'Draft restaurant created successfully',
    type: DraftRestaurantResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async createDraft(@Body() dto: CreateDraftRestaurantDto): Promise<DraftRestaurantResponseDto> {
    return this.restaurantService.createDraft(dto);
  }

  /**
   * List all draft restaurants
   */
  @Get('drafts')
  @ApiOperation({ summary: 'List all draft restaurants (Admin Only)' })
  @ApiResponse({
    status: 200,
    description: 'List of draft restaurants',
    type: DraftRestaurantsListResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async findAllDrafts(): Promise<DraftRestaurantsListResponseDto> {
    return this.restaurantService.findAllDrafts();
  }

  /**
   * Get a draft restaurant by ID
   */
  @Get('drafts/:id')
  @ApiOperation({ summary: 'Get a draft restaurant by ID (Admin Only)' })
  @ApiParam({ name: 'id', description: 'Draft Restaurant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Draft restaurant found',
    type: DraftRestaurantResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiResponse({ status: 404, description: 'Draft restaurant not found' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async findDraftById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DraftRestaurantResponseDto> {
    return this.restaurantService.findDraftById(id);
  }

  /**
   * Update a draft restaurant
   */
  @Put('drafts/:id')
  @ApiOperation({ summary: 'Update a draft restaurant (Admin Only)' })
  @ApiParam({ name: 'id', description: 'Draft Restaurant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Draft restaurant updated successfully',
    type: DraftRestaurantResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiResponse({ status: 404, description: 'Draft restaurant not found' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async updateDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDraftRestaurantDto,
  ): Promise<DraftRestaurantResponseDto> {
    return this.restaurantService.updateDraft(id, dto);
  }

  /**
   * Delete a draft restaurant
   */
  @Delete('drafts/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a draft restaurant (Admin Only)' })
  @ApiParam({ name: 'id', description: 'Draft Restaurant UUID' })
  @ApiResponse({ status: 204, description: 'Draft restaurant deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiResponse({ status: 404, description: 'Draft restaurant not found' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async deleteDraft(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.restaurantService.deleteDraft(id);
  }

  /**
   * Activate a draft restaurant (complete onboarding)
   */
  @Post('drafts/:id/activate')
  @ApiOperation({ summary: 'Activate a draft restaurant (Admin Only)' })
  @ApiParam({ name: 'id', description: 'Draft Restaurant UUID' })
  @ApiResponse({
    status: 200,
    description: 'Draft restaurant activated successfully',
    type: RestaurantResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized - Admin role required' })
  @ApiResponse({ status: 404, description: 'Draft restaurant not found' })
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AdminAuthGuard)
  async activateDraft(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RestaurantResponseDto> {
    return this.restaurantService.activateDraft(id);
  }
}
