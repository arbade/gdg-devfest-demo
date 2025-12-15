/**
 * Password hashing utilities using Argon2id
 * @module @repo/auth-service/common/utils/password
 *
 * Security Configuration based on Architecture Document Section 11:
 * - Algorithm: Argon2id (hybrid of Argon2i and Argon2d)
 * - Memory Cost: 65536 KB (64 MB)
 * - Time Cost: 3 iterations
 * - Parallelism: 4 threads
 */

import * as argon2 from 'argon2';

/**
 * Argon2id configuration options
 * Following OWASP recommendations for password hashing
 */
const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MB
  timeCost: 3, // 3 iterations
  parallelism: 4, // 4 threads
};

/**
 * Hash a password using Argon2id
 * @param password - The plaintext password to hash
 * @returns A promise that resolves to the hashed password string
 * @throws Error if hashing fails
 */
export async function hashPassword(password: string): Promise<string> {
  if (!password) {
    throw new Error('Password cannot be empty');
  }
  return argon2.hash(password, ARGON2_OPTIONS);
}

/**
 * Verify a password against a hash using Argon2
 * Uses constant-time comparison to prevent timing attacks
 * @param hash - The stored password hash
 * @param password - The plaintext password to verify
 * @returns A promise that resolves to true if password matches, false otherwise
 */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  if (!hash || !password) {
    return false;
  }

  try {
    return await argon2.verify(hash, password);
  } catch {
    // Invalid hash format or verification error
    return false;
  }
}

/**
 * Check if a hash needs to be rehashed (e.g., after config changes)
 * @param hash - The stored password hash
 * @returns True if the hash should be regenerated
 */
export async function needsRehash(hash: string): Promise<boolean> {
  try {
    return argon2.needsRehash(hash, ARGON2_OPTIONS);
  } catch {
    return true;
  }
}
