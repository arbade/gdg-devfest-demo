import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

import {
  CreateRestaurantDto,
  AddressDto,
  GeoLocationDto,
  TimeRangeDto,
  DayOperatingHoursDto,
  RestaurantSettingsDto,
} from '../create-restaurant.dto';

describe('CreateRestaurantDto', () => {
  const validData = {
    name: 'The Golden Fork',
    description: 'A fine dining experience with Mediterranean cuisine',
    cuisine: ['Italian', 'Mediterranean'],
    priceRange: 3,
    address: {
      street: '123 Main St',
      city: 'San Francisco',
      state: 'CA',
      postalCode: '94102',
      country: 'US',
    },
    location: {
      lat: 37.7749,
      lng: -122.4194,
    },
    timezone: 'America/Los_Angeles',
  };

  describe('valid input', () => {
    it('should pass validation with valid data', async () => {
      const dto = plainToInstance(CreateRestaurantDto, validData);
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should pass validation with optional settings', async () => {
      const dto = plainToInstance(CreateRestaurantDto, {
        ...validData,
        settings: {
          maxPartySize: 20,
          autoConfirm: false,
        },
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should pass validation with operating hours', async () => {
      const dto = plainToInstance(CreateRestaurantDto, {
        ...validData,
        operatingHours: [
          {
            day: 1,
            isOpen: true,
            hours: [{ open: '09:00', close: '22:00' }],
          },
        ],
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });
  });

  describe('name validation', () => {
    it('should fail when name is empty', async () => {
      const dto = plainToInstance(CreateRestaurantDto, {
        ...validData,
        name: '',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('name');
    });

    it('should fail when name is missing', async () => {
      const { name, ...dataWithoutName } = validData;
      const dto = plainToInstance(CreateRestaurantDto, dataWithoutName);
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('name');
    });
  });

  describe('cuisine validation', () => {
    it('should fail when cuisine is empty array', async () => {
      const dto = plainToInstance(CreateRestaurantDto, {
        ...validData,
        cuisine: [],
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('cuisine');
    });

    it('should fail when cuisine contains non-strings', async () => {
      const dto = plainToInstance(CreateRestaurantDto, {
        ...validData,
        cuisine: [123, 'Italian'],
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    });
  });

  describe('priceRange validation', () => {
    it('should fail when priceRange is less than 1', async () => {
      const dto = plainToInstance(CreateRestaurantDto, {
        ...validData,
        priceRange: 0,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('priceRange');
    });

    it('should fail when priceRange is greater than 4', async () => {
      const dto = plainToInstance(CreateRestaurantDto, {
        ...validData,
        priceRange: 5,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('priceRange');
    });

    it('should fail when priceRange is not an integer', async () => {
      const dto = plainToInstance(CreateRestaurantDto, {
        ...validData,
        priceRange: 2.5,
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    });
  });
});

describe('AddressDto', () => {
  it('should pass with valid address', async () => {
    const dto = plainToInstance(AddressDto, {
      street: '123 Main St',
      city: 'San Francisco',
      state: 'CA',
      postalCode: '94102',
      country: 'US',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when street is missing', async () => {
    const dto = plainToInstance(AddressDto, {
      city: 'San Francisco',
      state: 'CA',
      postalCode: '94102',
      country: 'US',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('street');
  });

  it('should fail when city is empty', async () => {
    const dto = plainToInstance(AddressDto, {
      street: '123 Main St',
      city: '',
      state: 'CA',
      postalCode: '94102',
      country: 'US',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('city');
  });
});

describe('GeoLocationDto', () => {
  it('should pass with valid coordinates', async () => {
    const dto = plainToInstance(GeoLocationDto, {
      lat: 37.7749,
      lng: -122.4194,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when latitude is out of range (> 90)', async () => {
    const dto = plainToInstance(GeoLocationDto, {
      lat: 95,
      lng: -122.4194,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('lat');
  });

  it('should fail when latitude is out of range (< -90)', async () => {
    const dto = plainToInstance(GeoLocationDto, {
      lat: -95,
      lng: -122.4194,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('lat');
  });

  it('should fail when longitude is out of range (> 180)', async () => {
    const dto = plainToInstance(GeoLocationDto, {
      lat: 37.7749,
      lng: 200,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('lng');
  });

  it('should fail when longitude is out of range (< -180)', async () => {
    const dto = plainToInstance(GeoLocationDto, {
      lat: 37.7749,
      lng: -200,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('lng');
  });

  it('should accept edge case coordinates', async () => {
    const dto = plainToInstance(GeoLocationDto, {
      lat: 90,
      lng: 180,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});

describe('TimeRangeDto', () => {
  it('should pass with valid time format', async () => {
    const dto = plainToInstance(TimeRangeDto, {
      open: '09:00',
      close: '22:00',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass with 24-hour format edge cases', async () => {
    const dto = plainToInstance(TimeRangeDto, {
      open: '00:00',
      close: '23:59',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail with invalid time format', async () => {
    const dto = plainToInstance(TimeRangeDto, {
      open: '9:00 AM',
      close: '10:00 PM',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail with out of range hours', async () => {
    const dto = plainToInstance(TimeRangeDto, {
      open: '25:00',
      close: '22:00',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('open');
  });

  it('should fail with out of range minutes', async () => {
    const dto = plainToInstance(TimeRangeDto, {
      open: '09:60',
      close: '22:00',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('DayOperatingHoursDto', () => {
  it('should pass with valid operating hours', async () => {
    const dto = plainToInstance(DayOperatingHoursDto, {
      day: 1,
      isOpen: true,
      hours: [{ open: '09:00', close: '22:00' }],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass with multiple time ranges (split shifts)', async () => {
    const dto = plainToInstance(DayOperatingHoursDto, {
      day: 1,
      isOpen: true,
      hours: [
        { open: '09:00', close: '14:00' },
        { open: '17:00', close: '22:00' },
      ],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when day is out of range (> 6)', async () => {
    const dto = plainToInstance(DayOperatingHoursDto, {
      day: 7,
      isOpen: true,
      hours: [],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('day');
  });

  it('should fail when day is negative', async () => {
    const dto = plainToInstance(DayOperatingHoursDto, {
      day: -1,
      isOpen: true,
      hours: [],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('day');
  });

  it('should accept all valid days (0-6)', async () => {
    for (let day = 0; day <= 6; day++) {
      const dto = plainToInstance(DayOperatingHoursDto, {
        day,
        isOpen: true,
        hours: [],
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    }
  });
});

describe('RestaurantSettingsDto', () => {
  it('should pass with valid settings', async () => {
    const dto = plainToInstance(RestaurantSettingsDto, {
      minPartySize: 1,
      maxPartySize: 10,
      defaultDuration: 90,
      slotInterval: 15,
      advanceBookingDays: 30,
      cancellationDeadlineHours: 24,
      autoConfirm: true,
      requireCreditCard: false,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass with partial settings (all optional)', async () => {
    const dto = plainToInstance(RestaurantSettingsDto, {
      maxPartySize: 20,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when maxPartySize exceeds 100', async () => {
    const dto = plainToInstance(RestaurantSettingsDto, {
      maxPartySize: 150,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('maxPartySize');
  });

  it('should fail when defaultDuration is less than 15', async () => {
    const dto = plainToInstance(RestaurantSettingsDto, {
      defaultDuration: 10,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('defaultDuration');
  });

  it('should fail when slotInterval is less than 5', async () => {
    const dto = plainToInstance(RestaurantSettingsDto, {
      slotInterval: 3,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('slotInterval');
  });

  it('should fail when advanceBookingDays exceeds 365', async () => {
    const dto = plainToInstance(RestaurantSettingsDto, {
      advanceBookingDays: 400,
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('advanceBookingDays');
  });
});
