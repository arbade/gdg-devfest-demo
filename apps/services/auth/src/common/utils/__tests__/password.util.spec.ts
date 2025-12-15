import { hashPassword, verifyPassword, needsRehash } from '../password.util';

describe('Password Utilities', () => {
  const testPassword = 'TestPassword123!';

  describe('hashPassword', () => {
    it('should hash a password successfully', async () => {
      const hash = await hashPassword(testPassword);

      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      expect(hash).not.toBe(testPassword);
      // Argon2 hashes start with $argon2
      expect(hash).toMatch(/^\$argon2/);
    });

    it('should generate different hashes for the same password', async () => {
      const hash1 = await hashPassword(testPassword);
      const hash2 = await hashPassword(testPassword);

      expect(hash1).not.toBe(hash2);
    });

    it('should throw error for empty password', async () => {
      await expect(hashPassword('')).rejects.toThrow('Password cannot be empty');
    });

    it('should handle long passwords', async () => {
      const longPassword = 'a'.repeat(1000);
      const hash = await hashPassword(longPassword);

      expect(hash).toBeDefined();
      expect(hash).toMatch(/^\$argon2/);
    });

    it('should handle special characters in password', async () => {
      const specialPassword = '!@#$%^&*()_+-=[]{}|;:,.<>?`~';
      const hash = await hashPassword(specialPassword);

      expect(hash).toBeDefined();
      expect(hash).toMatch(/^\$argon2/);
    });
  });

  describe('verifyPassword', () => {
    it('should return true for correct password', async () => {
      const hash = await hashPassword(testPassword);
      const isValid = await verifyPassword(hash, testPassword);

      expect(isValid).toBe(true);
    });

    it('should return false for incorrect password', async () => {
      const hash = await hashPassword(testPassword);
      const isValid = await verifyPassword(hash, 'WrongPassword123!');

      expect(isValid).toBe(false);
    });

    it('should return false for empty hash', async () => {
      const isValid = await verifyPassword('', testPassword);

      expect(isValid).toBe(false);
    });

    it('should return false for empty password', async () => {
      const hash = await hashPassword(testPassword);
      const isValid = await verifyPassword(hash, '');

      expect(isValid).toBe(false);
    });

    it('should return false for invalid hash format', async () => {
      const isValid = await verifyPassword('invalid-hash', testPassword);

      expect(isValid).toBe(false);
    });

    it('should be case-sensitive', async () => {
      const hash = await hashPassword(testPassword);
      const isValid = await verifyPassword(hash, 'testpassword123!');

      expect(isValid).toBe(false);
    });
  });

  describe('needsRehash', () => {
    it('should return false for recently hashed password', async () => {
      const hash = await hashPassword(testPassword);
      const needs = await needsRehash(hash);

      expect(needs).toBe(false);
    });

    it('should return true for invalid hash', async () => {
      const needs = await needsRehash('invalid-hash');

      expect(needs).toBe(true);
    });
  });
});
