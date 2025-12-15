import { Test, TestingModule } from '@nestjs/testing';
import { ReservationEventsConsumer } from '../reservation-events.consumer';
import { KafkaConsumerService } from '../kafka-consumer.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { EmailProcessor } from '../../email/email.processor';
import { SmsProcessor } from '../../sms/sms.processor';
import { ReminderQueueService } from '../../reminder/reminder.queue';

describe('ReservationEventsConsumer', () => {
  let consumer: ReservationEventsConsumer;
  let kafkaConsumerService: jest.Mocked<KafkaConsumerService>;
  let reminderQueueService: jest.Mocked<ReminderQueueService>;

  beforeEach(async () => {
    const mockKafkaConsumerService = {
      registerHandler: jest.fn(),
    };

    const mockNotificationsService = {
      createConfirmationNotifications: jest.fn().mockResolvedValue([{
        id: 'notification-uuid',
        status: 'PENDING',
      }]),
      createCancellationNotifications: jest.fn().mockResolvedValue([{
        id: 'notification-uuid',
        status: 'PENDING',
      }]),
    };

    const mockEmailProcessor = {
      processEmailNotification: jest.fn().mockResolvedValue(undefined),
    };

    const mockSmsProcessor = {
      processSmsNotification: jest.fn().mockResolvedValue(undefined),
    };

    const mockReminderQueueService = {
      scheduleReminder: jest.fn().mockResolvedValue({ id: 'job-123' }),
      cancelReminder: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationEventsConsumer,
        { provide: KafkaConsumerService, useValue: mockKafkaConsumerService },
        { provide: NotificationsService, useValue: mockNotificationsService },
        { provide: EmailProcessor, useValue: mockEmailProcessor },
        { provide: SmsProcessor, useValue: mockSmsProcessor },
        { provide: ReminderQueueService, useValue: mockReminderQueueService },
      ],
    }).compile();

    consumer = module.get<ReservationEventsConsumer>(ReservationEventsConsumer);
    kafkaConsumerService = module.get(KafkaConsumerService);
  });

  describe('onModuleInit', () => {
    it('should register handlers for reservation events', () => {
      consumer.onModuleInit();

      // Story 6.1: Now 3 handlers - created, cancelled, and updated
      expect(kafkaConsumerService.registerHandler).toHaveBeenCalledTimes(3);
      expect(kafkaConsumerService.registerHandler).toHaveBeenCalledWith(
        'reservations.reservation.created',
        expect.any(Function),
      );
      expect(kafkaConsumerService.registerHandler).toHaveBeenCalledWith(
        'reservations.reservation.cancelled',
        expect.any(Function),
      );
      expect(kafkaConsumerService.registerHandler).toHaveBeenCalledWith(
        'reservations.reservation.updated',
        expect.any(Function),
      );
    });
  });

  describe('handleReservationCreated', () => {
    it('should process valid ReservationCreated event', async () => {
      consumer.onModuleInit();

      // Get the registered handler
      const handler = kafkaConsumerService.registerHandler.mock.calls.find(
        (call) => call[0] === 'reservations.reservation.created',
      )?.[1];

      expect(handler).toBeDefined();

      const message = {
        key: 'reservation-uuid',
        value: {
          type: 'ReservationCreated',
          timestamp: new Date().toISOString(),
          payload: {
            reservationId: 'reservation-uuid',
            restaurantId: 'restaurant-uuid',
            userId: 'user-uuid',
            confirmationCode: 'ABC123',
            guestInfo: {
              name: 'John Doe',
              email: 'john@example.com',
              phone: '+1234567890',
            },
            slotStart: '2025-12-15T18:00:00Z',
            slotEnd: '2025-12-15T19:30:00Z',
            partySize: 4,
            status: 'confirmed',
            source: 'web',
          },
        },
        headers: { 'correlation-id': 'test-correlation-id' },
        timestamp: Date.now().toString(),
        offset: '0',
      };

      // Handler should process without throwing
      await expect(
        handler!('reservations.reservation.created', 0, message),
      ).resolves.not.toThrow();
    });

    it('should handle invalid ReservationCreated event gracefully', async () => {
      consumer.onModuleInit();

      const handler = kafkaConsumerService.registerHandler.mock.calls.find(
        (call) => call[0] === 'reservations.reservation.created',
      )?.[1];

      const invalidMessage = {
        key: null,
        value: { type: 'InvalidType' },
        headers: {},
        timestamp: Date.now().toString(),
        offset: '0',
      };

      // Should not throw, just log warning
      await expect(
        handler!('reservations.reservation.created', 0, invalidMessage),
      ).resolves.not.toThrow();
    });
  });

  describe('handleReservationCancelled', () => {
    it('should process valid ReservationCancelled event', async () => {
      consumer.onModuleInit();

      const handler = kafkaConsumerService.registerHandler.mock.calls.find(
        (call) => call[0] === 'reservations.reservation.cancelled',
      )?.[1];

      expect(handler).toBeDefined();

      const message = {
        key: 'reservation-uuid',
        value: {
          type: 'ReservationCancelled',
          timestamp: new Date().toISOString(),
          payload: {
            reservationId: 'reservation-uuid',
            restaurantId: 'restaurant-uuid',
            confirmationCode: 'ABC123',
            guestInfo: {
              name: 'John Doe',
              email: 'john@example.com',
              phone: '+1234567890',
            },
            slotStart: '2025-12-15T18:00:00Z',
            slotEnd: '2025-12-15T19:30:00Z',
            partySize: 4,
            cancelledAt: new Date().toISOString(),
            cancelReason: 'Change of plans',
            cancelledBy: 'guest',
          },
        },
        headers: { 'correlation-id': 'test-correlation-id' },
        timestamp: Date.now().toString(),
        offset: '0',
      };

      await expect(
        handler!('reservations.reservation.cancelled', 0, message),
      ).resolves.not.toThrow();
    });

    it('should handle invalid ReservationCancelled event gracefully', async () => {
      consumer.onModuleInit();

      const handler = kafkaConsumerService.registerHandler.mock.calls.find(
        (call) => call[0] === 'reservations.reservation.cancelled',
      )?.[1];

      const invalidMessage = {
        key: null,
        value: null,
        headers: {},
        timestamp: Date.now().toString(),
        offset: '0',
      };

      await expect(
        handler!('reservations.reservation.cancelled', 0, invalidMessage),
      ).resolves.not.toThrow();
    });
  });
});
