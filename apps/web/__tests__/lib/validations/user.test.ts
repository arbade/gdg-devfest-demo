import { profileSchema, preferencesSchema } from '@/lib/validations/user';

describe('profileSchema', () => {
  describe('name field', () => {
    it('should pass with valid name', () => {
      const result = profileSchema.safeParse({
        name: 'John Doe',
        phone: '',
      });
      expect(result.success).toBe(true);
    });

    it('should fail when name is empty', () => {
      const result = profileSchema.safeParse({
        name: '',
        phone: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('required');
      }
    });

    it('should fail when name is less than 2 characters', () => {
      const result = profileSchema.safeParse({
        name: 'J',
        phone: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('at least 2 characters');
      }
    });

    it('should pass with exactly 2 characters', () => {
      const result = profileSchema.safeParse({
        name: 'Jo',
        phone: '',
      });
      expect(result.success).toBe(true);
    });

    it('should fail when name exceeds 100 characters', () => {
      const result = profileSchema.safeParse({
        name: 'a'.repeat(101),
        phone: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('less than 100');
      }
    });

    it('should trim whitespace from name', () => {
      const result = profileSchema.safeParse({
        name: '  John Doe  ',
        phone: '',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.name).toBe('John Doe');
      }
    });
  });

  describe('phone field', () => {
    it('should pass with valid phone number', () => {
      const result = profileSchema.safeParse({
        name: 'John Doe',
        phone: '+1234567890',
      });
      expect(result.success).toBe(true);
    });

    it('should pass with empty phone (optional)', () => {
      const result = profileSchema.safeParse({
        name: 'John Doe',
        phone: '',
      });
      expect(result.success).toBe(true);
    });

    it('should pass without phone field', () => {
      const result = profileSchema.safeParse({
        name: 'John Doe',
      });
      expect(result.success).toBe(true);
    });

    it('should pass with phone without plus sign', () => {
      const result = profileSchema.safeParse({
        name: 'John Doe',
        phone: '1234567890',
      });
      expect(result.success).toBe(true);
    });

    it('should fail with invalid phone format (letters)', () => {
      const result = profileSchema.safeParse({
        name: 'John Doe',
        phone: 'abc123',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('valid phone number');
      }
    });

    it('should fail with phone starting with 0', () => {
      const result = profileSchema.safeParse({
        name: 'John Doe',
        phone: '0123456789',
      });
      expect(result.success).toBe(false);
    });

    it('should fail with phone too long (more than 15 digits)', () => {
      const result = profileSchema.safeParse({
        name: 'John Doe',
        phone: '+1234567890123456',
      });
      expect(result.success).toBe(false);
    });

    it('should trim whitespace from phone', () => {
      const result = profileSchema.safeParse({
        name: 'John Doe',
        phone: '  +1234567890  ',
      });
      expect(result.success).toBe(true);
    });
  });
});

describe('preferencesSchema', () => {
  describe('cuisine field', () => {
    it('should pass with valid cuisine array', () => {
      const result = preferencesSchema.safeParse({
        cuisine: ['Italian', 'Japanese'],
      });
      expect(result.success).toBe(true);
    });

    it('should pass with empty cuisine array', () => {
      const result = preferencesSchema.safeParse({
        cuisine: [],
      });
      expect(result.success).toBe(true);
    });

    it('should pass without cuisine field (defaults to empty array)', () => {
      const result = preferencesSchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.cuisine).toEqual([]);
      }
    });

    it('should fail when cuisine exceeds 10 items', () => {
      const result = preferencesSchema.safeParse({
        cuisine: [
          'Italian',
          'Japanese',
          'Chinese',
          'Mexican',
          'Indian',
          'Thai',
          'French',
          'Mediterranean',
          'American',
          'Korean',
          'Vietnamese', // 11th item
        ],
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('up to 10');
      }
    });

    it('should fail with non-string items in cuisine array', () => {
      const result = preferencesSchema.safeParse({
        cuisine: ['Italian', 123],
      });
      expect(result.success).toBe(false);
    });
  });

  describe('priceRange field', () => {
    it('should pass with valid priceRange (1-4)', () => {
      for (const priceRange of [1, 2, 3, 4]) {
        const result = preferencesSchema.safeParse({ priceRange });
        expect(result.success).toBe(true);
      }
    });

    it('should pass without priceRange field (optional)', () => {
      const result = preferencesSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('should fail with priceRange less than 1', () => {
      const result = preferencesSchema.safeParse({
        priceRange: 0,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('between 1 and 4');
      }
    });

    it('should fail with priceRange greater than 4', () => {
      const result = preferencesSchema.safeParse({
        priceRange: 5,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('between 1 and 4');
      }
    });

    it('should fail with non-integer priceRange', () => {
      const result = preferencesSchema.safeParse({
        priceRange: 2.5,
      });
      expect(result.success).toBe(false);
    });
  });

  describe('notifications field', () => {
    it('should pass with valid notifications object', () => {
      const result = preferencesSchema.safeParse({
        notifications: {
          email: true,
          sms: false,
          push: true,
        },
      });
      expect(result.success).toBe(true);
    });

    it('should pass without notifications field (optional)', () => {
      const result = preferencesSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('should fail with non-boolean notification values', () => {
      const result = preferencesSchema.safeParse({
        notifications: {
          email: 'yes',
          sms: false,
          push: true,
        },
      });
      expect(result.success).toBe(false);
    });
  });

  describe('complete preferences', () => {
    it('should pass with all valid fields', () => {
      const result = preferencesSchema.safeParse({
        cuisine: ['Italian', 'Japanese'],
        priceRange: 2,
        notifications: {
          email: true,
          sms: false,
          push: true,
        },
      });
      expect(result.success).toBe(true);
    });
  });
});
