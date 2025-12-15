# Story 5.1: Notification Service Setup

**Status:** Done
**Story Points:** 5
**Priority:** P1 (First story in Epic 5)
**Epic:** 5 - Booking Notifications

---

## Story

As the **system**,
I want a **Notification Service**,
So that **messages can be delivered**.

---

## Acceptance Criteria

### AC1: NestJS Service Scaffold

**Given** the notification service is deployed
**When** it starts up
**Then** it:
- Runs on port 3006 (from Architecture)
- Exposes health check endpoints (`/health`, `/ready`)
- Connects to PostgreSQL database
- Connects to Redis for caching/queue management
- Logs startup information

### AC2: Kafka Consumer Setup

**Given** the service is running
**When** reservation events are published to Kafka
**Then** the service:
- Consumes from `reservations.reservation.created` topic
- Consumes from `reservations.reservation.cancelled` topic
- Acknowledges messages after processing
- Handles deserialization errors gracefully

### AC3: Notification Entity and Repository

**Given** a notification is created
**When** it is stored in the database
**Then** the `notifications` table contains:
- `id`: UUID primary key
- `user_id`: Reference to user (nullable for guest bookings)
- `reservation_id`: Reference to reservation
- `type`: Enum (`EMAIL_CONFIRMATION`, `SMS_CONFIRMATION`, `EMAIL_REMINDER`, `SMS_REMINDER`, `CANCELLATION`)
- `channel`: Enum (`EMAIL`, `SMS`, `PUSH`)
- `status`: Enum (`PENDING`, `SENT`, `DELIVERED`, `FAILED`, `BOUNCED`)
- `recipient`: Email or phone number
- `content`: JSONB with template data
- `sent_at`: Timestamp when sent
- `delivered_at`: Timestamp when delivered (from webhook)
- `error_message`: Error details if failed
- `retry_count`: Number of retry attempts
- `created_at`, `updated_at`: Timestamps

### AC4: Retry Mechanism for Failed Notifications

**Given** a notification fails to send
**When** the retry logic executes
**Then** the system:
- Retries up to 3 times with exponential backoff (1min, 5min, 30min)
- Updates `retry_count` after each attempt
- Marks as `FAILED` after max retries exhausted
- Logs each retry attempt with error details

### AC5: Delivery Status Tracking

**Given** a notification is sent
**When** the delivery status changes
**Then** the system:
- Updates `status` field appropriately
- Records `sent_at` when provider accepts message
- Records `delivered_at` when delivery confirmed (webhook)
- Stores `error_message` for failures
- Emits `notifications.notification.status-changed` event

---

## Tasks / Subtasks

- [x] **Task 1: Create NestJS Service Scaffold** (AC: 1)
  - [x] 1.1: Create `apps/services/notification` directory structure with NestJS CLI
  - [x] 1.2: Configure `package.json` with dependencies (matching reservation-service pattern)
  - [x] 1.3: Create `main.ts` with port 3006 and Swagger setup
  - [x] 1.4: Create `app.module.ts` with ConfigModule, health checks
  - [x] 1.5: Create `health.controller.ts` with `/health` and `/ready` endpoints
  - [x] 1.6: Create `.env.example` with required environment variables
  - [x] 1.7: Add unit tests for health controller

- [x] **Task 2: Configure Database Connection** (AC: 1, 3)
  - [x] 2.1: Add Prisma client dependency and configuration
  - [x] 2.2: Create notification entity types in `@repo/shared-types`
  - [x] 2.3: Add `Notification` model to Prisma schema
  - [x] 2.4: Generate and run migration for notifications table
  - [x] 2.5: Create `notifications.repository.ts` with CRUD operations
  - [x] 2.6: Add unit tests for repository

- [x] **Task 3: Setup Kafka Consumer** (AC: 2)
  - [x] 3.1: Add KafkaJS dependency
  - [x] 3.2: Create `kafka.module.ts` with consumer configuration
  - [x] 3.3: Create `reservation-events.consumer.ts` for event handling
  - [x] 3.4: Implement `ReservationCreated` event handler
  - [x] 3.5: Implement `ReservationCancelled` event handler
  - [x] 3.6: Add error handling and dead letter queue support
  - [x] 3.7: Add unit tests for consumer

- [x] **Task 4: Implement Notification Service Core** (AC: 3, 4, 5)
  - [x] 4.1: Create `notification.service.ts` with core business logic
  - [x] 4.2: Implement `createNotification()` method
  - [x] 4.3: Implement `updateStatus()` method
  - [x] 4.4: Implement `scheduleRetry()` method
  - [x] 4.5: Create `notification.controller.ts` for status webhooks
  - [x] 4.6: Add unit tests for notification service

- [x] **Task 5: Implement Retry Queue with Bull** (AC: 4)
  - [x] 5.1: Add Bull queue dependency (backed by Redis)
  - [x] 5.2: Create `retry.queue.ts` for failed notification retries
  - [x] 5.3: Implement exponential backoff logic (1min, 5min, 30min)
  - [x] 5.4: Create `retry.processor.ts` to handle retry jobs
  - [x] 5.5: Add max retry limit (3 attempts)
  - [x] 5.6: Add unit tests for retry logic

- [x] **Task 6: Event Publishing and Integration** (AC: 5)
  - [x] 6.1: Create Kafka producer for status events
  - [x] 6.2: Implement `notifications.notification.status-changed` event publishing
  - [x] 6.3: Add integration test for full event flow
  - [x] 6.4: Update sprint-status.yaml

---

## Dev Notes

### Architecture Context

**From Architecture Document (Service Architecture Section):**

```
#### Notification Service

**Purpose:** Multi-channel notification delivery

**Event Consumers:**

- `reservations.reservation.created` → Send confirmation
- `reservations.reservation.cancelled` → Send cancellation notice

**Channels:**
| Channel | Provider | Use Case |
|---------|----------|----------|
| Email | SendGrid | Confirmations, reminders |
| SMS | Twilio | Confirmations, reminders |
| Push | FCM/APNs | Real-time updates |

**Template Engine:** Handlebars with i18n support
```

**Port Assignment:** 3006 (per epics.md Story 5.1 Technical Notes)

### Existing Service Patterns to Follow

**From Reservation Service (apps/services/reservation):**
- NestJS 10.x with ConfigModule, Swagger
- Prisma client for database
- KafkaJS for event streaming
- IoRedis for Redis connections
- Jest for testing

**Package.json Dependencies Pattern:**
```json
{
  "dependencies": {
    "@nestjs/common": "^10.0.0",
    "@nestjs/config": "^3.1.1",
    "@nestjs/core": "^10.0.0",
    "@nestjs/platform-express": "^10.0.0",
    "@nestjs/swagger": "^7.1.17",
    "@nestjs/throttler": "^5.2.0",
    "@nestjs/bull": "^10.0.0",
    "@prisma/client": "^5.7.1",
    "@repo/shared-types": "workspace:*",
    "bull": "^4.12.0",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.0",
    "ioredis": "^5.3.2",
    "kafkajs": "^2.2.4"
  }
}
```

### Database Schema (Prisma)

```prisma
// packages/db-schema/prisma/schema.prisma

enum NotificationType {
  EMAIL_CONFIRMATION
  SMS_CONFIRMATION
  EMAIL_REMINDER
  SMS_REMINDER
  CANCELLATION
}

enum NotificationChannel {
  EMAIL
  SMS
  PUSH
}

enum NotificationStatus {
  PENDING
  SENT
  DELIVERED
  FAILED
  BOUNCED
}

model Notification {
  id            String              @id @default(uuid())
  userId        String?             @map("user_id")
  reservationId String              @map("reservation_id")
  type          NotificationType
  channel       NotificationChannel
  status        NotificationStatus  @default(PENDING)
  recipient     String              // Email or phone number
  content       Json                // Template data
  sentAt        DateTime?           @map("sent_at")
  deliveredAt   DateTime?           @map("delivered_at")
  errorMessage  String?             @map("error_message")
  retryCount    Int                 @default(0) @map("retry_count")
  createdAt     DateTime            @default(now()) @map("created_at")
  updatedAt     DateTime            @updatedAt @map("updated_at")

  user        User?       @relation(fields: [userId], references: [id])
  reservation Reservation @relation(fields: [reservationId], references: [id])

  @@map("notifications")
  @@index([reservationId])
  @@index([userId])
  @@index([status])
}
```

### Kafka Event Schemas

**Consumed Events (from Reservation Service):**

```typescript
// reservations.reservation.created
interface ReservationCreatedEvent {
  id: string;
  restaurantId: string;
  restaurantName: string;
  userId?: string;
  guestInfo: {
    name: string;
    email: string;
    phone: string;
  };
  partySize: number;
  slotStart: string; // ISO 8601
  slotEnd: string;
  confirmationCode: string;
  createdAt: string;
}

// reservations.reservation.cancelled
interface ReservationCancelledEvent {
  id: string;
  restaurantId: string;
  restaurantName: string;
  guestInfo: {
    name: string;
    email: string;
    phone: string;
  };
  partySize: number;
  slotStart: string;
  cancelledAt: string;
  cancelReason?: string;
}
```

**Published Events:**

```typescript
// notifications.notification.status-changed
interface NotificationStatusChangedEvent {
  notificationId: string;
  reservationId: string;
  type: NotificationType;
  channel: NotificationChannel;
  previousStatus: NotificationStatus;
  newStatus: NotificationStatus;
  timestamp: string;
  errorMessage?: string;
}
```

### Retry Queue Configuration (Bull)

```typescript
// From Epic 4 retrospective - exponential backoff pattern
const RETRY_DELAYS = [
  60 * 1000,      // 1 minute
  5 * 60 * 1000,  // 5 minutes
  30 * 60 * 1000, // 30 minutes
];

const MAX_RETRIES = 3;
```

### Project Structure

```
apps/services/notification/
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── health/
│   │   └── health.controller.ts
│   ├── config/
│   │   └── configuration.ts
│   ├── kafka/
│   │   ├── kafka.module.ts
│   │   └── reservation-events.consumer.ts
│   ├── notifications/
│   │   ├── notifications.module.ts
│   │   ├── notifications.service.ts
│   │   ├── notifications.controller.ts
│   │   ├── notifications.repository.ts
│   │   └── dto/
│   │       └── index.ts
│   └── queue/
│       ├── queue.module.ts
│       ├── retry.queue.ts
│       └── retry.processor.ts
├── test/
│   └── app.e2e-spec.ts
├── .env.example
├── nest-cli.json
├── package.json
└── tsconfig.json
```

### Environment Variables

```bash
# .env.example
NODE_ENV=development
PORT=3006

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/restaurant_reservation

# Redis (for Bull queue)
REDIS_HOST=localhost
REDIS_PORT=6379

# Kafka
KAFKA_BROKERS=localhost:9092
KAFKA_CLIENT_ID=notification-service
KAFKA_GROUP_ID=notification-service-group

# Future: Email/SMS providers (not implemented in this story)
# SENDGRID_API_KEY=
# TWILIO_ACCOUNT_SID=
# TWILIO_AUTH_TOKEN=
```

### Previous Story Intelligence

**From Epic 4 Retrospective:**
- Bull queue recommended for scheduled jobs (Story 5.4 reminder)
- Check user notification preferences before sending
- Event-driven architecture established with Kafka

**From Story 4-14 (Booking Analytics):**
- PII sanitization pattern available at `lib/analytics/booking-analytics.ts`
- Consider reusing sanitization for notification content logging

### Testing Strategy

**Unit Tests:**
- Health controller responds correctly
- Notification service CRUD operations
- Retry logic with exponential backoff
- Kafka consumer message handling

**Integration Tests:**
- Full event flow: Kafka message → Notification created → Status updated
- Retry queue processes failed notifications
- Database operations work correctly

### Out of Scope for This Story

- SendGrid/Twilio actual integration (Story 5.2, 5.3)
- Email/SMS template rendering (Story 5.2, 5.3)
- Reminder scheduling (Story 5.4)
- Push notifications (future story)
- Actual message delivery (just infrastructure)

### References

- [Source: docs/epics.md#Story-5.1] - Original story requirements
- [Source: docs/architecture.md#Notification-Service] - Service specification
- [Source: docs/architecture.md#ADR-003] - Kafka event streaming
- [Source: apps/services/reservation/package.json] - Dependency pattern
- [Source: docs/sprint-artifacts/epic-4-retro-2025-12-07.md] - Epic 4 learnings

---

## Definition of Done

- [x] NestJS service runs on port 3006 with health checks
- [x] Database migrations applied for notifications table
- [x] Kafka consumer configured for reservation events
- [x] Notification entity with all required fields
- [x] Retry queue with Bull and exponential backoff
- [x] Delivery status tracking implemented
- [x] Status change events published to Kafka
- [x] Unit tests >80% coverage
- [x] Integration test for event flow
- [ ] All existing tests in monorepo still pass
- [ ] Code reviewed and approved

---

## Dev Agent Record

### Context Reference

- Previous Epic: 4 - Availability & Booking (complete with retrospective)
- Related Stories: 1.3 (NestJS scaffold), 4.5 (Reservation API - event source)
- Epic Context: Epic 5 - Booking Notifications (first story)
- Dependencies: Epic 4 complete (reservation events available)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

None

### Completion Notes List

1. **Task 1 - NestJS Service Scaffold Complete:**
   - Created full service structure at `apps/services/notification/`
   - Port 3006 with Swagger documentation
   - Health endpoints: `/health`, `/ready`, `/live`
   - Follows reservation-service patterns exactly

2. **Task 2 - Database Connection Complete:**
   - Added Notification model to Prisma schema with all fields from AC3
   - Created notification types in `@repo/shared-types`
   - NotificationsRepository with full CRUD operations

3. **Task 3 - Kafka Consumer Complete:**
   - KafkaConsumerService subscribes to `reservations.reservation.created` and `reservations.reservation.cancelled`
   - ReservationEventsConsumer processes events with stub handlers
   - Type guards for event validation

4. **Task 4 - Notification Service Core Complete:**
   - NotificationsService with createNotification, updateStatus, scheduleRetry
   - createConfirmationNotifications and createCancellationNotifications
   - Status change event publishing to Kafka
   - NotificationsController with webhook endpoints

5. **Task 5 - Retry Queue with Bull Complete:**
   - RetryQueueService with exponential backoff (1min, 5min, 30min)
   - RetryProcessor handles retry jobs
   - Max 3 retries per AC4 requirement

6. **Task 6 - Event Publishing Complete:**
   - KafkaProducerService publishes `notifications.notification.status-changed`
   - Integration test created for full event flow

### File List

**New Service Files (apps/services/notification/):**
- `package.json` - Dependencies matching reservation-service
- `tsconfig.json` - TypeScript config
- `nest-cli.json` - NestJS CLI config
- `jest.config.js` - Jest with 80% coverage threshold
- `.env.example` - Environment variables
- `src/main.ts` - Bootstrap with port 3006
- `src/app.module.ts` - Main module with all imports
- `src/config/configuration.ts` - Zod-validated env config

**Prisma/Redis Modules:**
- `src/prisma/prisma.module.ts`
- `src/prisma/prisma.service.ts`
- `src/redis/redis.module.ts`
- `src/redis/redis.service.ts`

**Health Module:**
- `src/health/health.module.ts`
- `src/health/health.controller.ts`
- `src/health/__tests__/health.controller.spec.ts`

**Kafka Module:**
- `src/kafka/kafka.module.ts`
- `src/kafka/kafka-consumer.service.ts`
- `src/kafka/kafka-producer.service.ts`
- `src/kafka/reservation-events.consumer.ts`
- `src/kafka/events/index.ts`
- `src/kafka/events/notification-status-changed.event.ts`
- `src/kafka/events/reservation-events.ts`
- `src/kafka/__tests__/kafka-consumer.service.spec.ts`
- `src/kafka/__tests__/reservation-events.consumer.spec.ts`

**Notifications Module:**
- `src/notifications/notifications.module.ts`
- `src/notifications/notifications.service.ts`
- `src/notifications/notifications.controller.ts`
- `src/notifications/notifications.repository.ts`
- `src/notifications/dto/index.ts`
- `src/notifications/__tests__/notifications.service.spec.ts`
- `src/notifications/__tests__/notifications.repository.spec.ts`

**Queue Module:**
- `src/queue/queue.module.ts`
- `src/queue/retry.queue.ts`
- `src/queue/retry.processor.ts`
- `src/queue/__tests__/retry.queue.spec.ts`

**Integration Test:**
- `test/app.e2e-spec.ts`

**Shared Types Updates:**
- `packages/shared-types/src/notification.ts` - New file
- `packages/shared-types/src/index.ts` - Updated exports

**Prisma Schema Updates:**
- `packages/db-schema/prisma/schema.prisma` - Added Notification model, enums, and User relation

---

## Change Log

| Date       | Change                               | Author     |
| ---------- | ------------------------------------ | ---------- |
| 2025-12-07 | Story created with comprehensive context | SM Agent (create-story workflow) |
| 2025-12-08 | Implementation complete, ready for code review | Dev Agent (Claude Opus 4.5) |

---

_Story 5.1 implementation complete - pending code review._

