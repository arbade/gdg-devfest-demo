import { Global, Module, forwardRef } from '@nestjs/common';
import { KafkaConsumerService } from './kafka-consumer.service';
import { KafkaProducerService } from './kafka-producer.service';
import { ReservationEventsConsumer } from './reservation-events.consumer';
import { NotificationsModule } from '../notifications/notifications.module';
import { EmailModule } from '../email/email.module';
import { SmsModule } from '../sms/sms.module';
import { ReminderModule } from '../reminder/reminder.module';

/**
 * Kafka module - provides event consuming and publishing for notification service
 * AC1: Email Sent on Reservation Created
 * AC1 (5.3): SMS Sent on Reservation Created
 * AC1 (5.4): Schedule reminder 24 hours before reservation
 * AC5 (5.4): Cancel reminder when reservation is cancelled
 */
@Global()
@Module({
  imports: [
    forwardRef(() => NotificationsModule),
    forwardRef(() => EmailModule),
    forwardRef(() => SmsModule),
    forwardRef(() => ReminderModule),
  ],
  providers: [KafkaConsumerService, KafkaProducerService, ReservationEventsConsumer],
  exports: [KafkaConsumerService, KafkaProducerService],
})
export class KafkaModule {}
