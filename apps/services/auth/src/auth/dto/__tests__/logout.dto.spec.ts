import { validate } from 'class-validator';
import { plainToClass } from 'class-transformer';

import { LogoutDto } from '../logout.dto';

describe('LogoutDto', () => {
  const createDto = (data: Partial<LogoutDto>): LogoutDto => {
    return plainToClass(LogoutDto, data);
  };

  describe('allDevices validation', () => {
    it('should accept allDevices: true', async () => {
      const dto = createDto({ allDevices: true });
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
      expect(dto.allDevices).toBe(true);
    });

    it('should accept allDevices: false', async () => {
      const dto = createDto({ allDevices: false });
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
      expect(dto.allDevices).toBe(false);
    });

    it('should accept undefined allDevices (optional)', async () => {
      const dto = createDto({});
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
      expect(dto.allDevices).toBeUndefined();
    });

    it('should reject non-boolean allDevices (string)', async () => {
      const dto = createDto({ allDevices: 'true' as unknown as boolean });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('allDevices');
    });

    it('should reject non-boolean allDevices (number)', async () => {
      const dto = createDto({ allDevices: 1 as unknown as boolean });
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].property).toBe('allDevices');
    });

    it('should accept empty object (all defaults)', async () => {
      const dto = createDto({});
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });
  });
});
