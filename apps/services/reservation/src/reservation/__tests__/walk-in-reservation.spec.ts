import { Test, TestingModule } from '@nestjs/testing';
import { ReservationService } from '../reservation.service';
import { PrismaService } from '../../prisma/prisma.service';
import { KafkaService } from '../../kafka/kafka.service';
import { ConfigService } from '@nestjs/config';
import { MetricsService } from '../../common/metrics';
import { WebSocketService } from '../../websocket/websocket.service';
import { RedisService } from '../../redis/redis.service';
import { ReservationStatus } from '@prisma/client';

describe('ReservationService - Walk-in Reservations', () => {
  let service: ReservationService;
  let prismaService: jest.Mocked<PrismaService>;
  let kafkaService: jest.Mocked<KafkaService>;
  let webSocketService: jest.Mocked<WebSocketService>;

  const mockPrismaService = {
    reservation: {
      create: jest.fn(),
    },
    table: {
      update: jest.fn(),
    },
    seatingAnalytics: {
      create: jest.fn(),
    },
  };

  const mockKafkaService = {
    publishReservationCreated: jest.fn(),
    publishTableStatusChanged: jest.fn(),
  };

  const mockWebSocketService = {
    notify: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: KafkaService,
          useValue: mockKafkaService,
        },
        {
          provide: WebSocketService,
          useValue: mockWebSocketService,
        },
        {
          provide: ConfigService,
          useValue: {},
        },
        {
          provide: MetricsService,
          useValue: {},
        },
        {
          provide: RedisService,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get<ReservationService>(ReservationService);
    prismaService = module.get(PrismaService);
    kafkaService = module.get(KafkaService);
    webSocketService = module.get(WebSocketService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createWalkInReservation', () => {
    const restaurantId = 'rest-1';
    const tableId = 'table-1';
    const staffId = 'staff-1';
    const walkInData = {
      restaurantId,
      tableId,
      guestName: 'John Doe',
      partySize: 4,
      guestPhone: '+1234567890',
      guestEmail: 'john@example.com',
      specialRequests: 'Window seat please',
      createdByStaffId: staffId,
    };

    const mockReservation = {
      id: 'reservation-1',
      confirmationCode: 'WALKIN-ABC123',
      status: ReservationStatus.confirmed,
      source: 'walk-in',
      slotStart: new Date(),
      slotEnd: new Date(),
      guestName: 'John Doe',
      partySize: 4,
      specialRequests: 'Window seat please',
      createdAt: new Date(),
      table: {
        id: tableId,
        name: 'Table 1',
      },
    };

    it('should create a walk-in reservation successfully', async () => {
      mockPrismaService.reservation.create.mockResolvedValue(mockReservation as any);
      mockPrismaService.table.update.mockResolvedValue({} as any);
      mockPrismaService.seatingAnalytics.create.mockResolvedValue({} as any);

      const result = await service.createWalkInReservation(walkInData, staffId);

      expect(mockPrismaService.reservation.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          restaurantId,
          tableId,
          guestName: 'John Doe',
          partySize: 4,
          guestPhone: '+1234567890',
          guestEmail: 'john@example.com',
          specialRequests: 'Window seat please',
          source: 'walk-in',
          status: ReservationStatus.confirmed,
          createdByStaffId: staffId,
        }),
        include: expect.any(Object),
      });

      expect(mockPrismaService.table.update).toHaveBeenCalledWith({
        where: { id: tableId },
        data: { status: 'occupied' },
      });

      expect(mockPrismaService.seatingAnalytics.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          reservationId: 'reservation-1',
          restaurantId,
          staffId,
          tableId,
          partySize: 4,
          seatingDelayMinutes: 0,
        }),
      });

      expect(mockKafkaService.publishReservationCreated).toHaveBeenCalled();
      expect(mockKafkaService.publishTableStatusChanged).toHaveBeenCalled();
      expect(mockWebSocketService.notify).toHaveBeenCalledTimes(2);

      expect(result).toEqual({
        id: 'reservation-1',
        confirmationCode: 'WALKIN-ABC123',
        status: 'confirmed',
        source: 'walk-in',
        tableName: 'Table 1',
        slotStart: expect.any(String),
        guestName: 'John Doe',
        partySize: 4,
        createdAt: expect.any(String),
      });
    });

    it('should generate confirmation code with WALKIN prefix', async () => {
      mockPrismaService.reservation.create.mockResolvedValue(mockReservation as any);
      mockPrismaService.table.update.mockResolvedValue({} as any);
      mockPrismaService.seatingAnalytics.create.mockResolvedValue({} as any);

      await service.createWalkInReservation(walkInData, staffId);

      expect(mockPrismaService.reservation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            confirmationCode: expect.stringMatching(/^WALKIN-/),
          }),
        }),
        expect.any(Object)
      );
    });

    it('should set slot times to current time for walk-ins', async () => {
      const beforeCall = new Date();
      mockPrismaService.reservation.create.mockResolvedValue(mockReservation as any);
      mockPrismaService.table.update.mockResolvedValue({} as any);
      mockPrismaService.seatingAnalytics.create.mockResolvedValue({} as any);

      await service.createWalkInReservation(walkInData, staffId);

      const callArgs = mockPrismaService.reservation.create.mock.calls[0][0];
      const slotStart = callArgs.data.slotStart;

      expect(slotStart).toBeInstanceOf(Date);
      expect(slotStart.getTime()).toBeGreaterThanOrEqual(beforeCall.getTime());
    });

    it('should handle missing optional fields', async () => {
      const minimalData = {
        restaurantId,
        tableId,
        guestName: 'Jane Smith',
        partySize: 2,
      };

      mockPrismaService.reservation.create.mockResolvedValue({
        ...mockReservation,
        guestName: 'Jane Smith',
        partySize: 2,
        guestPhone: null,
        guestEmail: null,
        specialRequests: null,
      } as any);
      mockPrismaService.table.update.mockResolvedValue({} as any);
      mockPrismaService.seatingAnalytics.create.mockResolvedValue({} as any);

      await service.createWalkInReservation(minimalData, staffId);

      expect(mockPrismaService.reservation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            guestName: 'Jane Smith',
            partySize: 2,
            guestPhone: null,
            guestEmail: null,
            specialRequests: null,
          }),
        }),
        expect.any(Object)
      );
    });
  });
});
