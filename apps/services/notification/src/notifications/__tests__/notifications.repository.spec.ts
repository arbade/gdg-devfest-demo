import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsRepository } from '../notifications.repository';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationType, NotificationChannel, NotificationStatus } from '@prisma/client';

describe('NotificationsRepository', () => {
  let repository: NotificationsRepository;
  let prisma: jest.Mocked<PrismaService>;

  const mockNotification = {
    id: 'notification-uuid',
    userId: 'user-uuid',
    reservationId: 'reservation-uuid',
    type: NotificationType.EMAIL_CONFIRMATION,
    channel: NotificationChannel.EMAIL,
    status: NotificationStatus.PENDING,
    recipient: 'test@example.com',
    content: { subject: 'Test', body: 'Test body' },
    providerMessageId: null,
    sentAt: null,
    deliveredAt: null,
    errorMessage: null,
    retryCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockPrismaService = {
      notification: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        groupBy: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsRepository,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    repository = module.get<NotificationsRepository>(NotificationsRepository);
    prisma = module.get(PrismaService);
  });

  describe('create', () => {
    it('should create a notification', async () => {
      const input = {
        userId: 'user-uuid',
        reservationId: 'reservation-uuid',
        type: NotificationType.EMAIL_CONFIRMATION,
        channel: NotificationChannel.EMAIL,
        recipient: 'test@example.com',
        content: { subject: 'Test' },
      };

      (prisma.notification.create as jest.Mock).mockResolvedValue(mockNotification);

      const result = await repository.create(input);

      expect(prisma.notification.create).toHaveBeenCalledWith({
        data: {
          userId: input.userId,
          reservationId: input.reservationId,
          type: input.type,
          channel: input.channel,
          recipient: input.recipient,
          content: input.content,
          status: NotificationStatus.PENDING,
          retryCount: 0,
        },
      });
      expect(result).toEqual(mockNotification);
    });

    it('should create notification without userId (guest booking)', async () => {
      const input = {
        userId: null,
        reservationId: 'reservation-uuid',
        type: NotificationType.EMAIL_CONFIRMATION,
        channel: NotificationChannel.EMAIL,
        recipient: 'guest@example.com',
        content: { subject: 'Test' },
      };

      (prisma.notification.create as jest.Mock).mockResolvedValue({
        ...mockNotification,
        userId: null,
      });

      await repository.create(input);

      expect(prisma.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ userId: null }),
      });
    });
  });

  describe('findById', () => {
    it('should find notification by ID', async () => {
      (prisma.notification.findUnique as jest.Mock).mockResolvedValue(mockNotification);

      const result = await repository.findById('notification-uuid');

      expect(prisma.notification.findUnique).toHaveBeenCalledWith({
        where: { id: 'notification-uuid' },
      });
      expect(result).toEqual(mockNotification);
    });

    it('should return null if notification not found', async () => {
      (prisma.notification.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await repository.findById('non-existent');

      expect(result).toBeNull();
    });
  });

  describe('findMany', () => {
    it('should find notifications with pagination', async () => {
      const notifications = [mockNotification];
      (prisma.notification.findMany as jest.Mock).mockResolvedValue(notifications);
      (prisma.notification.count as jest.Mock).mockResolvedValue(1);

      const result = await repository.findMany({}, 1, 10);

      expect(prisma.notification.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      });
      expect(result).toEqual({ data: notifications, total: 1 });
    });

    it('should apply filters correctly', async () => {
      const filters = {
        userId: 'user-uuid',
        status: NotificationStatus.SENT,
        type: NotificationType.EMAIL_CONFIRMATION,
      };

      (prisma.notification.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.notification.count as jest.Mock).mockResolvedValue(0);

      await repository.findMany(filters, 1, 10);

      expect(prisma.notification.findMany).toHaveBeenCalledWith({
        where: {
          userId: 'user-uuid',
          status: NotificationStatus.SENT,
          type: NotificationType.EMAIL_CONFIRMATION,
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      });
    });

    it('should apply date range filters', async () => {
      const fromDate = new Date('2025-01-01');
      const toDate = new Date('2025-01-31');

      (prisma.notification.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.notification.count as jest.Mock).mockResolvedValue(0);

      await repository.findMany({ fromDate, toDate }, 1, 10);

      expect(prisma.notification.findMany).toHaveBeenCalledWith({
        where: {
          createdAt: {
            gte: fromDate,
            lte: toDate,
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      });
    });
  });

  describe('findByReservationId', () => {
    it('should find notifications for a reservation', async () => {
      const notifications = [mockNotification];
      (prisma.notification.findMany as jest.Mock).mockResolvedValue(notifications);

      const result = await repository.findByReservationId('reservation-uuid');

      expect(prisma.notification.findMany).toHaveBeenCalledWith({
        where: { reservationId: 'reservation-uuid' },
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toEqual(notifications);
    });
  });

  describe('findByUserId', () => {
    it('should find notifications for a user with limit', async () => {
      const notifications = [mockNotification];
      (prisma.notification.findMany as jest.Mock).mockResolvedValue(notifications);

      const result = await repository.findByUserId('user-uuid', 25);

      expect(prisma.notification.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-uuid' },
        orderBy: { createdAt: 'desc' },
        take: 25,
      });
      expect(result).toEqual(notifications);
    });
  });

  describe('findPendingRetries', () => {
    it('should find failed notifications eligible for retry', async () => {
      const failedNotification = { ...mockNotification, status: NotificationStatus.FAILED };
      (prisma.notification.findMany as jest.Mock).mockResolvedValue([failedNotification]);

      const result = await repository.findPendingRetries(3, 100);

      expect(prisma.notification.findMany).toHaveBeenCalledWith({
        where: {
          status: NotificationStatus.FAILED,
          retryCount: { lt: 3 },
        },
        orderBy: { createdAt: 'asc' },
        take: 100,
      });
      expect(result).toEqual([failedNotification]);
    });
  });

  describe('update', () => {
    it('should update notification', async () => {
      const updatedNotification = { ...mockNotification, status: NotificationStatus.SENT };
      (prisma.notification.update as jest.Mock).mockResolvedValue(updatedNotification);

      const result = await repository.update('notification-uuid', {
        status: NotificationStatus.SENT,
      });

      expect(prisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'notification-uuid' },
        data: { status: NotificationStatus.SENT },
      });
      expect(result).toEqual(updatedNotification);
    });
  });

  describe('updateStatus', () => {
    it('should update status to SENT with sentAt timestamp', async () => {
      const now = new Date();
      jest.useFakeTimers().setSystemTime(now);

      (prisma.notification.update as jest.Mock).mockResolvedValue({
        ...mockNotification,
        status: NotificationStatus.SENT,
        sentAt: now,
      });

      await repository.updateStatus('notification-uuid', NotificationStatus.SENT);

      expect(prisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'notification-uuid' },
        data: {
          status: NotificationStatus.SENT,
          sentAt: now,
        },
      });

      jest.useRealTimers();
    });

    it('should update status to DELIVERED with deliveredAt timestamp', async () => {
      const now = new Date();
      jest.useFakeTimers().setSystemTime(now);

      (prisma.notification.update as jest.Mock).mockResolvedValue({
        ...mockNotification,
        status: NotificationStatus.DELIVERED,
        deliveredAt: now,
      });

      await repository.updateStatus('notification-uuid', NotificationStatus.DELIVERED);

      expect(prisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'notification-uuid' },
        data: {
          status: NotificationStatus.DELIVERED,
          deliveredAt: now,
        },
      });

      jest.useRealTimers();
    });

    it('should update status to FAILED with error message', async () => {
      (prisma.notification.update as jest.Mock).mockResolvedValue({
        ...mockNotification,
        status: NotificationStatus.FAILED,
        errorMessage: 'SMTP error',
      });

      await repository.updateStatus(
        'notification-uuid',
        NotificationStatus.FAILED,
        'SMTP error',
      );

      expect(prisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'notification-uuid' },
        data: {
          status: NotificationStatus.FAILED,
          errorMessage: 'SMTP error',
        },
      });
    });
  });

  describe('incrementRetryCount', () => {
    it('should increment retry count', async () => {
      (prisma.notification.update as jest.Mock).mockResolvedValue({
        ...mockNotification,
        retryCount: 1,
      });

      const result = await repository.incrementRetryCount('notification-uuid');

      expect(prisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'notification-uuid' },
        data: { retryCount: { increment: 1 } },
      });
      expect(result.retryCount).toBe(1);
    });
  });

  describe('delete', () => {
    it('should delete notification', async () => {
      (prisma.notification.delete as jest.Mock).mockResolvedValue(mockNotification);

      const result = await repository.delete('notification-uuid');

      expect(prisma.notification.delete).toHaveBeenCalledWith({
        where: { id: 'notification-uuid' },
      });
      expect(result).toEqual(mockNotification);
    });
  });

  describe('getStatsByReservation', () => {
    it('should get notification stats by reservation', async () => {
      (prisma.notification.groupBy as jest.Mock).mockResolvedValue([
        { status: NotificationStatus.SENT, _count: { status: 2 } },
        { status: NotificationStatus.DELIVERED, _count: { status: 1 } },
      ]);

      const result = await repository.getStatsByReservation('reservation-uuid');

      expect(prisma.notification.groupBy).toHaveBeenCalledWith({
        by: ['status'],
        where: { reservationId: 'reservation-uuid' },
        _count: { status: true },
      });
      expect(result).toEqual({
        [NotificationStatus.PENDING]: 0,
        [NotificationStatus.SENT]: 2,
        [NotificationStatus.DELIVERED]: 1,
        [NotificationStatus.FAILED]: 0,
        [NotificationStatus.BOUNCED]: 0,
      });
    });
  });
});
