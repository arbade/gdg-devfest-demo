import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EmailService } from './email.service';
import { EmailProcessor } from './email.processor';
import { NotificationsModule } from '../notifications/notifications.module';
import { TemplateModule } from '../templates/template.module';

/**
 * Email module providing SendGrid integration for email delivery
 * AC4: SendGrid Integration
 */
@Module({
  imports: [
    ConfigModule,
    forwardRef(() => NotificationsModule),
    TemplateModule,
  ],
  providers: [EmailService, EmailProcessor],
  exports: [EmailService, EmailProcessor],
})
export class EmailModule {}
