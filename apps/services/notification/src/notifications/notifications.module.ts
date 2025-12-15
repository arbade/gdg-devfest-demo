import { Module, forwardRef } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsRepository } from './notifications.repository';
import { QueueModule } from '../queue/queue.module';
import { PreferencesModule } from '../preferences/preferences.module';

@Module({
  imports: [
    forwardRef(() => QueueModule),
    PreferencesModule, // Story 5.6: User notification preferences
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsRepository],
  exports: [NotificationsService],
})
export class NotificationsModule {}
