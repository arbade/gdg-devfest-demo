import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { AvailabilityQueryDto, RestaurantIdParamDto } from '../availability-query.dto';

describe('AvailabilityQueryDto', () => {
  describe('date validation', () => {
    it('should pass for valid date format YYYY-MM-DD', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 4,
      });

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should fail for invalid date format', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '01-20-2024',
        partySize: 4,
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('date');
    });

    it('should fail for date with text', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: 'invalid-date',
        partySize: 4,
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('date');
    });

    it('should fail for missing date', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        partySize: 4,
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const dateError = errors.find((e) => e.property === 'date');
      expect(dateError).toBeDefined();
    });

    it('should pass for ISO date with time (truncated to date)', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20T10:00:00Z',
        partySize: 4,
      });

      const errors = await validate(dto);
      // This should pass as it's a valid ISO date string
      expect(errors.length).toBe(0);
    });
  });

  describe('partySize validation', () => {
    it('should pass for valid party size of 1', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 1,
      });

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should pass for valid party size of 20', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 20,
      });

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should pass for typical party size of 4', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 4,
      });

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should fail for party size less than 1', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 0,
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const partySizeError = errors.find((e) => e.property === 'partySize');
      expect(partySizeError).toBeDefined();
    });

    it('should fail for negative party size', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: -5,
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const partySizeError = errors.find((e) => e.property === 'partySize');
      expect(partySizeError).toBeDefined();
    });

    it('should fail for party size greater than 20', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 21,
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const partySizeError = errors.find((e) => e.property === 'partySize');
      expect(partySizeError).toBeDefined();
    });

    it('should fail for non-integer party size', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 4.5,
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const partySizeError = errors.find((e) => e.property === 'partySize');
      expect(partySizeError).toBeDefined();
    });

    it('should fail for missing party size', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const partySizeError = errors.find((e) => e.property === 'partySize');
      expect(partySizeError).toBeDefined();
    });
  });

  describe('duration validation (optional)', () => {
    it('should pass without duration', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 4,
      });

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should pass with valid duration of 30', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 4,
        duration: 30,
      });

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should pass with valid duration of 240', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 4,
        duration: 240,
      });

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should pass with typical duration of 90', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 4,
        duration: 90,
      });

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should fail for duration less than 30', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 4,
        duration: 15,
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const durationError = errors.find((e) => e.property === 'duration');
      expect(durationError).toBeDefined();
    });

    it('should fail for duration greater than 240', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 4,
        duration: 300,
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const durationError = errors.find((e) => e.property === 'duration');
      expect(durationError).toBeDefined();
    });

    it('should fail for non-integer duration', async () => {
      const dto = plainToInstance(AvailabilityQueryDto, {
        date: '2024-01-20',
        partySize: 4,
        duration: 90.5,
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const durationError = errors.find((e) => e.property === 'duration');
      expect(durationError).toBeDefined();
    });
  });
});

describe('RestaurantIdParamDto', () => {
  describe('restaurantId validation', () => {
    it('should pass for valid UUID v4', async () => {
      const dto = plainToInstance(RestaurantIdParamDto, {
        restaurantId: '550e8400-e29b-41d4-a716-446655440000',
      });

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should pass for any valid UUID', async () => {
      const dto = plainToInstance(RestaurantIdParamDto, {
        restaurantId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      });

      const errors = await validate(dto);
      expect(errors.length).toBe(0);
    });

    it('should fail for invalid UUID format', async () => {
      const dto = plainToInstance(RestaurantIdParamDto, {
        restaurantId: 'invalid-uuid',
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('restaurantId');
    });

    it('should fail for empty string', async () => {
      const dto = plainToInstance(RestaurantIdParamDto, {
        restaurantId: '',
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('restaurantId');
    });

    it('should fail for UUID with wrong length', async () => {
      const dto = plainToInstance(RestaurantIdParamDto, {
        restaurantId: '550e8400-e29b-41d4-a716',
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('restaurantId');
    });

    it('should fail for missing restaurantId', async () => {
      const dto = plainToInstance(RestaurantIdParamDto, {});

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      const restaurantIdError = errors.find((e) => e.property === 'restaurantId');
      expect(restaurantIdError).toBeDefined();
    });

    it('should fail for numeric value instead of UUID', async () => {
      const dto = plainToInstance(RestaurantIdParamDto, {
        restaurantId: '12345',
      });

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('restaurantId');
    });
  });
});
