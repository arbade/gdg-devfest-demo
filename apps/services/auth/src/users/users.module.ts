import { Module } from '@nestjs/common';

import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { FavoritesService } from './favorites.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, FavoritesService],
  exports: [UsersService, FavoritesService],
})
export class UsersModule {}
