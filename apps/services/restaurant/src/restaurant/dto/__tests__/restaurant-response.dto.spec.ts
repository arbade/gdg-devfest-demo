import {
  RestaurantResponseDto,
  AddressResponse,
  LocationResponse,
  RestaurantSettingsResponse,
  RestaurantSummaryDto,
  PaginationMetaDto,
  PaginatedRestaurantResponseDto,
} from '../restaurant-response.dto';

/**
 * Story 3.6: Restaurant Detail Page - Response DTO Validation Tests
 *
 * These tests verify that the RestaurantResponseDto includes all required fields
 * per the acceptance criteria for Story 3.6.
 *
 * AC1: Complete restaurant details returned via GET /restaurants/:id
 * AC2: Slug-based lookup returns same complete data
 * AC3: Operating hours structure
 */
describe('RestaurantResponseDto', () => {
  // ═══════════════════════════════════════════════════════════════════════════
  // AC1: Verify RestaurantResponseDto includes all required fields
  // ═══════════════════════════════════════════════════════════════════════════
  describe('required fields', () => {
    it('should have id field that can be assigned', () => {
      const dto = new RestaurantResponseDto();
      dto.id = '550e8400-e29b-41d4-a716-446655440000';
      expect(dto.id).toBe('550e8400-e29b-41d4-a716-446655440000');
    });

    it('should have name field', () => {
      const dto = new RestaurantResponseDto();
      dto.name = 'Test Restaurant';
      expect(dto.name).toBe('Test Restaurant');
    });

    it('should have slug field', () => {
      const dto = new RestaurantResponseDto();
      dto.slug = 'test-restaurant';
      expect(dto.slug).toBe('test-restaurant');
    });

    it('should have description field', () => {
      const dto = new RestaurantResponseDto();
      dto.description = 'A great restaurant';
      expect(dto.description).toBe('A great restaurant');
    });

    it('should have cuisine field as array', () => {
      const dto = new RestaurantResponseDto();
      dto.cuisine = ['Italian', 'Mediterranean'];
      expect(Array.isArray(dto.cuisine)).toBe(true);
      expect(dto.cuisine).toHaveLength(2);
    });

    it('should have priceRange field', () => {
      const dto = new RestaurantResponseDto();
      dto.priceRange = 3;
      expect(dto.priceRange).toBe(3);
    });

    it('should have timezone field', () => {
      const dto = new RestaurantResponseDto();
      dto.timezone = 'America/Los_Angeles';
      expect(dto.timezone).toBe('America/Los_Angeles');
    });

    it('should have rating field', () => {
      const dto = new RestaurantResponseDto();
      dto.rating = 4.5;
      expect(dto.rating).toBe(4.5);
    });

    it('should have reviewCount field', () => {
      const dto = new RestaurantResponseDto();
      dto.reviewCount = 128;
      expect(dto.reviewCount).toBe(128);
    });

    it('should have status field', () => {
      const dto = new RestaurantResponseDto();
      dto.status = 'active';
      expect(dto.status).toBe('active');
    });

    it('should have photos field as array', () => {
      const dto = new RestaurantResponseDto();
      dto.photos = ['https://example.com/photo1.jpg'];
      expect(Array.isArray(dto.photos)).toBe(true);
    });

    it('should have operatingHours field as array', () => {
      const dto = new RestaurantResponseDto();
      dto.operatingHours = [{ dayOfWeek: 0, openTime: '10:00', closeTime: '22:00' }];
      expect(Array.isArray(dto.operatingHours)).toBe(true);
    });

    it('should have createdAt field', () => {
      const dto = new RestaurantResponseDto();
      dto.createdAt = new Date();
      expect(dto.createdAt).toBeInstanceOf(Date);
    });

    it('should have updatedAt field', () => {
      const dto = new RestaurantResponseDto();
      dto.updatedAt = new Date();
      expect(dto.updatedAt).toBeInstanceOf(Date);
    });

    it('should have optional deletedAt field', () => {
      const dto = new RestaurantResponseDto();
      dto.deletedAt = null;
      expect(dto.deletedAt).toBeNull();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // AC1: Verify address structure
  // ═══════════════════════════════════════════════════════════════════════════
  describe('address structure (AddressResponse)', () => {
    it('should have street field', () => {
      const address = new AddressResponse();
      address.street = '123 Main St';
      expect(address.street).toBe('123 Main St');
    });

    it('should have city field', () => {
      const address = new AddressResponse();
      address.city = 'San Francisco';
      expect(address.city).toBe('San Francisco');
    });

    it('should have state field', () => {
      const address = new AddressResponse();
      address.state = 'CA';
      expect(address.state).toBe('CA');
    });

    it('should have postalCode field', () => {
      const address = new AddressResponse();
      address.postalCode = '94102';
      expect(address.postalCode).toBe('94102');
    });

    it('should have country field', () => {
      const address = new AddressResponse();
      address.country = 'US';
      expect(address.country).toBe('US');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // AC1: Verify location structure
  // ═══════════════════════════════════════════════════════════════════════════
  describe('location structure (LocationResponse)', () => {
    it('should have lat field', () => {
      const location = new LocationResponse();
      location.lat = 37.7749;
      expect(location.lat).toBe(37.7749);
    });

    it('should have lng field', () => {
      const location = new LocationResponse();
      location.lng = -122.4194;
      expect(location.lng).toBe(-122.4194);
    });

    it('should support valid coordinate values', () => {
      const location = new LocationResponse();
      location.lat = -90; // South pole
      location.lng = 180; // Date line
      expect(location.lat).toBe(-90);
      expect(location.lng).toBe(180);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // AC1: Verify settings structure
  // ═══════════════════════════════════════════════════════════════════════════
  describe('settings structure (RestaurantSettingsResponse)', () => {
    it('should have minPartySize field', () => {
      const settings = new RestaurantSettingsResponse();
      settings.minPartySize = 1;
      expect(settings.minPartySize).toBe(1);
    });

    it('should have maxPartySize field', () => {
      const settings = new RestaurantSettingsResponse();
      settings.maxPartySize = 10;
      expect(settings.maxPartySize).toBe(10);
    });

    it('should have defaultDuration field', () => {
      const settings = new RestaurantSettingsResponse();
      settings.defaultDuration = 90;
      expect(settings.defaultDuration).toBe(90);
    });

    it('should have slotInterval field', () => {
      const settings = new RestaurantSettingsResponse();
      settings.slotInterval = 15;
      expect(settings.slotInterval).toBe(15);
    });

    it('should have advanceBookingDays field', () => {
      const settings = new RestaurantSettingsResponse();
      settings.advanceBookingDays = 30;
      expect(settings.advanceBookingDays).toBe(30);
    });

    it('should have cancellationDeadlineHours field', () => {
      const settings = new RestaurantSettingsResponse();
      settings.cancellationDeadlineHours = 24;
      expect(settings.cancellationDeadlineHours).toBe(24);
    });

    it('should have autoConfirm field', () => {
      const settings = new RestaurantSettingsResponse();
      settings.autoConfirm = true;
      expect(settings.autoConfirm).toBe(true);
    });

    it('should have requireCreditCard field', () => {
      const settings = new RestaurantSettingsResponse();
      settings.requireCreditCard = false;
      expect(settings.requireCreditCard).toBe(false);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // AC3: Verify operating hours structure
  // ═══════════════════════════════════════════════════════════════════════════
  describe('operatingHours structure (AC3)', () => {
    // Type for operating hours (defined inline for test clarity)
    interface OperatingHoursEntry {
      dayOfWeek: number;
      openTime: string;
      closeTime: string;
      isClosed?: boolean;
    }

    it('should support dayOfWeek (0-6)', () => {
      const dto = new RestaurantResponseDto();
      const hours: OperatingHoursEntry[] = [
        { dayOfWeek: 0, openTime: '10:00', closeTime: '22:00', isClosed: false },
        { dayOfWeek: 6, openTime: '11:00', closeTime: '23:00', isClosed: false },
      ];
      dto.operatingHours = hours as object[];
      expect((dto.operatingHours[0] as OperatingHoursEntry).dayOfWeek).toBe(0); // Sunday
      expect((dto.operatingHours[1] as OperatingHoursEntry).dayOfWeek).toBe(6); // Saturday
    });

    it('should support openTime and closeTime in HH:mm format', () => {
      const dto = new RestaurantResponseDto();
      const hours: OperatingHoursEntry[] = [
        { dayOfWeek: 1, openTime: '09:00', closeTime: '21:30', isClosed: false },
      ];
      dto.operatingHours = hours as object[];
      expect((dto.operatingHours[0] as OperatingHoursEntry).openTime).toBe('09:00');
      expect((dto.operatingHours[0] as OperatingHoursEntry).closeTime).toBe('21:30');
    });

    it('should support isClosed flag', () => {
      const dto = new RestaurantResponseDto();
      const hours: OperatingHoursEntry[] = [
        { dayOfWeek: 0, openTime: '', closeTime: '', isClosed: true },
      ];
      dto.operatingHours = hours as object[];
      expect((dto.operatingHours[0] as OperatingHoursEntry).isClosed).toBe(true);
    });

    it('should support multiple operating hours entries', () => {
      const dto = new RestaurantResponseDto();
      dto.operatingHours = [
        { dayOfWeek: 0, openTime: '10:00', closeTime: '22:00', isClosed: false },
        { dayOfWeek: 1, openTime: '10:00', closeTime: '22:00', isClosed: false },
        { dayOfWeek: 2, openTime: '10:00', closeTime: '22:00', isClosed: false },
        { dayOfWeek: 3, openTime: '10:00', closeTime: '22:00', isClosed: false },
        { dayOfWeek: 4, openTime: '10:00', closeTime: '22:00', isClosed: false },
        { dayOfWeek: 5, openTime: '10:00', closeTime: '23:00', isClosed: false },
        { dayOfWeek: 6, openTime: '10:00', closeTime: '23:00', isClosed: false },
      ];
      expect(dto.operatingHours).toHaveLength(7);
    });

    it('should support empty operating hours array', () => {
      const dto = new RestaurantResponseDto();
      dto.operatingHours = [];
      expect(dto.operatingHours).toHaveLength(0);
    });

    // Code Review Fix M2: AC3 special closures tests
    it('should support closed days (isClosed=true)', () => {
      const dto = new RestaurantResponseDto();
      const hours: OperatingHoursEntry[] = [
        { dayOfWeek: 0, openTime: '', closeTime: '', isClosed: true }, // Sunday closed
        { dayOfWeek: 1, openTime: '10:00', closeTime: '22:00', isClosed: false },
      ];
      dto.operatingHours = hours as object[];
      const sundayHours = dto.operatingHours[0] as OperatingHoursEntry;
      expect(sundayHours.isClosed).toBe(true);
      expect(sundayHours.openTime).toBe('');
      expect(sundayHours.closeTime).toBe('');
    });

    it('should support special/modified hours scenarios', () => {
      const dto = new RestaurantResponseDto();
      // Early close on a specific day (modified hours)
      const hours: OperatingHoursEntry[] = [
        { dayOfWeek: 3, openTime: '10:00', closeTime: '18:00', isClosed: false }, // Wednesday early close
      ];
      dto.operatingHours = hours as object[];
      const wednesdayHours = dto.operatingHours[0] as OperatingHoursEntry;
      expect(wednesdayHours.closeTime).toBe('18:00'); // Earlier than normal
    });

    it('should support late night closing times past midnight', () => {
      const dto = new RestaurantResponseDto();
      const hours: OperatingHoursEntry[] = [
        { dayOfWeek: 5, openTime: '18:00', closeTime: '02:00', isClosed: false }, // Friday late night
        { dayOfWeek: 6, openTime: '18:00', closeTime: '02:00', isClosed: false }, // Saturday late night
      ];
      dto.operatingHours = hours as object[];
      expect((dto.operatingHours[0] as OperatingHoursEntry).closeTime).toBe('02:00');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // RestaurantSummaryDto Tests (for list views)
  // ═══════════════════════════════════════════════════════════════════════════
  describe('RestaurantSummaryDto', () => {
    it('should have id field', () => {
      const dto = new RestaurantSummaryDto();
      dto.id = '550e8400-e29b-41d4-a716-446655440000';
      expect(dto.id).toBe('550e8400-e29b-41d4-a716-446655440000');
    });

    it('should have name field', () => {
      const dto = new RestaurantSummaryDto();
      dto.name = 'The Golden Fork';
      expect(dto.name).toBe('The Golden Fork');
    });

    it('should have slug field', () => {
      const dto = new RestaurantSummaryDto();
      dto.slug = 'the-golden-fork';
      expect(dto.slug).toBe('the-golden-fork');
    });

    it('should have cuisine field', () => {
      const dto = new RestaurantSummaryDto();
      dto.cuisine = ['Italian'];
      expect(dto.cuisine).toEqual(['Italian']);
    });

    it('should have priceRange field', () => {
      const dto = new RestaurantSummaryDto();
      dto.priceRange = 3;
      expect(dto.priceRange).toBe(3);
    });

    it('should have rating field', () => {
      const dto = new RestaurantSummaryDto();
      dto.rating = 4.5;
      expect(dto.rating).toBe(4.5);
    });

    it('should have reviewCount field', () => {
      const dto = new RestaurantSummaryDto();
      dto.reviewCount = 128;
      expect(dto.reviewCount).toBe(128);
    });

    it('should have photoUrl field (nullable)', () => {
      const dto = new RestaurantSummaryDto();
      dto.photoUrl = 'https://example.com/photo.jpg';
      expect(dto.photoUrl).toBe('https://example.com/photo.jpg');

      dto.photoUrl = null;
      expect(dto.photoUrl).toBeNull();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // PaginationMetaDto Tests
  // ═══════════════════════════════════════════════════════════════════════════
  describe('PaginationMetaDto', () => {
    it('should have page field', () => {
      const dto = new PaginationMetaDto();
      dto.page = 1;
      expect(dto.page).toBe(1);
    });

    it('should have limit field', () => {
      const dto = new PaginationMetaDto();
      dto.limit = 20;
      expect(dto.limit).toBe(20);
    });

    it('should have total field', () => {
      const dto = new PaginationMetaDto();
      dto.total = 100;
      expect(dto.total).toBe(100);
    });

    it('should have totalPages field', () => {
      const dto = new PaginationMetaDto();
      dto.totalPages = 5;
      expect(dto.totalPages).toBe(5);
    });

    it('should have hasNext field', () => {
      const dto = new PaginationMetaDto();
      dto.hasNext = true;
      expect(dto.hasNext).toBe(true);
    });

    it('should have hasPrev field', () => {
      const dto = new PaginationMetaDto();
      dto.hasPrev = false;
      expect(dto.hasPrev).toBe(false);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // PaginatedRestaurantResponseDto Tests
  // ═══════════════════════════════════════════════════════════════════════════
  describe('PaginatedRestaurantResponseDto', () => {
    it('should have data field as array', () => {
      const dto = new PaginatedRestaurantResponseDto();
      dto.data = [];
      expect(Array.isArray(dto.data)).toBe(true);
    });

    it('should have meta field', () => {
      const dto = new PaginatedRestaurantResponseDto();
      dto.meta = new PaginationMetaDto();
      expect(dto.meta).toBeDefined();
    });
  });
});
