import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UpdatePreferencesDto, UpdateProfileDto } from './dto';
import { UsersService } from './users.service';
import { FavoritesService, PaginationDto } from './favorites.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly favoritesService: FavoritesService
  ) {}

  // Note: GET /users/me is handled by GET /auth/me in AuthController to avoid duplication

  @Put('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({ status: 200, description: 'User profile updated' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updateProfile(
    @CurrentUser() user: { id: string },
    @Body() updateProfileDto: UpdateProfileDto
  ) {
    return this.usersService.update(user.id, updateProfileDto);
  }

  @Get('me/reservations')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user reservations' })
  @ApiResponse({ status: 200, description: 'User reservations returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getReservations(@CurrentUser() user: { id: string }) {
    // TODO: Implement when reservation service is ready
    return { userId: user.id, reservations: [] };
  }

  @Get('me/favorites')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user favorite restaurants' })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Page number (default: 1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Items per page (default: 20, max: 50)',
  })
  @ApiResponse({ status: 200, description: 'User favorites returned with pagination' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFavorites(@CurrentUser() user: { id: string }, @Query() pagination: PaginationDto) {
    return this.favoritesService.getFavorites(user.id, pagination);
  }

  @Post('me/favorites/:restaurantId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add restaurant to favorites' })
  @ApiParam({ name: 'restaurantId', description: 'Restaurant UUID to add to favorites' })
  @ApiResponse({ status: 201, description: 'Restaurant added to favorites' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Restaurant not found' })
  async addFavorite(
    @CurrentUser() user: { id: string },
    @Param('restaurantId', ParseUUIDPipe) restaurantId: string
  ) {
    return this.favoritesService.addFavorite(user.id, restaurantId);
  }

  @Delete('me/favorites/:restaurantId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove restaurant from favorites' })
  @ApiParam({ name: 'restaurantId', description: 'Restaurant UUID to remove from favorites' })
  @ApiResponse({ status: 204, description: 'Restaurant removed from favorites' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Favorite not found' })
  async removeFavorite(
    @CurrentUser() user: { id: string },
    @Param('restaurantId', ParseUUIDPipe) restaurantId: string
  ) {
    await this.favoritesService.removeFavorite(user.id, restaurantId);
  }

  @Put('me/preferences')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update user preferences' })
  @ApiResponse({ status: 200, description: 'User preferences updated' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updatePreferences(
    @CurrentUser() user: { id: string },
    @Body() updatePreferencesDto: UpdatePreferencesDto
  ) {
    return this.usersService.updatePreferences(user.id, updatePreferencesDto);
  }
}
