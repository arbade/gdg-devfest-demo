import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { io, Socket } from 'socket.io-client';
import { JwtService } from '@nestjs/jwt';

import configuration from '../../config/configuration';
import { KafkaService } from '../../kafka/kafka.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { ReservationModule } from '../../reservation/reservation.module';
import { WebSocketModule } from '../websocket.module';

describe('WebSocketGateway (Integration)', () => {
  let app: INestApplication;
  let clientSocket: Socket;
  let jwtService: JwtService;
  let prismaService: PrismaService;
  let kafkaService: KafkaService;

  const mockRestaurant = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    name: 'Test Restaurant',
    slug: 'test-restaurant',
    description: 'A test restaurant',
    cuisine: ['Italian'],
    priceRange: 2,
    address: {},
    latitude: 40.7128,
    longitude: -74.006,
    timezone: 'UTC',
    rating: 4.5,
    reviewCount: 100,
    photos: [],
    settings: { autoConfirm: true },
    operatingHours: [],
    status: 'active',
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  const staffUser = {
    id: 'staff-1',
    email: 'staff@test.com',
    role: 'staff',
    restaurantIds: ['550e8400-e29b-41d4-a716-446655440000'],
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ReservationModule,
        WebSocketModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    jwtService = app.get(JwtService);
    prismaService = app.get(PrismaService);
    kafkaService = app.get(KafkaService);

    // Mock Prisma
    jest.spyOn(prismaService.restaurant, 'findUnique').mockResolvedValue(mockRestaurant);

    // Mock Kafka
    jest.spyOn(kafkaService, 'publishReservationCreated').mockResolvedValue();
    jest.spyOn(kafkaService, 'publishReservationUpdated').mockResolvedValue();
    jest.spyOn(kafkaService, 'publishReservationCancelled').mockResolvedValue();
    jest.spyOn(kafkaService, 'publishReservationSeated').mockResolvedValue();
    jest.spyOn(kafkaService, 'publishTableStatusChanged').mockResolvedValue();
    jest.spyOn(kafkaService, 'publishWaitlistEntryAdded').mockResolvedValue();
    jest.spyOn(kafkaService, 'publishWaitlistEntryUpdated').mockResolvedValue();
    jest.spyOn(kafkaService, 'publishWaitlistEntryRemoved').mockResolvedValue();
    jest.spyOn(kafkaService, 'publishWaitlistEntrySeated').mockResolvedValue();

    await app.listen(0); // Use random port
    const server = app.getHttpServer();
    const port = server.address().port;

    // Create JWT token for staff
    const token = jwtService.sign({
      sub: staffUser.id,
      email: staffUser.email,
      role: staffUser.role,
      restaurantIds: staffUser.restaurantIds,
    });

    // Connect client socket
    clientSocket = io(`http://localhost:${port}/restaurant`, {
      auth: { token },
      transports: ['websocket'],
      forceNew: true,
    });
  });

  afterAll(async () => {
    clientSocket.disconnect();
    await app.close();
  });

  describe('Connection', () => {
    it('should connect with valid JWT token', (done) => {
      clientSocket.on('connect', () => {
        expect(clientSocket.connected).toBe(true);
        done();
      });

      clientSocket.on('connect_error', (error) => {
        done.fail(`Connection failed: ${error.message}`);
      });
    });

    it('should receive welcome message on connection', (done) => {
      clientSocket.on('connected', (data) => {
        expect(data).toEqual({
          message: 'Connected to restaurant dashboard',
          timestamp: expect.any(String),
          restaurantIds: staffUser.restaurantIds,
        });
        done();
      });
    });

    it('should reject connection without token', (done) => {
      const invalidSocket = io(`http://localhost:${app.getHttpServer().address().port}/restaurant`, {
        transports: ['websocket'],
        forceNew: true,
      });

      invalidSocket.on('connect_error', (error) => {
        expect(error.message).toContain('Authentication');
        invalidSocket.disconnect();
        done();
      });
    });
  });

  describe('Event Handling', () => {
    it('should handle reservation_created event', (done) => {
      const testData = {
        reservationId: 'res-123',
        restaurantId: '550e8400-e29b-41d4-a716-446655440000',
        reservation: { id: 'res-123', guestName: 'John Doe' },
      };

      clientSocket.emit('reservation_created', testData);

      // The event should be broadcasted back to clients in the same room
      clientSocket.on('reservation_created', (receivedData) => {
        expect(receivedData).toEqual({
          ...testData,
          timestamp: expect.any(String),
        });
        done();
      });
    });

    it('should handle reservation_updated event', (done) => {
      const testData = {
        reservationId: 'res-123',
        restaurantId: '550e8400-e29b-41d4-a716-446655440000',
        reservation: { id: 'res-123', status: 'confirmed' },
        changes: { status: 'confirmed' },
      };

      clientSocket.emit('reservation_updated', testData);

      clientSocket.on('reservation_updated', (receivedData) => {
        expect(receivedData).toEqual({
          ...testData,
          timestamp: expect.any(String),
        });
        done();
      });
    });

    it('should handle table_status_changed event', (done) => {
      const testData = {
        tableId: 'table-1',
        restaurantId: '550e8400-e29b-41d4-a716-446655440000',
        oldStatus: 'available',
        newStatus: 'occupied',
        changedBy: 'staff-1',
      };

      clientSocket.emit('table_status_changed', testData);

      clientSocket.on('table_status_changed', (receivedData) => {
        expect(receivedData).toEqual({
          ...testData,
          timestamp: expect.any(String),
        });
        done();
      });
    });

    it('should handle waitlist events', (done) => {
      const testData = {
        id: 'waitlist-1',
        restaurantId: '550e8400-e29b-41d4-a716-446655440000',
        guestName: 'Jane Doe',
        partySize: 4,
      };

      clientSocket.emit('waitlist_entry_added', testData);

      clientSocket.on('waitlist_entry_added', (receivedData) => {
        expect(receivedData).toEqual({
          ...testData,
          timestamp: expect.any(String),
        });
        done();
      });
    });

    it('should only receive events for authorized restaurants', (done) => {
      const unauthorizedData = {
        reservationId: 'res-456',
        restaurantId: 'different-restaurant-id', // Not in user's restaurantIds
        reservation: { id: 'res-456' },
      };

      let eventReceived = false;

      clientSocket.on('reservation_created', () => {
        eventReceived = true;
      });

      clientSocket.emit('reservation_created', unauthorizedData);

      // Wait a bit and check that no event was received
      setTimeout(() => {
        expect(eventReceived).toBe(false);
        done();
      }, 100);
    });
  });

  describe('Connection Management', () => {
    it('should handle disconnection gracefully', (done) => {
      clientSocket.on('disconnect', (reason) => {
        expect(reason).toBeDefined();
        done();
      });

      clientSocket.disconnect();
    });

    it('should support multiple restaurant rooms', (done) => {
      // This would require creating a client with multiple restaurant IDs
      // For now, just verify the connection works
      expect(clientSocket.connected).toBe(false); // Should be disconnected from previous test

      const newSocket = io(`http://localhost:${app.getHttpServer().address().port}/restaurant`, {
        auth: {
          token: jwtService.sign({
            sub: staffUser.id,
            email: staffUser.email,
            role: staffUser.role,
            restaurantIds: ['rest-1', 'rest-2'], // Multiple restaurants
          })
        },
        transports: ['websocket'],
        forceNew: true,
      });

      newSocket.on('connect', () => {
        expect(newSocket.connected).toBe(true);
        newSocket.disconnect();
        done();
      });
    });

    it('should rate limit excessive event emissions', (done) => {
      // Send many events rapidly to trigger rate limiting
      for (let i = 0; i < 150; i++) {
        clientSocket.emit('reservation_created', {
          reservationId: `res-${i}`,
          restaurantId: '550e8400-e29b-41d4-a716-446655440000',
          reservation: { id: `res-${i}`, guestName: `Guest ${i}` },
        });
      }

      // The rate limiter should prevent excessive events
      // This test verifies the system doesn't crash under load
      setTimeout(() => {
        expect(clientSocket.connected).toBe(true);
        done();
      }, 1000);
    });

    it('should rate limit connection attempts from same IP', (done) => {
      const connectionPromises: Promise<any>[] = [];

      // Attempt many connections rapidly
      for (let i = 0; i < 15; i++) {
        const socket = io(`http://localhost:${app.getHttpServer().address().port}/restaurant`, {
          auth: { token: jwtService.sign({ ...staffUser, sub: `user-${i}` }) },
          transports: ['websocket'],
          forceNew: true,
        });

        connectionPromises.push(new Promise((resolve) => {
          socket.on('connect', () => {
            socket.disconnect();
            resolve('connected');
          });
          socket.on('connect_error', () => {
            socket.disconnect();
            resolve('rate_limited');
          });
        }));
      }

      Promise.all(connectionPromises).then((results) => {
        const connectedCount = results.filter(r => r === 'connected').length;
        const rateLimitedCount = results.filter(r => r === 'rate_limited').length;

        // Some connections should be rate limited
        expect(rateLimitedCount).toBeGreaterThan(0);
        expect(connectedCount + rateLimitedCount).toBe(15);
        done();
      });
    });
  });
});
