import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SmsService } from './sms.service';
import { SmsProcessor } from './sms.processor';
import { NotificationsModule } from '../notifications/notifications.module';

/**
 * SMS module providing Twilio integration for SMS delivery
 * AC3: Twilio Integration
 */
@Module({
  imports: [
    ConfigModule,
    forwardRef(() => NotificationsModule),
  ],
  providers: [SmsService, SmsProcessor],
  exports: [SmsService, SmsProcessor],
})
export class SmsModule {}
