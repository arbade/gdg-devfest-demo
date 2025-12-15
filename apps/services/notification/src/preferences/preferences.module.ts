import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RedisModule } from '../redis/redis.module';
import { UserPreferencesService } from './user-preferences.service';

/**
 * PreferencesModule - Manages user notification preferences
 * Story 5.6: User Notification Preferences
 *
 * Provides UserPreferencesService for checking user notification preferences
 * before creating/sending notifications.
 */
@Module({
  imports: [ConfigModule, RedisModule],
  providers: [UserPreferencesService],
  exports: [UserPreferencesService],
})
export class PreferencesModule {}
