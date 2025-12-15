import { Test, TestingModule } from '@nestjs/testing';
import { WaitlistService } from './waitlist.service';
import { PrismaService } from '../prisma/prisma.service';
import { KafkaService } from '../kafka/kafka.service';
import { ReservationService } from './reservation.service';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { WaitlistStatus } from './dto/waitlist-entry.dto';

describe('WaitlistService', () => {
  let service: WaitlistService;
  let prismaService: jest.Mocked<PrismaService>;
  let kafkaService: jest.Mocked<KafkaService>;
  let reservationService: jest.Mocked<ReservationService>;
  let configService: jest.Mocked<ConfigService>;

  const mockPrismaService = {
    waitlistEntry: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    seatingAnalytics: {
      findMany: jest.fn(),
    },
    table: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const mockKafkaService = {
    publishWaitlistEntryAdded: jest.fn(),
    publishWaitlistEntryUpdated: jest.fn(),
    publishWaitlistEntryRemoved: jest.fn(),
    publishWaitlistEntrySeated: jest.fn(),
    publishWaitlistSmsNotification: jest.fn(),
  };

  const mockReservationService = {
    checkTableAvailabilityForTime: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WaitlistService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: KafkaService,
          useValue: mockKafkaService,
        },
        {
          provide: ReservationService,
          useValue: mockReservationService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<WaitlistService>(WaitlistService);
    prismaService = module.get(PrismaService);
    kafkaService = module.get(KafkaService);
    reservationService = module.get(ReservationService);
    configService = module.get(ConfigService);

    // Set default config values
    mockConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
      const config = {
        WAITLIST_ANALYTICS_LOOKBACK_DAYS: 30,
        WAITLIST_DEFAULT_WAIT_PER_POSITION_MINUTES: 20,
      };
      return config[key] || defaultValue;
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('addToWaitlist', () => {
    const restaurantId = 'rest-1';
    const staffId = 'staff-1';
    const createDto = {
      guestName: 'John Doe',
      partySize: 4,
      phoneNumber: '+1234567890',
      email: 'john@example.com',
      notes: 'Birthday celebration',
    };

    it('should add a guest to the waitlist successfully', async () => {
      const mockCurrentWaitlist = [
        { id: 'entry-1', position: 1 },
        { id: 'entry-2', position: 2 },
      ];

      const mockCreatedEntry = {
        id: 'entry-3',
        restaurantId,
        guestName: createDto.guestName,
        partySize: createDto.partySize,
        phoneNumber: createDto.phoneNumber,
        email: createDto.email,
        estimatedWaitMinutes: 60, // 3 positions * 20 minutes
        position: 3,
        notes: createDto.notes,
        addedById: staffId,
        addedBy: { name: 'Test Staff' },
      };

      mockPrismaService.waitlistEntry.findMany.mockResolvedValue(mockCurrentWaitlist);
      mockPrismaService.waitlistEntry.create.mockResolvedValue(mockCreatedEntry);
      mockKafkaService.publishWaitlistEntryAdded.mockResolvedValue(undefined);

      const result = await service.addToWaitlist(restaurantId, createDto, staffId);

      expect(mockPrismaService.waitlistEntry.findMany).toHaveBeenCalledWith({
        where: {
          restaurantId,
          status: { in: ['waiting', 'notified'] },
        },
        orderBy: { position: 'asc' },
      });

      expect(mockPrismaService.waitlistEntry.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          restaurantId,
          guestName: createDto.guestName,
          partySize: createDto.partySize,
          phoneNumber: createDto.phoneNumber,
          email: createDto.email,
          estimatedWaitMinutes: 60,
          position: 3,
          notes: createDto.notes,
          addedById: staffId,
        }),
        include: {
          addedBy: { select: { name: true } },
        },
      });

      expect(mockKafkaService.publishWaitlistEntryAdded).toHaveBeenCalled();
      expect(result.guestName).toBe(createDto.guestName);
      expect(result.position).toBe(3);
    });

    it('should calculate position 1 for empty waitlist', async () => {
      mockPrismaService.waitlistEntry.findMany.mockResolvedValue([]);
      mockPrismaService.waitlistEntry.create.mockResolvedValue({
        ...createDto,
        id: 'entry-1',
        restaurantId,
        estimatedWaitMinutes: 20,
        position: 1,
        addedById: staffId,
        addedBy: { name: 'Test Staff' },
      });

      await service.addToWaitlist(restaurantId, createDto, staffId);

      expect(mockPrismaService.waitlistEntry.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            position: 1,
            estimatedWaitMinutes: 20,
          }),
        }),
        expect.any(Object)
      );
    });
  });

  describe('getWaitlist', () => {
    it('should return sorted waitlist entries', async () => {
      const restaurantId = 'rest-1';
      const mockEntries = [
        {
          id: 'entry-1',
          restaurantId,
          guestName: 'John Doe',
          partySize: 4,
          status: 'waiting',
          position: 2,
          addedAt: new Date(),
          estimatedWaitMinutes: 40,
          addedBy: { name: 'Staff 1' },
          notifiedBy: null,
          seatedBy: null,
        },
        {
          id: 'entry-2',
          restaurantId,
          guestName: 'Jane Smith',
          partySize: 2,
          status: 'waiting',
          position: 1,
          addedAt: new Date(),
          estimatedWaitMinutes: 20,
          addedBy: { name: 'Staff 2' },
          notifiedBy: null,
          seatedBy: null,
        },
      ];

      mockPrismaService.waitlistEntry.findMany.mockResolvedValue(mockEntries);

      const result = await service.getWaitlist(restaurantId);

      expect(mockPrismaService.waitlistEntry.findMany).toHaveBeenCalledWith({
        where: { restaurantId },
        orderBy: [
          { status: 'asc' },
          { position: 'asc' },
          { addedAt: 'asc' },
        ],
        include: {
          addedBy: { select: { name: true } },
          notifiedBy: { select: { name: true } },
          seatedBy: { select: { name: true } },
        },
      });

      expect(result).toHaveLength(2);
      expect(result[0].position).toBe(1); // Jane Smith should be first (position 1)
      expect(result[1].position).toBe(2); // John Doe should be second (position 2)
    });
  });

  describe('calculateEstimatedWaitTime', () => {
    it('should return default time when no analytics data', async () => {
      mockPrismaService.seatingAnalytics.findMany.mockResolvedValue([]);

      const result = await (service as any).calculateEstimatedWaitTime('rest-1', 2);

      expect(result).toBe(40); // 2 positions * 20 minutes default
    });

    it('should calculate based on historical data', async () => {
      const mockAnalytics = [
        { seatingDurationMinutes: 15 },
        { seatingDurationMinutes: 25 },
        { seatingDurationMinutes: 20 },
      ];

      mockPrismaService.seatingAnalytics.findMany.mockResolvedValue(mockAnalytics);

      const result = await (service as any).calculateEstimatedWaitTime('rest-1', 1);

      expect(result).toBe(20); // Average of 15, 25, 20 = 20 minutes
    });
  });

  describe('updateWaitlistEntry', () => {
    it('should update entry status to notified', async () => {
      const entryId = 'entry-1';
      const restaurantId = 'rest-1';
      const staffId = 'staff-1';
      const updateDto = { status: WaitlistStatus.NOTIFIED };

      const mockEntry = {
        id: entryId,
        restaurantId,
        guestName: 'John Doe',
        status: WaitlistStatus.WAITING,
      };

      const mockUpdatedEntry = {
        ...mockEntry,
        status: WaitlistStatus.NOTIFIED,
        notifiedAt: new Date(),
        notifiedById: staffId,
        notifiedBy: { name: 'Test Staff' },
      };

      mockPrismaService.waitlistEntry.findUnique.mockResolvedValue(mockEntry);
      mockPrismaService.waitlistEntry.update.mockResolvedValue(mockUpdatedEntry);

      const result = await service.updateWaitlistEntry(entryId, restaurantId, updateDto, staffId);

      expect(mockPrismaService.waitlistEntry.update).toHaveBeenCalledWith({
        where: { id: entryId },
        data: expect.objectContaining({
          status: WaitlistStatus.NOTIFIED,
          notifiedAt: expect.any(Date),
          notifiedById: staffId,
        }),
        include: expect.any(Object),
      });

      expect(result.status).toBe(WaitlistStatus.NOTIFIED);
    });

    it('should throw NotFoundException for non-existent entry', async () => {
      mockPrismaService.waitlistEntry.findUnique.mockResolvedValue(null);

      await expect(
        service.updateWaitlistEntry('invalid-id', 'rest-1', { status: WaitlistStatus.NOTIFIED }, 'staff-1')
      ).toThrow(NotFoundException);
    });
  });

  describe('seatFromWaitlist', () => {
    const entryId = 'entry-1';
    const tableId = 'table-1';
    const restaurantId = 'rest-1';
    const staffId = 'staff-1';

    it('should seat guest successfully', async () => {
      const mockEntry = {
        id: entryId,
        restaurantId,
        guestName: 'John Doe',
        partySize: 4,
        phoneNumber: '+1234567890',
        status: WaitlistStatus.WAITING,
      };

      const mockTable = {
        id: tableId,
        restaurantId,
        name: 'Table 1',
        capacity: 6,
        status: 'available',
      };

      const mockUpdatedEntry = {
        ...mockEntry,
        status: WaitlistStatus.SEATED,
        seatedAt: new Date(),
        seatedById: staffId,
        seatedBy: { name: 'Test Staff' },
      };

      const mockUpdatedTable = {
        ...mockTable,
        status: 'occupied',
      };

      mockReservationService.checkTableAvailabilityForTime.mockResolvedValue({
        isAvailable: true,
        reason: '',
      });

      (mockPrismaService.$transaction as jest.Mock).mockImplementation(async (callback) => {
        mockPrismaService.waitlistEntry.findUnique.mockResolvedValue(mockEntry);
        mockPrismaService.table.findUnique.mockResolvedValue(mockTable);
        mockPrismaService.waitlistEntry.update.mockResolvedValue(mockUpdatedEntry);
        mockPrismaService.table.update.mockResolvedValue(mockUpdatedTable);

        return callback(mockPrismaService);
      });

      const result = await service.seatFromWaitlist(entryId, tableId, restaurantId, staffId);

      expect(result.waitlistEntry.status).toBe(WaitlistStatus.SEATED);
      expect(result.tableAssignment.tableId).toBe(tableId);
      expect(mockKafkaService.publishWaitlistEntrySeated).toHaveBeenCalled();
    });

    it('should throw BadRequestException for empty tableId', async () => {
      await expect(
        service.seatFromWaitlist(entryId, '', restaurantId, staffId)
      ).toThrow(BadRequestException);
    });

    it('should throw NotFoundException for non-existent entry', async () => {
      (mockPrismaService.$transaction as jest.Mock).mockImplementation(async (callback) => {
        mockPrismaService.waitlistEntry.findUnique.mockResolvedValue(null);
        return callback(mockPrismaService);
      });

      await expect(
        service.seatFromWaitlist(entryId, tableId, restaurantId, staffId)
      ).toThrow(NotFoundException);
    });

    it('should throw ConflictException for unavailable table', async () => {
      const mockTable = {
        id: tableId,
        restaurantId,
        name: 'Table 1',
        capacity: 6,
        status: 'occupied', // Not available
      };

      (mockPrismaService.$transaction as jest.Mock).mockImplementation(async (callback) => {
        mockPrismaService.waitlistEntry.findUnique.mockResolvedValue({
          id: entryId,
          restaurantId,
          status: WaitlistStatus.WAITING,
        });
        mockPrismaService.table.findUnique.mockResolvedValue(mockTable);
        return callback(mockPrismaService);
      });

      await expect(
        service.seatFromWaitlist(entryId, tableId, restaurantId, staffId)
      ).toThrow(ConflictException);
    });
  });

  describe('removeFromWaitlist', () => {
    it('should mark entry as left', async () => {
      const entryId = 'entry-1';
      const restaurantId = 'rest-1';

      const mockEntry = {
        id: entryId,
        restaurantId,
        guestName: 'John Doe',
        status: WaitlistStatus.WAITING,
      };

      mockPrismaService.waitlistEntry.findUnique.mockResolvedValue(mockEntry);
      mockPrismaService.waitlistEntry.update.mockResolvedValue({
        ...mockEntry,
        status: WaitlistStatus.LEFT,
        leftAt: new Date(),
      });

      await service.removeFromWaitlist(entryId, restaurantId);

      expect(mockPrismaService.waitlistEntry.update).toHaveBeenCalledWith({
        where: { id: entryId },
        data: {
          status: WaitlistStatus.LEFT,
          leftAt: expect.any(Date),
        },
      });

      expect(mockKafkaService.publishWaitlistEntryRemoved).toHaveBeenCalled();
    });

    it('should throw NotFoundException for non-existent entry', async () => {
      mockPrismaService.waitlistEntry.findUnique.mockResolvedValue(null);

      await expect(
        service.removeFromWaitlist('invalid-id', 'rest-1')
      ).toThrow(NotFoundException);
    });
  });
});
