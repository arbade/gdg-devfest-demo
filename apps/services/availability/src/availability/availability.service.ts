import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { AvailabilityResponseDto, TimeSlotDto } from './dto';
import {
  SpecialHours,
  TableWithCombinations,
  TableCombination,
  PeakHourConfig,
} from './interfaces';

/**
 * Cache TTL for availability data (30 seconds)
 */
const AVAILABILITY_CACHE_TTL = 30;

/**
 * Default settings for restaurants without custom configuration
 */
const DEFAULT_SETTINGS = {
  minPartySize: 1,
  maxPartySize: 10,
  defaultDuration: 90, // minutes
  slotInterval: 15, // minutes
  advanceBookingDays: 30,
  bufferMinutes: 15, // buffer between reservations
  leadTimeMinutes: 60, // minimum time before slot start for booking
  allowTableCombination: false, // whether to allow combining tables
};

interface OperatingHoursEntry {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  isClosed: boolean;
}

interface TableInfo {
  id: string;
  capacity: number;
  minCapacity: number;
}

interface ReservationInfo {
  tableId: string | null;
  slotStart: Date;
  slotEnd: Date;
}

interface RestaurantSettings {
  minPartySize: number;
  maxPartySize: number;
  defaultDuration: number;
  slotInterval: number;
  advanceBookingDays: number;
  bufferMinutes?: number;
  leadTimeMinutes?: number;
  allowTableCombination?: boolean;
}

/**
 * Availability Service
 * Calculates available time slots for restaurant reservations
 */
@Injectable()
export class AvailabilityService {
  private readonly logger = new Logger(AvailabilityService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /**
   * Get available time slots for a restaurant on a specific date
   * @param restaurantId Restaurant UUID
   * @param date Date string (YYYY-MM-DD)
   * @param partySize Number of guests
   * @param duration Optional custom duration in minutes
   * @param sessionId Optional session ID - if provided, user's own held slot won't be marked as held
   * @returns Availability response with slots
   */
  async getAvailability(
    restaurantId: string,
    date: string,
    partySize: number,
    duration?: number,
    sessionId?: string,
  ): Promise<AvailabilityResponseDto> {
    const startTime = Date.now();

    // Check cache first (skip when sessionId provided - held status is per-session)
    const cacheKey = this.getCacheKey(restaurantId, date, partySize);
    if (!sessionId) {
      const cached = await this.redis.getJson<AvailabilityResponseDto>(cacheKey);
      if (cached) {
        const elapsed = Date.now() - startTime;
        this.logger.debug(`Cache hit for ${cacheKey} (${elapsed}ms)`);
        return cached;
      }
      this.logger.debug(`Cache miss for ${cacheKey}`);
    } else {
      this.logger.debug(`Skipping cache for sessionId request`);
    }

    // Validate date
    const requestedDate = this.parseDate(date);
    this.validateDate(requestedDate);

    // Get restaurant with tables
    const restaurant = await this.getRestaurantWithDetails(restaurantId);
    if (!restaurant) {
      throw new NotFoundException({
        code: 'RESTAURANT_NOT_FOUND',
        message: 'Restaurant not found',
        details: { restaurantId },
      });
    }

    // Get settings with defaults
    const settings = this.getSettings(restaurant.settings as Record<string, unknown> | null);

    // Validate advance booking limit
    this.validateAdvanceBooking(requestedDate, settings);

    // Validate party size
    this.validatePartySize(partySize, settings);

    // Check for special hours first (holiday closures, events, etc.)
    const specialHours = this.parseSpecialHours(restaurant.settings as Record<string, unknown> | null);
    const specialHoursForDate = this.getSpecialHoursForDate(specialHours, date);

    // If there are special hours for this date, use them
    let effectiveHours: OperatingHoursEntry | null = null;

    if (specialHoursForDate) {
      if (specialHoursForDate.isClosed) {
        // Restaurant is closed on this special date
        const response: AvailabilityResponseDto = {
          restaurantId,
          date,
          partySize,
          slots: [],
        };
        await this.cacheResponse(cacheKey, response);
        return response;
      }
      // Use special hours
      effectiveHours = {
        dayOfWeek: requestedDate.getDay(),
        openTime: specialHoursForDate.openTime || '00:00',
        closeTime: specialHoursForDate.closeTime || '23:59',
        isClosed: false,
      };
    } else {
      // Fall back to regular operating hours
      const operatingHours = this.parseOperatingHours(restaurant.operatingHours);
      const dayOfWeek = requestedDate.getDay();
      effectiveHours = this.getOperatingHoursForDay(operatingHours, dayOfWeek);
    }

    // If restaurant is closed, return empty slots
    if (!effectiveHours || effectiveHours.isClosed) {
      const response: AvailabilityResponseDto = {
        restaurantId,
        date,
        partySize,
        slots: [],
      };
      await this.cacheResponse(cacheKey, response);
      return response;
    }

    // Get eligible tables for party size
    // Using minCapacity and capacity as party size range
    let eligibleTables = this.filterTablesByPartySize(
      restaurant.tables,
      partySize,
    );

    // Check for table combinations if enabled and no single table fits
    let tableCombinations: TableCombination[] = [];
    if (
      settings.allowTableCombination &&
      eligibleTables.length === 0 &&
      partySize > 0
    ) {
      // Parse tables with combination info from settings
      const tablesWithCombinations = this.parseTablesWithCombinations(
        restaurant.tables,
        restaurant.settings as Record<string, unknown> | null,
      );
      tableCombinations = this.findTableCombinations(
        tablesWithCombinations,
        partySize,
      );
    }

    // Get existing reservations for the date (if reservation table exists)
    const reservations = await this.getReservationsForDate(
      restaurantId,
      requestedDate,
    );

    // Generate time slots with peak hour support
    const slotDuration = duration || settings.defaultDuration;
    const slots = this.generateTimeSlots(
      effectiveHours,
      settings,
      requestedDate,
      slotDuration,
      restaurant.settings as Record<string, unknown> | null,
    );

    // Calculate availability for each slot
    // Filter out slots during peak hours where party size is below minimum
    const peakHours = this.parsePeakHours(
      restaurant.settings as Record<string, unknown> | null,
    );
    const slotsWithAvailability = this.calculateSlotAvailability(
      slots,
      eligibleTables,
      reservations,
      settings.bufferMinutes || DEFAULT_SETTINGS.bufferMinutes,
      tableCombinations,
    );

    // Apply peak hour party size restrictions
    const slotsWithPeakHourFilter = this.applyPeakHourRestrictions(
      slotsWithAvailability,
      peakHours,
      partySize,
    );

    // Filter out past slots and slots within lead time
    const futureSlots = this.filterPastSlots(
      slotsWithPeakHourFilter,
      settings.leadTimeMinutes || DEFAULT_SETTINGS.leadTimeMinutes,
    );

    // Mark held slots (Story 4.4)
    // This checks Redis for active holds from the reservation service
    const slotsWithHoldStatus = await this.markHeldSlots(
      restaurantId,
      futureSlots,
      sessionId,
    );

    const response: AvailabilityResponseDto = {
      restaurantId,
      date,
      partySize,
      slots: slotsWithHoldStatus,
    };

    // Only cache when no sessionId (held status is per-session)
    if (!sessionId) {
      await this.cacheResponse(cacheKey, response);
    }

    // Log performance metrics
    const elapsed = Date.now() - startTime;
    if (elapsed > 200) {
      this.logger.warn(
        `Slow availability query for ${restaurantId}/${date}: ${elapsed}ms`,
      );
    } else {
      this.logger.debug(
        `Availability query completed for ${restaurantId}/${date}: ${elapsed}ms`,
      );
    }

    return response;
  }

  /**
   * Hold a slot (acquire distributed lock)
   * Used when user starts booking process
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @param ttlSeconds Lock TTL in seconds (default 180 = 3 minutes)
   * @returns true if slot was held, false if already held by another user
   */
  async holdSlot(
    restaurantId: string,
    slotStart: string,
    ttlSeconds: number = 180,
  ): Promise<boolean> {
    return this.redis.acquireSlotLock(restaurantId, slotStart, ttlSeconds);
  }

  /**
   * Release a held slot
   * Called when user cancels booking or booking completes
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   */
  async releaseSlot(restaurantId: string, slotStart: string): Promise<void> {
    await this.redis.releaseSlotLock(restaurantId, slotStart);
  }

  /**
   * Check if a slot is currently being held
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @returns true if slot is held
   */
  async isSlotHeld(restaurantId: string, slotStart: string): Promise<boolean> {
    return this.redis.isSlotLocked(restaurantId, slotStart);
  }

  /**
   * Extend a slot hold (extend TTL)
   * Called when user needs more time during booking
   * @param restaurantId Restaurant UUID
   * @param slotStart Slot start time as ISO string
   * @param ttlSeconds New TTL in seconds
   * @returns true if extended, false if hold doesn't exist
   */
  async extendSlotHold(
    restaurantId: string,
    slotStart: string,
    ttlSeconds: number,
  ): Promise<boolean> {
    return this.redis.extendSlotLock(restaurantId, slotStart, ttlSeconds);
  }

  /**
   * Mark held slots in availability response (Story 4.4)
   * Uses batch Redis operations (MGET) for O(2) instead of O(N*2) calls
   * @param restaurantId Restaurant UUID
   * @param slots Time slots to check
   * @param sessionId Optional - if provided, user's own held slot won't be marked as held
   * @returns Slots with isHeld populated
   */
  private async markHeldSlots(
    restaurantId: string,
    slots: TimeSlotDto[],
    sessionId?: string,
  ): Promise<TimeSlotDto[]> {
    if (slots.length === 0) {
      return slots;
    }

    // Extract all slot times for batch query
    const slotTimes = slots.map((slot) => slot.startTime);

    // Batch check all holds in a single MGET operation - O(1) instead of O(N)
    const holdStatusMap = await this.redis.batchCheckReservationHolds(
      restaurantId,
      slotTimes,
    );

    // If sessionId provided and there are held slots, batch get hold info
    let holdDataMap: Map<string, { sessionId?: string } | null> | null = null;
    if (sessionId) {
      const heldSlotTimes = slotTimes.filter((time) => holdStatusMap.get(time));
      if (heldSlotTimes.length > 0) {
        holdDataMap = await this.redis.batchGetSlotLockData(
          restaurantId,
          heldSlotTimes,
        );
      }
    }

    // Map slots with hold status using the pre-fetched data
    return slots.map((slot) => {
      const isHeld = holdStatusMap.get(slot.startTime) || false;

      // If held and we have a sessionId, check if it's the user's own hold
      let effectiveIsHeld = isHeld;
      if (isHeld && sessionId && holdDataMap) {
        const holdData = holdDataMap.get(slot.startTime);
        if (holdData?.sessionId === sessionId) {
          effectiveIsHeld = false; // User's own hold - don't mark as held for them
        }
      }

      return {
        ...slot,
        isHeld: effectiveIsHeld,
        // If slot is held by another user, mark as unavailable
        isAvailable: effectiveIsHeld ? false : slot.isAvailable,
      };
    });
  }

  /**
   * Invalidate cache for a restaurant (called when reservations change)
   * @param restaurantId Restaurant UUID
   * @param date Optional specific date to invalidate
   */
  async invalidateCache(restaurantId: string, date?: string): Promise<void> {
    const pattern = date
      ? `availability:${restaurantId}:${date}:*`
      : `availability:${restaurantId}:*`;
    const deleted = await this.redis.delPattern(pattern);
    this.logger.debug(`Invalidated ${deleted} cache entries for pattern ${pattern}`);
  }

  /**
   * Generate cache key for availability data
   */
  private getCacheKey(
    restaurantId: string,
    date: string,
    partySize: number,
  ): string {
    return `availability:${restaurantId}:${date}:${partySize}`;
  }

  /**
   * Cache availability response
   */
  private async cacheResponse(
    key: string,
    response: AvailabilityResponseDto,
  ): Promise<void> {
    await this.redis.setJson(key, response, AVAILABILITY_CACHE_TTL);
  }

  /**
   * Parse date string to Date object
   */
  private parseDate(dateString: string): Date {
    const date = new Date(dateString + 'T00:00:00');
    if (isNaN(date.getTime())) {
      throw new BadRequestException({
        code: 'INVALID_DATE_FORMAT',
        message: 'Invalid date format. Use YYYY-MM-DD.',
        details: { date: dateString },
      });
    }
    return date;
  }

  /**
   * Validate that date is not in the past
   */
  private validateDate(date: Date): void {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (date < today) {
      throw new BadRequestException({
        code: 'DATE_IN_PAST',
        message: 'Cannot check availability for past dates',
        details: { date: date.toISOString().split('T')[0] },
      });
    }
  }

  /**
   * Validate that date is not too far in the future (advance booking limit)
   * @param date Requested date
   * @param settings Restaurant settings containing advanceBookingDays
   */
  private validateAdvanceBooking(date: Date, settings: RestaurantSettings): void {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const maxDate = new Date(today);
    maxDate.setDate(maxDate.getDate() + settings.advanceBookingDays);

    if (date > maxDate) {
      throw new BadRequestException({
        code: 'DATE_TOO_FAR_ADVANCE',
        message: `Cannot book more than ${settings.advanceBookingDays} days in advance`,
        details: {
          requestedDate: date.toISOString().split('T')[0],
          maxBookingDate: maxDate.toISOString().split('T')[0],
          advanceBookingDays: settings.advanceBookingDays,
        },
      });
    }
  }

  /**
   * Validate party size against restaurant settings
   */
  private validatePartySize(partySize: number, settings: RestaurantSettings): void {
    if (partySize < settings.minPartySize) {
      throw new BadRequestException({
        code: 'PARTY_SIZE_TOO_SMALL',
        message: `Party size must be at least ${settings.minPartySize}`,
        details: { partySize, minPartySize: settings.minPartySize },
      });
    }
    if (partySize > settings.maxPartySize) {
      throw new BadRequestException({
        code: 'PARTY_SIZE_TOO_LARGE',
        message: `Party size cannot exceed ${settings.maxPartySize}`,
        details: { partySize, maxPartySize: settings.maxPartySize },
      });
    }
  }

  /**
   * Get restaurant settings with defaults
   */
  private getSettings(settings: Record<string, unknown> | null): RestaurantSettings {
    if (!settings) return DEFAULT_SETTINGS;
    return {
      minPartySize: (settings.minPartySize as number) || DEFAULT_SETTINGS.minPartySize,
      maxPartySize: (settings.maxPartySize as number) || DEFAULT_SETTINGS.maxPartySize,
      defaultDuration: (settings.defaultDuration as number) || DEFAULT_SETTINGS.defaultDuration,
      slotInterval: (settings.slotInterval as number) || DEFAULT_SETTINGS.slotInterval,
      advanceBookingDays: (settings.advanceBookingDays as number) || DEFAULT_SETTINGS.advanceBookingDays,
      bufferMinutes: (settings.bufferMinutes as number) || DEFAULT_SETTINGS.bufferMinutes,
      leadTimeMinutes: (settings.leadTimeMinutes as number) || DEFAULT_SETTINGS.leadTimeMinutes,
      allowTableCombination: (settings.allowTableCombination as boolean) ?? DEFAULT_SETTINGS.allowTableCombination,
    };
  }

  /**
   * Parse operating hours from JSON field
   */
  private parseOperatingHours(operatingHoursJson: unknown): OperatingHoursEntry[] {
    if (!operatingHoursJson) return [];
    if (Array.isArray(operatingHoursJson)) {
      return operatingHoursJson as OperatingHoursEntry[];
    }
    return [];
  }

  /**
   * Parse special hours from restaurant settings
   * @param settings Restaurant settings JSON
   * @returns Array of special hours configurations
   */
  private parseSpecialHours(settings: Record<string, unknown> | null): SpecialHours[] {
    if (!settings || !settings.specialHours) return [];
    if (Array.isArray(settings.specialHours)) {
      return settings.specialHours as SpecialHours[];
    }
    return [];
  }

  /**
   * Get special hours for a specific date
   * @param specialHours Array of special hours configurations
   * @param date Date string (YYYY-MM-DD)
   * @returns Special hours for the date, or null if no special hours
   */
  private getSpecialHoursForDate(
    specialHours: SpecialHours[],
    date: string,
  ): SpecialHours | null {
    return specialHours.find((sh) => sh.date === date) || null;
  }

  /**
   * Parse peak hour configurations from restaurant settings
   * @param settings Restaurant settings JSON
   * @returns Array of peak hour configurations
   */
  private parsePeakHours(settings: Record<string, unknown> | null): PeakHourConfig[] {
    if (!settings || !settings.peakHours) return [];
    if (Array.isArray(settings.peakHours)) {
      return settings.peakHours as PeakHourConfig[];
    }
    return [];
  }

  /**
   * Get peak hour config for a specific day and time
   * @param peakHours Array of peak hour configurations
   * @param dayOfWeek Day of week (0-6)
   * @param time Time string in HH:mm format
   * @returns Peak hour config if applicable, or null
   */
  getPeakHourConfig(
    peakHours: PeakHourConfig[],
    dayOfWeek: number,
    time: string,
  ): PeakHourConfig | null {
    const [hour, minute] = time.split(':').map(Number);
    const timeMinutes = hour * 60 + minute;

    for (const config of peakHours) {
      if (config.dayOfWeek !== dayOfWeek) continue;

      const [startHour, startMin] = config.startTime.split(':').map(Number);
      const [endHour, endMin] = config.endTime.split(':').map(Number);
      const startMinutes = startHour * 60 + startMin;
      const endMinutes = endHour * 60 + endMin;

      if (timeMinutes >= startMinutes && timeMinutes < endMinutes) {
        return config;
      }
    }

    return null;
  }

  /**
   * Check if a slot time falls within peak hours and get the config
   * @param settings Restaurant settings containing peak hours
   * @param slotTime Date object representing slot start time
   * @returns Peak hour config if applicable, or null
   */
  private getPeakHourConfigForSlot(
    settings: Record<string, unknown> | null,
    slotTime: Date,
  ): PeakHourConfig | null {
    const peakHours = this.parsePeakHours(settings);
    if (peakHours.length === 0) return null;

    const dayOfWeek = slotTime.getDay();
    const timeStr = `${slotTime.getHours().toString().padStart(2, '0')}:${slotTime.getMinutes().toString().padStart(2, '0')}`;

    return this.getPeakHourConfig(peakHours, dayOfWeek, timeStr);
  }

  /**
   * Get restaurant with tables
   * Optimized query: only selects fields needed for availability calculation
   */
  private async getRestaurantWithDetails(restaurantId: string) {
    return this.prisma.restaurant.findUnique({
      where: { id: restaurantId, deletedAt: null },
      select: {
        id: true,
        settings: true,
        operatingHours: true,
        tables: {
          where: { isActive: true },
          select: {
            id: true,
            capacity: true,
            minCapacity: true,
          },
        },
      },
    });
  }

  /**
   * Get operating hours for a specific day
   */
  private getOperatingHoursForDay(
    hours: OperatingHoursEntry[],
    dayOfWeek: number,
  ): OperatingHoursEntry | null {
    return hours.find((h) => h.dayOfWeek === dayOfWeek) || null;
  }

  /**
   * Filter tables by party size constraints
   * Uses minCapacity as minimum and capacity as maximum
   */
  private filterTablesByPartySize(
    tables: TableInfo[],
    partySize: number,
  ): TableInfo[] {
    return tables.filter(
      (table) =>
        table.minCapacity <= partySize && table.capacity >= partySize,
    );
  }

  /**
   * Get reservations for a specific date (excluding cancelled)
   * Note: This will return empty array until Reservation model is added in Story 4-3
   */
  private async getReservationsForDate(
    restaurantId: string,
    date: Date,
  ): Promise<ReservationInfo[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    // Check if reservation model exists in Prisma client
    // This is a temporary pattern until Story 4-3 adds the Reservation model
    const hasReservationModel = 'reservation' in this.prisma;

    if (!hasReservationModel) {
      this.logger.debug(
        'Reservation model not available - returning empty reservations (expected until Story 4-3)',
      );
      return [];
    }

    try {
      // Type-safe access using proper Prisma client extension pattern
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const prismaWithReservation = this.prisma as any;
      const reservations = await prismaWithReservation.reservation.findMany({
        where: {
          restaurantId,
          slotStart: {
            gte: startOfDay,
            lte: endOfDay,
          },
          status: {
            in: ['pending', 'confirmed', 'seated'],
          },
          cancelledAt: null,
        },
        select: {
          tableId: true,
          slotStart: true,
          slotEnd: true,
        },
      });
      return reservations;
    } catch (error) {
      // Log the actual error for debugging - don't silently swallow
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const errorName = error instanceof Error ? error.name : 'Error';

      // Distinguish between "table doesn't exist" errors and real database issues
      if (
        errorMessage.includes('does not exist') ||
        errorMessage.includes('Invalid `prisma') ||
        errorMessage.includes('Unknown arg')
      ) {
        this.logger.debug(
          `Reservation table not available yet: ${errorMessage}`,
        );
      } else {
        // This is a real database error - log at warn level
        this.logger.warn(
          `Failed to fetch reservations for restaurant ${restaurantId}: ${errorName} - ${errorMessage}`,
        );
      }

      return [];
    }
  }

  /**
   * Generate time slots based on operating hours
   * Supports peak hour duration overrides and midnight crossing
   * (e.g., restaurant open 6pm-2am spans two calendar days)
   */
  private generateTimeSlots(
    operatingHours: OperatingHoursEntry,
    settings: RestaurantSettings,
    date: Date,
    defaultDuration: number,
    restaurantSettings?: Record<string, unknown> | null,
  ): TimeSlotDto[] {
    if (operatingHours.isClosed) {
      return [];
    }

    const slots: TimeSlotDto[] = [];
    const [openHour, openMin] = operatingHours.openTime.split(':').map(Number);
    const [closeHour, closeMin] = operatingHours.closeTime.split(':').map(Number);

    // Parse peak hours if available
    const peakHours = restaurantSettings
      ? this.parsePeakHours(restaurantSettings)
      : [];

    // Start from opening time
    const current = new Date(date);
    current.setHours(openHour, openMin, 0, 0);

    // Closing time
    const closeTime = new Date(date);
    closeTime.setHours(closeHour, closeMin, 0, 0);

    // Handle midnight crossing: if close time is before or equal to open time,
    // the restaurant is open past midnight (e.g., 18:00-02:00)
    // In this case, add a day to the close time
    const crossesMidnight =
      closeHour < openHour || (closeHour === openHour && closeMin <= openMin);
    if (crossesMidnight) {
      closeTime.setDate(closeTime.getDate() + 1);
    }

    while (current < closeTime) {
      // Check if this slot falls within peak hours
      const peakConfig = this.getPeakHourConfigForSlot(restaurantSettings || null, current);

      // Use peak hour duration if specified, otherwise default
      const slotDuration = peakConfig?.duration || defaultDuration;

      const slotEnd = new Date(current);
      slotEnd.setMinutes(slotEnd.getMinutes() + slotDuration);

      // Only add slot if it ends before or at closing time
      if (slotEnd <= closeTime) {
        slots.push({
          startTime: current.toISOString(),
          endTime: slotEnd.toISOString(),
          availableTables: 0, // Calculated later
          isAvailable: false, // Calculated later
        });
      }

      // Move to next slot
      current.setMinutes(current.getMinutes() + settings.slotInterval);
    }

    return slots;
  }

  /**
   * Apply peak hour restrictions to slots
   * Marks slots as unavailable during peak hours if party size is below minimum
   */
  private applyPeakHourRestrictions(
    slots: TimeSlotDto[],
    peakHours: PeakHourConfig[],
    partySize: number,
  ): TimeSlotDto[] {
    if (peakHours.length === 0) return slots;

    return slots.map((slot) => {
      const slotTime = new Date(slot.startTime);
      const dayOfWeek = slotTime.getDay();
      const timeStr = `${slotTime.getHours().toString().padStart(2, '0')}:${slotTime.getMinutes().toString().padStart(2, '0')}`;

      const peakConfig = this.getPeakHourConfig(peakHours, dayOfWeek, timeStr);

      // If during peak hours and party size is below minimum, mark as unavailable
      if (peakConfig?.minPartySize && partySize < peakConfig.minPartySize) {
        return {
          ...slot,
          isAvailable: false,
          availableTables: 0,
        };
      }

      return slot;
    });
  }

  /**
   * Calculate availability for each slot based on reservations
   * Supports both individual tables and table combinations
   */
  private calculateSlotAvailability(
    slots: TimeSlotDto[],
    eligibleTables: TableInfo[],
    reservations: ReservationInfo[],
    bufferMinutes: number,
    tableCombinations: TableCombination[] = [],
  ): TimeSlotDto[] {
    return slots.map((slot) => {
      const slotStart = new Date(slot.startTime);
      const slotEnd = new Date(slot.endTime);

      // Add buffer to slot for conflict detection
      const slotStartWithBuffer = new Date(slotStart);
      slotStartWithBuffer.setMinutes(slotStartWithBuffer.getMinutes() - bufferMinutes);
      const slotEndWithBuffer = new Date(slotEnd);
      slotEndWithBuffer.setMinutes(slotEndWithBuffer.getMinutes() + bufferMinutes);

      // Helper to check if a table has conflicts
      const hasTableConflict = (tableId: string): boolean => {
        return reservations.some((res) => {
          if (res.tableId !== null && res.tableId !== tableId) {
            return false;
          }
          const resStart = new Date(res.slotStart);
          const resEnd = new Date(res.slotEnd);
          return slotStartWithBuffer < resEnd && slotEndWithBuffer > resStart;
        });
      };

      // Count available individual tables
      const availableIndividualTables = eligibleTables.filter(
        (table) => !hasTableConflict(table.id),
      ).length;

      // Count available table combinations
      const availableCombinations = tableCombinations.filter((combination) => {
        // A combination is available if ALL tables in it are free
        return combination.tableIds.every((tableId) => !hasTableConflict(tableId));
      }).length;

      // Total availability is individual tables + combinations
      const availableTables = availableIndividualTables + availableCombinations;

      return {
        ...slot,
        availableTables,
        isAvailable: availableTables > 0,
      };
    });
  }

  /**
   * Parse tables with combination information from settings
   * @param tables Basic table info from database
   * @param settings Restaurant settings containing table combination config
   * @returns Tables enhanced with combination info
   */
  private parseTablesWithCombinations(
    tables: TableInfo[],
    settings: Record<string, unknown> | null,
  ): TableWithCombinations[] {
    const tableCombinationConfig = settings?.tableCombinations as
      | Record<string, string[]>
      | undefined;

    return tables.map((table) => ({
      ...table,
      combinableWith: tableCombinationConfig?.[table.id] || [],
    }));
  }

  /**
   * Find valid table combinations that can accommodate the party size
   * @param tables Tables with combination information
   * @param partySize Number of guests to accommodate
   * @returns Array of valid table combinations
   */
  findTableCombinations(
    tables: TableWithCombinations[],
    partySize: number,
  ): TableCombination[] {
    const combinations: TableCombination[] = [];
    const tableMap = new Map(tables.map((t) => [t.id, t]));

    // Try to find pairs of combinable tables
    for (const table of tables) {
      if (!table.combinableWith || table.combinableWith.length === 0) continue;

      for (const partnerId of table.combinableWith) {
        const partner = tableMap.get(partnerId);
        if (!partner) continue;

        // Ensure we only add each combination once (by sorting IDs)
        const sortedIds = [table.id, partnerId].sort();
        const combinationKey = sortedIds.join('-');

        // Check if this combination already exists
        if (
          combinations.some(
            (c) => c.tableIds.sort().join('-') === combinationKey,
          )
        ) {
          continue;
        }

        // Check if partner can be combined with this table (bidirectional)
        if (!partner.combinableWith?.includes(table.id)) continue;

        const totalCapacity = table.capacity + partner.capacity;
        const minCapacity = Math.min(table.minCapacity, partner.minCapacity);

        // Check if combination can accommodate the party
        if (totalCapacity >= partySize && minCapacity <= partySize) {
          combinations.push({
            tableIds: sortedIds,
            totalCapacity,
            minCapacity,
          });
        }
      }
    }

    return combinations;
  }

  /**
   * Filter out slots that are in the past or within lead time window
   * @param slots Time slots to filter
   * @param leadTimeMinutes Minimum minutes before a slot can be booked
   */
  private filterPastSlots(
    slots: TimeSlotDto[],
    leadTimeMinutes: number,
  ): TimeSlotDto[] {
    const now = new Date();
    const earliestBookableTime = new Date(now);
    earliestBookableTime.setMinutes(
      earliestBookableTime.getMinutes() + leadTimeMinutes,
    );

    return slots.filter(
      (slot) => new Date(slot.startTime) >= earliestBookableTime,
    );
  }

  /**
   * Get the earliest available booking time based on lead time
   * @param leadTimeMinutes Lead time in minutes
   * @returns Earliest bookable time as Date
   */
  getEarliestAvailableTime(leadTimeMinutes?: number): Date {
    const effectiveLeadTime = leadTimeMinutes ?? DEFAULT_SETTINGS.leadTimeMinutes;
    const now = new Date();
    const earliest = new Date(now);
    earliest.setMinutes(earliest.getMinutes() + effectiveLeadTime);
    return earliest;
  }
}
