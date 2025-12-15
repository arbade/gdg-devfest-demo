import { validate } from 'class-validator';
import { plainToClass } from 'class-transformer';

import { RegisterDto } from '../register.dto';

describe('RegisterDto', () => {
  const createDto = (data: Partial<RegisterDto>): RegisterDto => {
    return plainToClass(RegisterDto, {
      email: 'test@example.com',
      password: 'Password123!',
      name: 'Test User',
      ...data,
    });
  };

  describe('email validation', () => {
    it('should accept valid email', async () => {
      const dto = createDto({ email: 'valid@example.com' });
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should reject invalid email format', async () => {
      const dto = createDto({ email: 'invalid-email' });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('email');
    });

    it('should reject empty email', async () => {
      const dto = createDto({ email: '' });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('email');
    });
  });

  describe('password validation', () => {
    it('should accept valid password with all requirements', async () => {
      const dto = createDto({ password: 'ValidPass123!' });
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should reject password shorter than 8 characters', async () => {
      const dto = createDto({ password: 'Pass1!' });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'password');
      expect(passwordError).toBeDefined();
    });

    it('should reject password without uppercase letter', async () => {
      const dto = createDto({ password: 'password123!' });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'password');
      expect(passwordError).toBeDefined();
    });

    it('should reject password without lowercase letter', async () => {
      const dto = createDto({ password: 'PASSWORD123!' });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'password');
      expect(passwordError).toBeDefined();
    });

    it('should reject password without number', async () => {
      const dto = createDto({ password: 'Password!!!' });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'password');
      expect(passwordError).toBeDefined();
    });

    it('should reject password without special character', async () => {
      const dto = createDto({ password: 'Password123' });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'password');
      expect(passwordError).toBeDefined();
    });

    it('should reject empty password', async () => {
      const dto = createDto({ password: '' });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'password');
      expect(passwordError).toBeDefined();
    });

    it('should accept various special characters', async () => {
      const specialChars = ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')', ',', '.', '?'];

      for (const char of specialChars) {
        const dto = createDto({ password: `Password123${char}` });
        const errors = await validate(dto);
        expect(errors.length).toBe(0);
      }
    });
  });

  describe('name validation', () => {
    it('should accept valid name', async () => {
      const dto = createDto({ name: 'John Doe' });
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should reject empty name', async () => {
      const dto = createDto({ name: '' });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('name');
    });
  });

  describe('phone validation', () => {
    it('should accept valid phone number', async () => {
      const dto = createDto({ phone: '+1234567890' });
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should accept phone number without plus', async () => {
      const dto = createDto({ phone: '1234567890' });
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should accept undefined phone (optional)', async () => {
      const dto = createDto({ phone: undefined });
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should reject invalid phone number', async () => {
      const dto = createDto({ phone: 'invalid-phone' });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('phone');
    });
  });
});
