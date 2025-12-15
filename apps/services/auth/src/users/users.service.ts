import { Injectable, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient, User as PrismaUser } from '@prisma/client';

import { RegisterDto } from '../auth/dto/register.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { hashPassword, verifyPassword } from '../common/utils/password.util';
import { EmailAlreadyExistsException } from '../common/exceptions/registration.exceptions';

// Re-export User type for backwards compatibility
export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  passwordHash: string | null;
  preferences: Record<string, unknown>;
  role: string;
  twoFactorSecret?: string | null;
  twoFactorEnabled?: boolean;
  emailVerified: boolean;
  emailVerifiedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

@Injectable()
export class UsersService implements OnModuleInit, OnModuleDestroy {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  async onModuleInit() {
    await this.prisma.$connect();
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }

  async create(registerDto: RegisterDto): Promise<User> {
    // Check if user already exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: registerDto.email.toLowerCase() },
    });

    if (existingUser) {
      throw new EmailAlreadyExistsException(registerDto.email.toLowerCase());
    }

    // Hash password using Argon2id (AC4)
    const passwordHash = await hashPassword(registerDto.password);

    const user = await this.prisma.user.create({
      data: {
        email: registerDto.email.toLowerCase(),
        name: registerDto.name,
        phone: registerDto.phone,
        passwordHash,
        preferences: {},
      },
    });

    return this.mapToUser(user);
  }

  async findById(id: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    return user ? this.mapToUser(user) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    return user ? this.mapToUserWithPassword(user) : null;
  }

  async validatePassword(userId: string, password: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.passwordHash) return false;

    // Verify password using Argon2id (AC4)
    return verifyPassword(user.passwordHash, password);
  }

  async update(id: string, updateData: Partial<Pick<User, 'name' | 'phone'>>): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: {
        name: updateData.name,
        phone: updateData.phone,
      },
    });

    return this.mapToUser(updatedUser);
  }

  async updatePreferences(id: string, preferencesDto: UpdatePreferencesDto): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Build new preferences object with deep merge for nested notifications
    const currentPreferences = (user.preferences as Record<string, unknown>) || {};
    const currentNotifications = (currentPreferences.notifications as Record<string, boolean>) || {
      email: true,
      sms: false,
      push: true,
    };

    const newPreferences: Record<string, unknown> = { ...currentPreferences };

    // Handle cuisine array (Story 2-11)
    if (preferencesDto.cuisine !== undefined) {
      newPreferences.cuisine = preferencesDto.cuisine;
    }

    // Handle price range (Story 2-11)
    if (preferencesDto.priceRange !== undefined) {
      newPreferences.priceRange = preferencesDto.priceRange;
    }

    // Handle nested notifications object with merge (Story 2-11)
    if (preferencesDto.notifications !== undefined) {
      newPreferences.notifications = {
        email:
          preferencesDto.notifications.email !== undefined
            ? preferencesDto.notifications.email
            : currentNotifications.email,
        sms:
          preferencesDto.notifications.sms !== undefined
            ? preferencesDto.notifications.sms
            : currentNotifications.sms,
        push:
          preferencesDto.notifications.push !== undefined
            ? preferencesDto.notifications.push
            : currentNotifications.push,
      };
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: {
        preferences: newPreferences as object,
      },
    });

    return this.mapToUser(updatedUser);
  }

  /**
   * Mark user's email as verified by setting emailVerifiedAt timestamp
   * @param userId - The user ID to mark as verified
   * @returns Updated user
   * @throws NotFoundException if user not found
   */
  async markEmailVerified(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: new Date() },
    });

    return this.mapToUser(updatedUser);
  }

  /**
   * Update user's password (AC1, AC2)
   * Password is hashed with Argon2id before storage
   * @param userId - The user ID to update
   * @param newPassword - The new plain-text password
   * @throws NotFoundException if user not found
   */
  async updatePassword(userId: string, newPassword: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Hash password using Argon2id (same as registration)
    const passwordHash = await hashPassword(newPassword);

    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
  }

  private mapToUser(user: PrismaUser): User {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      passwordHash: '', // Don't expose password hash
      preferences: (user.preferences as Record<string, unknown>) || {},
      role: user.role || 'user',
      emailVerified: !!user.emailVerifiedAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private mapToUserWithPassword(user: PrismaUser): User {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      passwordHash: user.passwordHash,
      preferences: (user.preferences as Record<string, unknown>) || {},
      role: user.role || 'user',
      emailVerified: !!user.emailVerifiedAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
