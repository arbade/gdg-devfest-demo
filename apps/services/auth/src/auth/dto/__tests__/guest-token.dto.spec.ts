import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { GenerateGuestTokenDto } from '../guest-token-payload.dto';

describe('GenerateGuestTokenDto', () => {
  const validDto = {
    guestEmail: 'guest@example.com',
    guestName: 'John Guest',
    reservationId: '123e4567-e89b-12d3-a456-426614174000',
  };

  describe('guestEmail', () => {
    it('should pass with valid email', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, validDto);
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail with invalid email format', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, {
        ...validDto,
        guestEmail: 'invalid-email',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
      expect(errors[0].property).toBe('guestEmail');
      expect(errors[0].constraints?.isEmail).toContain('valid email');
    });

    it('should fail with empty email', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, {
        ...validDto,
        guestEmail: '',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
      expect(errors[0].property).toBe('guestEmail');
    });

    it('should fail with missing email', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, {
        guestName: validDto.guestName,
        reservationId: validDto.reservationId,
      });
      const errors = await validate(dto);
      const emailError = errors.find((e) => e.property === 'guestEmail');
      expect(emailError).toBeDefined();
    });
  });

  describe('guestName', () => {
    it('should pass with valid name', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, validDto);
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail with empty name', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, {
        ...validDto,
        guestName: '',
      });
      const errors = await validate(dto);
      const nameError = errors.find((e) => e.property === 'guestName');
      expect(nameError).toBeDefined();
    });

    it('should fail with missing name', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, {
        guestEmail: validDto.guestEmail,
        reservationId: validDto.reservationId,
      });
      const errors = await validate(dto);
      const nameError = errors.find((e) => e.property === 'guestName');
      expect(nameError).toBeDefined();
    });
  });

  describe('reservationId', () => {
    it('should pass with valid UUID', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, validDto);
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail with invalid UUID format', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, {
        ...validDto,
        reservationId: 'not-a-uuid',
      });
      const errors = await validate(dto);
      const uuidError = errors.find((e) => e.property === 'reservationId');
      expect(uuidError).toBeDefined();
      expect(uuidError?.constraints?.matches).toContain('valid UUID');
    });

    it('should fail with empty reservationId', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, {
        ...validDto,
        reservationId: '',
      });
      const errors = await validate(dto);
      const uuidError = errors.find((e) => e.property === 'reservationId');
      expect(uuidError).toBeDefined();
    });

    it('should fail with missing reservationId', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, {
        guestEmail: validDto.guestEmail,
        guestName: validDto.guestName,
      });
      const errors = await validate(dto);
      const uuidError = errors.find((e) => e.property === 'reservationId');
      expect(uuidError).toBeDefined();
    });
  });

  describe('complete validation', () => {
    it('should pass with all valid fields', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, validDto);
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should fail with multiple invalid fields', async () => {
      const dto = plainToInstance(GenerateGuestTokenDto, {
        guestEmail: 'invalid',
        guestName: '',
        reservationId: 'not-uuid',
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThanOrEqual(2);
    });
  });
});
