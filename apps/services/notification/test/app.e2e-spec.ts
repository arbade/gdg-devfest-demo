import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('NotificationService (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Health Checks', () => {
    it('/api/health (GET) - should return health status', () => {
      return request(app.getHttpServer())
        .get('/api/health')
        .expect(200)
        .expect((res: request.Response) => {
          expect(res.body).toHaveProperty('status', 'ok');
          expect(res.body).toHaveProperty('service', 'notification-service');
          expect(res.body).toHaveProperty('timestamp');
        });
    });

    it('/api/health/live (GET) - should return liveness status', () => {
      return request(app.getHttpServer())
        .get('/api/health/live')
        .expect(200)
        .expect((res: request.Response) => {
          expect(res.body).toHaveProperty('status', 'alive');
          expect(res.body).toHaveProperty('service', 'notification-service');
        });
    });

    // Note: /api/health/ready requires DB and Redis connections
    // which may not be available in all test environments
  });

  describe('Notification Webhooks', () => {
    it('/api/notifications/webhooks/email (POST) - should accept email webhook', () => {
      return request(app.getHttpServer())
        .post('/api/notifications/webhooks/email')
        .send({
          messageId: 'msg-123',
          status: 'delivered',
          timestamp: new Date().toISOString(),
        })
        .expect(200)
        .expect((res: request.Response) => {
          expect(res.body).toHaveProperty('received', true);
        });
    });

    it('/api/notifications/webhooks/sms (POST) - should accept SMS webhook', () => {
      return request(app.getHttpServer())
        .post('/api/notifications/webhooks/sms')
        .send({
          messageId: 'sms-456',
          status: 'sent',
          timestamp: new Date().toISOString(),
        })
        .expect(200)
        .expect((res: request.Response) => {
          expect(res.body).toHaveProperty('received', true);
        });
    });

    it('/api/notifications/webhooks/email (POST) - should handle failed status', () => {
      return request(app.getHttpServer())
        .post('/api/notifications/webhooks/email')
        .send({
          messageId: 'msg-789',
          status: 'failed',
          errorMessage: 'Invalid recipient',
          errorCode: 'INVALID_EMAIL',
        })
        .expect(200)
        .expect((res: request.Response) => {
          expect(res.body).toHaveProperty('received', true);
        });
    });
  });

  describe('Notification Endpoints', () => {
    it('/api/notifications/:id (GET) - should return 404 for non-existent notification', () => {
      return request(app.getHttpServer())
        .get('/api/notifications/00000000-0000-0000-0000-000000000000')
        .expect(404);
    });

    it('/api/notifications/reservation/:id (GET) - should return empty array for non-existent reservation', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/notifications/reservation/00000000-0000-0000-0000-000000000000')
        .expect(200);

      expect(response.body).toEqual([]);
    });
  });
});
