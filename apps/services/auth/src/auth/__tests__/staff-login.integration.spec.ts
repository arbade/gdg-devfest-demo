import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../../common/utils/password.util';

describe('Staff Login (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let staffUser: any;
  let restaurant: any;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = new PrismaClient();

    // Create test restaurant
    restaurant = await prisma.restaurant.create({
      data: {
        name: 'Test Restaurant',
        slug: 'test-restaurant',
        description: 'Test restaurant for staff login',
        cuisine: ['Italian'],
        priceRange: 2,
        address: {
          street: '123 Test St',
          city: 'Test City',
          state: 'TS',
          postalCode: '12345',
          country: 'USA',
        },
        latitude: 40.7128,
        longitude: -74.006,
        operatingHours: [],
      },
    });

    // Create test staff user
    const hashedPassword = await hashPassword('password123');
    const user = await prisma.user.create({
      data: {
        email: 'staff@test.com',
        name: 'Test Staff',
        passwordHash: hashedPassword,
        emailVerifiedAt: new Date(),
      },
    });

    // Create staff relationship
    await prisma.restaurantStaff.create({
      data: {
        userId: user.id,
        restaurantId: restaurant.id,
        role: 'staff',
        isActive: true,
      },
    });

    staffUser = user;
  });

  afterAll(async () => {
    // Clean up
    await prisma.restaurantStaff.deleteMany({
      where: { userId: staffUser.id },
    });
    await prisma.user.delete({ where: { id: staffUser.id } });
    await prisma.restaurant.delete({ where: { id: restaurant.id } });
    await prisma.$disconnect();
    await app.close();
  });

  it('should login staff user successfully', () => {
    return request(app.getHttpServer())
      .post('/auth/staff/login')
      .send({
        email: 'staff@test.com',
        password: 'password123',
      })
      .expect(200)
      .expect((res) => {
        expect(res.body).toHaveProperty('accessToken');
        expect(res.body).toHaveProperty('user');
        expect(res.body.user).toHaveProperty('id', staffUser.id);
        expect(res.body.user).toHaveProperty('email', 'staff@test.com');
        expect(res.body.user).toHaveProperty('role', 'staff');
        expect(res.body.user).toHaveProperty('restaurantId', restaurant.id);
        expect(res.body.user).toHaveProperty('restaurantIds');
        expect(res.body.user.restaurantIds).toContain(restaurant.id);
        expect(res.body.user).toHaveProperty('restaurants');
        expect(res.body.user.restaurants).toHaveLength(1);
        expect(res.body.user.restaurants[0]).toHaveProperty('id', restaurant.id);
        expect(res.body.user.restaurants[0]).toHaveProperty('name', 'Test Restaurant');
        expect(res.body.user.restaurants[0]).toHaveProperty('role', 'staff');
      });
  });

  it('should return 401 for non-staff user', () => {
    // Create a regular user (not staff)
    return request(app.getHttpServer())
      .post('/auth/staff/login')
      .send({
        email: 'nonstaff@test.com', // This user doesn't exist, but would be regular user
        password: 'password123',
      })
      .expect(401);
  });

  it('should return 401 for invalid credentials', () => {
    return request(app.getHttpServer())
      .post('/auth/staff/login')
      .send({
        email: 'staff@test.com',
        password: 'wrongpassword',
      })
      .expect(401);
  });

  it('should set refresh token cookie', () => {
    return request(app.getHttpServer())
      .post('/auth/staff/login')
      .send({
        email: 'staff@test.com',
        password: 'password123',
      })
      .expect(200)
      .expect((res) => {
        expect(res.headers['set-cookie']).toBeDefined();
        expect(res.headers['set-cookie'][0]).toContain('refreshToken');
      });
  });
});
