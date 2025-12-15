---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8]
inputDocuments:
  - docs/sprint-artifacts/bmad_production_grade_restaurant_reservation_system_prd_english.md
  - docs/ux-design-specification.md
workflowType: 'architecture'
lastStep: 8
project_name: 'restaurant-reservation'
user_name: 'arda'
date: '2025-12-04'
status: complete
---

# Architecture Decision Document: restaurant-reservation

**Author:** arda
**Date:** 2025-12-04
**Status:** ✅ Complete

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [System Context](#system-context)
3. [Technology Decisions](#technology-decisions)
4. [Service Architecture](#service-architecture)
5. [Data Architecture](#data-architecture)
6. [API Design](#api-design)
7. [Security Architecture](#security-architecture)
8. [Infrastructure & Deployment](#infrastructure--deployment)
9. [Observability](#observability)
10. [Development Guidelines](#development-guidelines)

---

## Executive Summary

### Project Overview

A production-grade, cloud-native restaurant reservation platform built on microservices architecture. The system enables diners to discover and book restaurants while providing staff with real-time operational tools.

### Architectural Goals

| Goal                | Approach                                                            |
| ------------------- | ------------------------------------------------------------------- |
| **Scalability**     | Horizontal scaling via stateless microservices + Kubernetes HPA     |
| **Reliability**     | 99.9% uptime via redundancy, circuit breakers, graceful degradation |
| **Performance**     | p95 ≤ 300ms via caching, CDN, optimized queries                     |
| **Security**        | Zero-trust, OAuth2/OIDC, encryption at rest and in transit          |
| **Maintainability** | Clear service boundaries, comprehensive testing, documentation      |
| **Observability**   | Distributed tracing, centralized logging, metrics dashboards        |

### Key Architectural Decisions

| Decision                | Choice                      | Rationale                                          |
| ----------------------- | --------------------------- | -------------------------------------------------- |
| Architecture Style      | Microservices               | Scalability, team autonomy, polyglot support       |
| Primary Language        | TypeScript (Node.js/NestJS) | Developer productivity, ecosystem, type safety     |
| Database                | PostgreSQL                  | ACID compliance, JSON support, proven reliability  |
| Message Broker          | Kafka                       | Event sourcing, replay capability, high throughput |
| Container Orchestration | Kubernetes                  | Industry standard, auto-scaling, self-healing      |
| API Style               | REST + WebSocket            | REST for CRUD, WebSocket for real-time updates     |

---

## System Context

### C4 Context Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              EXTERNAL SYSTEMS                                │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐      │
│  │  Stripe  │  │  Twilio  │  │ SendGrid │  │  Google  │  │  Mapbox  │      │
│  │ Payments │  │   SMS    │  │  Email   │  │ Calendar │  │   Maps   │      │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘      │
└───────┼─────────────┼─────────────┼─────────────┼─────────────┼────────────┘
        │             │             │             │             │
        └─────────────┴─────────────┴──────┬──────┴─────────────┘
                                           │
┌──────────────────────────────────────────┼──────────────────────────────────┐
│                                          │                                   │
│                    ┌─────────────────────▼─────────────────────┐            │
│                    │     RESTAURANT RESERVATION PLATFORM       │            │
│                    │                                           │            │
│                    │  ┌─────────┐ ┌─────────┐ ┌─────────┐     │            │
│                    │  │   API   │ │  Auth   │ │  Event  │     │            │
│                    │  │ Gateway │ │ Service │ │   Bus   │     │            │
│                    │  └────┬────┘ └────┬────┘ └────┬────┘     │            │
│                    │       │           │           │          │            │
│                    │  ┌────┴───────────┴───────────┴────┐     │            │
│                    │  │       MICROSERVICES LAYER       │     │            │
│                    │  │  User│Restaurant│Reservation│...│     │            │
│                    │  └─────────────────────────────────┘     │            │
│                    │                                           │            │
│                    └─────────────────────────────────────────┘            │
│                                          ▲                                   │
└──────────────────────────────────────────┼──────────────────────────────────┘
                                           │
        ┌──────────────────────────────────┼──────────────────────────────────┐
        │                                  │                                   │
        ▼                                  ▼                                   ▼
   ┌─────────┐                       ┌─────────┐                        ┌─────────┐
   │  Diner  │                       │  Host   │                        │  Admin  │
   │   Web   │                       │Dashboard│                        │ Portal  │
   └─────────┘                       └─────────┘                        └─────────┘
```

### System Actors

| Actor                 | Description             | Primary Interactions              |
| --------------------- | ----------------------- | --------------------------------- |
| **Diner**             | End-user booking tables | Search, book, manage reservations |
| **Host**              | Restaurant staff        | View/manage reservations, seating |
| **Admin**             | Platform operator       | Restaurant onboarding, analytics  |
| **External Services** | Third-party APIs        | Payments, notifications, maps     |

---

## Technology Decisions

### ADR-001: Primary Programming Language

**Decision:** TypeScript with Node.js (NestJS framework)

**Context:** Need a language that supports rapid development, has strong typing, and works well for both frontend and backend.

**Options Considered:**
| Option | Pros | Cons |
|--------|------|------|
| TypeScript/Node | Full-stack consistency, large ecosystem, fast development | Single-threaded, memory limits |
| Go | Performance, concurrency, small binaries | Smaller ecosystem, less rapid development |
| Java/Kotlin | Enterprise proven, strong typing, performance | Heavyweight, slower iteration |

**Rationale:**

- Full-stack TypeScript enables code sharing (types, validation)
- NestJS provides enterprise patterns (DI, modules, decorators)
- Rich ecosystem for web development
- Team productivity and hiring advantage
- Performance sufficient for reservation loads

**Consequences:**

- Must handle CPU-intensive tasks carefully (worker threads or offload)
- Memory management requires attention at scale

---

### ADR-002: Database Selection

**Decision:** PostgreSQL as primary database, Redis for caching and distributed locks

**Context:** Need ACID transactions for reservation integrity, with caching for performance.

**Database Strategy:**

| Data Type                           | Storage               | Rationale                   |
| ----------------------------------- | --------------------- | --------------------------- |
| Transactional (Users, Reservations) | PostgreSQL            | ACID, consistency           |
| Session/Cache                       | Redis                 | Speed, TTL support          |
| Distributed Locks                   | Redis                 | Reservation slot holding    |
| Search (Optional)                   | ElasticSearch         | Full-text restaurant search |
| Analytics                           | TimescaleDB extension | Time-series metrics         |

**Schema Design Principles:**

- UUIDs for primary keys (distributed-friendly)
- Soft deletes for audit trail
- JSON columns for flexible metadata
- Proper indexing strategy

---

### ADR-003: Message Broker

**Decision:** Apache Kafka for event streaming

**Context:** Need reliable async communication between services with replay capability.

**Event Categories:**

| Category           | Examples                                | Retention |
| ------------------ | --------------------------------------- | --------- |
| Domain Events      | ReservationCreated, TableStatusChanged  | 7 days    |
| Integration Events | NotificationRequested, PaymentProcessed | 3 days    |
| Audit Events       | UserLoggedIn, SettingsChanged           | 90 days   |

**Topic Naming Convention:**

```
{domain}.{entity}.{action}

Examples:
- reservations.reservation.created
- restaurants.table.status-changed
- notifications.email.requested
```

---

### ADR-004: API Gateway Strategy

**Decision:** Kong API Gateway with custom plugins

**Responsibilities:**

| Function         | Implementation                 |
| ---------------- | ------------------------------ |
| Routing          | Path-based routing to services |
| Authentication   | JWT validation plugin          |
| Rate Limiting    | Token bucket algorithm         |
| CORS             | Configurable per-route         |
| Request Logging  | Structured JSON logs           |
| Circuit Breaking | Fallback responses             |

**Gateway Routes:**

```yaml
/api/v1/auth/*     → auth-service
/api/v1/users/*    → user-service
/api/v1/restaurants/* → restaurant-service
/api/v1/reservations/* → reservation-service
/api/v1/availability/* → availability-service
/ws/*              → websocket-service
```

---

### ADR-005: Frontend Architecture

**Decision:** Next.js 14+ with App Router

**Context:** Need SSR for SEO, great DX, and modern React patterns.

**Architecture:**

```
┌─────────────────────────────────────────┐
│              NEXT.JS APP                │
├─────────────────────────────────────────┤
│  Pages (App Router)                     │
│  ├── (consumer)/                        │
│  │   ├── page.tsx          # Home       │
│  │   ├── search/                        │
│  │   ├── restaurant/[id]/               │
│  │   └── bookings/                      │
│  ├── (dashboard)/                       │
│  │   ├── layout.tsx        # Host UI    │
│  │   └── reservations/                  │
│  └── (admin)/                           │
│      └── ...                            │
├─────────────────────────────────────────┤
│  Shared                                 │
│  ├── components/ui/        # shadcn/ui  │
│  ├── components/domain/    # Business   │
│  ├── lib/                  # Utilities  │
│  └── hooks/                # React hooks│
└─────────────────────────────────────────┘
```

**State Management:**

- Server State: TanStack Query (React Query)
- Client State: Zustand (minimal global state)
- Form State: React Hook Form + Zod

---

## Service Architecture

### Service Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           API GATEWAY (Kong)                            │
└─────────────────────────────────┬───────────────────────────────────────┘
                                  │
        ┌─────────────────────────┼─────────────────────────┐
        │                         │                         │
        ▼                         ▼                         ▼
┌───────────────┐       ┌───────────────┐       ┌───────────────┐
│  AUTH SERVICE │       │  BFF SERVICE  │       │   WS SERVICE  │
│               │       │   (Backend    │       │  (WebSocket   │
│  - OAuth2     │       │   for Frontend│       │   Real-time)  │
│  - JWT        │       │               │       │               │
│  - Sessions   │       │  - Aggregation│       │  - Live       │
└───────┬───────┘       │  - Formatting │       │    updates    │
        │               └───────┬───────┘       └───────┬───────┘
        │                       │                       │
        └───────────────────────┼───────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        │                       │                       │
        ▼                       ▼                       ▼
┌───────────────┐       ┌───────────────┐       ┌───────────────┐
│ USER SERVICE  │       │  RESTAURANT   │       │ AVAILABILITY  │
│               │       │   SERVICE     │       │   SERVICE     │
│ - Profiles    │       │               │       │               │
│ - Preferences │       │ - CRUD        │       │ - Slot calc   │
│ - History     │       │ - Tables      │       │ - Rules       │
└───────────────┘       │ - Hours       │       │ - Allocation  │
                        └───────────────┘       └───────────────┘
                                │                       │
                                └───────────┬───────────┘
                                            │
                                            ▼
                                ┌───────────────────────┐
                                │  RESERVATION SERVICE  │
                                │                       │
                                │  - Create/Update      │
                                │  - Transactions       │
                                │  - Event Sourcing     │
                                └───────────┬───────────┘
                                            │
                        ┌───────────────────┼───────────────────┐
                        │                   │                   │
                        ▼                   ▼                   ▼
                ┌───────────────┐   ┌───────────────┐   ┌───────────────┐
                │ NOTIFICATION  │   │    PAYMENT    │   │   ANALYTICS   │
                │   SERVICE     │   │    ADAPTER    │   │   SERVICE     │
                │               │   │               │   │               │
                │ - Email       │   │ - Stripe      │   │ - Aggregation │
                │ - SMS         │   │ - Tokenize    │   │ - Metrics     │
                │ - Push        │   │ - Capture     │   │ - Reports     │
                └───────────────┘   └───────────────┘   └───────────────┘
```

### Service Specifications

#### Auth Service

**Purpose:** Authentication and authorization

**Endpoints:**

```
POST   /auth/register
POST   /auth/login
POST   /auth/refresh
POST   /auth/logout
GET    /auth/me
POST   /auth/forgot-password
POST   /auth/reset-password
POST   /auth/verify-email
```

**Technology:**

- Passport.js for strategy management
- JWT with RS256 signing
- Redis for refresh token storage
- Argon2 for password hashing

**Events Published:**

- `auth.user.registered`
- `auth.user.logged-in`
- `auth.password.reset`

---

#### User Service

**Purpose:** User profile and preference management

**Endpoints:**

```
GET    /users/me
PUT    /users/me
GET    /users/me/reservations
GET    /users/me/favorites
POST   /users/me/favorites/:restaurantId
DELETE /users/me/favorites/:restaurantId
PUT    /users/me/preferences
```

**Data Model:**

```typescript
interface User {
  id: string;
  email: string;
  phone?: string;
  name: string;
  avatarUrl?: string;
  preferences: {
    cuisine: string[];
    priceRange: 1 | 2 | 3 | 4;
    notifications: {
      email: boolean;
      sms: boolean;
      push: boolean;
    };
  };
  createdAt: Date;
  updatedAt: Date;
}
```

---

#### Restaurant Service

**Purpose:** Restaurant data management

**Endpoints:**

```
GET    /restaurants
GET    /restaurants/:id
POST   /restaurants              # Admin only
PUT    /restaurants/:id          # Admin only
GET    /restaurants/:id/tables
POST   /restaurants/:id/tables   # Admin only
GET    /restaurants/:id/hours
PUT    /restaurants/:id/hours    # Admin only
GET    /restaurants/:id/photos
POST   /restaurants/:id/photos   # Admin only
```

**Data Model:**

```typescript
interface Restaurant {
  id: string;
  name: string;
  slug: string;
  description: string;
  cuisine: string[];
  priceRange: 1 | 2 | 3 | 4;
  address: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  location: {
    lat: number;
    lng: number;
  };
  timezone: string;
  rating: number;
  reviewCount: number;
  photos: string[];
  operationalHours: OperationalHours[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface Table {
  id: string;
  restaurantId: string;
  name: string;
  capacity: number;
  minPartySize: number;
  maxPartySize: number;
  location: {
    x: number;
    y: number;
    floor: number;
  };
  isOutdoor: boolean;
  isActive: boolean;
}
```

---

#### Availability Service

**Purpose:** Calculate and manage available slots

**Endpoints:**

```
GET    /availability/:restaurantId
       ?date=YYYY-MM-DD
       &partySize=4
       &duration=90
```

**Slot Calculation Algorithm:**

```typescript
function calculateAvailableSlots(restaurant: Restaurant, date: Date, partySize: number): Slot[] {
  // 1. Get operational hours for the date
  const hours = getOperationalHours(restaurant, date);

  // 2. Get all tables that fit party size
  const eligibleTables = getTables(restaurant).filter(
    (t) => t.minPartySize <= partySize && t.maxPartySize >= partySize
  );

  // 3. Get existing reservations for the date
  const reservations = getReservations(restaurant.id, date);

  // 4. Generate time slots based on slot duration
  const slots = generateTimeSlots(hours, restaurant.slotDuration);

  // 5. For each slot, check table availability
  return slots.map((slot) => ({
    ...slot,
    available: eligibleTables.some(
      (table) => !hasConflict(reservations, table.id, slot.start, slot.end)
    ),
    tablesAvailable: countAvailableTables(eligibleTables, reservations, slot),
  }));
}
```

**Caching Strategy:**

- Cache availability for 30 seconds
- Invalidate on reservation change
- Pre-compute popular dates

---

#### Reservation Service

**Purpose:** Core booking engine with transactional integrity

**Endpoints:**

```
POST   /reservations
GET    /reservations/:id
PUT    /reservations/:id
DELETE /reservations/:id
GET    /reservations/restaurant/:restaurantId
       ?date=YYYY-MM-DD
       &status=confirmed,pending
```

**Data Model:**

```typescript
interface Reservation {
  id: string;
  restaurantId: string;
  tableId?: string;
  userId?: string;
  guestInfo: {
    name: string;
    email: string;
    phone: string;
  };
  partySize: number;
  slotStart: Date;
  slotEnd: Date;
  status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no-show';
  specialRequests?: string;
  source: 'web' | 'phone' | 'walk-in' | 'partner';
  confirmationCode: string;
  createdAt: Date;
  updatedAt: Date;
  cancelledAt?: Date;
  cancelReason?: string;
}
```

**Transactional Flow:**

```
1. Acquire distributed lock on slot
2. Verify slot still available
3. Create reservation record
4. Update availability cache
5. Publish ReservationCreated event
6. Release lock
7. Return confirmation

On failure: Rollback, release lock, return error
```

**Events Published:**

- `reservations.reservation.created`
- `reservations.reservation.updated`
- `reservations.reservation.cancelled`
- `reservations.reservation.seated`
- `reservations.reservation.completed`

---

#### Notification Service

**Purpose:** Multi-channel notification delivery

**Event Consumers:**

- `reservations.reservation.created` → Send confirmation
- `reservations.reservation.cancelled` → Send cancellation notice
- `reservations.reminder.scheduled` → Send reminder

**Channels:**
| Channel | Provider | Use Case |
|---------|----------|----------|
| Email | SendGrid | Confirmations, reminders |
| SMS | Twilio | Confirmations, reminders |
| Push | FCM/APNs | Real-time updates |

**Template Engine:** Handlebars with i18n support

---

#### WebSocket Service

**Purpose:** Real-time updates for dashboard

**Connection Flow:**

```
1. Client connects with JWT
2. Server validates token
3. Client subscribes to channels:
   - restaurant:{id}:reservations
   - restaurant:{id}:tables
   - restaurant:{id}:waitlist
4. Server pushes updates on events
```

**Message Format:**

```typescript
interface WSMessage {
  type: 'reservation_created' | 'table_updated' | 'waitlist_changed';
  payload: Record<string, any>;
  timestamp: string;
}
```

---

## Data Architecture

### Database Schema (PostgreSQL)

```sql
-- Users
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(20),
  name VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255),
  avatar_url TEXT,
  preferences JSONB DEFAULT '{}',
  email_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- Restaurants
CREATE TABLE restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) UNIQUE NOT NULL,
  description TEXT,
  cuisine VARCHAR(50)[] DEFAULT '{}',
  price_range SMALLINT CHECK (price_range BETWEEN 1 AND 4),
  address JSONB NOT NULL,
  location GEOGRAPHY(POINT, 4326),
  timezone VARCHAR(50) NOT NULL,
  rating DECIMAL(2,1) DEFAULT 0,
  review_count INTEGER DEFAULT 0,
  photos TEXT[] DEFAULT '{}',
  settings JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- Tables
CREATE TABLE tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  name VARCHAR(50) NOT NULL,
  capacity SMALLINT NOT NULL,
  min_party_size SMALLINT DEFAULT 1,
  max_party_size SMALLINT,
  location_meta JSONB DEFAULT '{}',
  is_outdoor BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Operational Hours
CREATE TABLE operational_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  open_time TIME NOT NULL,
  close_time TIME NOT NULL,
  is_closed BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(restaurant_id, day_of_week)
);

-- Availability Rules
CREATE TABLE availability_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  slot_duration_minutes SMALLINT DEFAULT 90,
  lead_time_minutes SMALLINT DEFAULT 30,
  max_advance_days SMALLINT DEFAULT 30,
  min_party_size SMALLINT DEFAULT 1,
  max_party_size SMALLINT DEFAULT 20,
  buffer_minutes SMALLINT DEFAULT 15,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Reservations
CREATE TABLE reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id UUID REFERENCES tables(id),
  user_id UUID REFERENCES users(id),
  guest_name VARCHAR(255) NOT NULL,
  guest_email VARCHAR(255) NOT NULL,
  guest_phone VARCHAR(20) NOT NULL,
  party_size SMALLINT NOT NULL,
  slot_start TIMESTAMPTZ NOT NULL,
  slot_end TIMESTAMPTZ NOT NULL,
  status VARCHAR(20) DEFAULT 'pending',
  special_requests TEXT,
  source VARCHAR(20) DEFAULT 'web',
  confirmation_code VARCHAR(10) UNIQUE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT
);

-- Indexes
CREATE INDEX idx_restaurants_location ON restaurants USING GIST (location);
CREATE INDEX idx_restaurants_cuisine ON restaurants USING GIN (cuisine);
CREATE INDEX idx_reservations_restaurant_date ON reservations (restaurant_id, slot_start);
CREATE INDEX idx_reservations_user ON reservations (user_id);
CREATE INDEX idx_reservations_status ON reservations (status) WHERE status IN ('pending', 'confirmed');

-- Events (for event sourcing)
CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type VARCHAR(50) NOT NULL,
  aggregate_id UUID NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_events_aggregate ON events (aggregate_type, aggregate_id);
CREATE INDEX idx_events_type ON events (event_type);
```

### Caching Strategy (Redis)

| Key Pattern                            | TTL    | Purpose                      |
| -------------------------------------- | ------ | ---------------------------- |
| `session:{userId}`                     | 7 days | User sessions                |
| `availability:{restaurantId}:{date}`   | 30s    | Slot availability            |
| `restaurant:{id}`                      | 5 min  | Restaurant details           |
| `lock:slot:{restaurantId}:{slotStart}` | 3 min  | Slot holding during checkout |
| `rate:{ip}:{endpoint}`                 | 1 min  | Rate limiting counters       |

---

## API Design

### REST API Standards

**Base URL:** `https://api.restaurant-reservation.com/v1`

**Response Format:**

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100
  }
}
```

**Error Format:**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [{ "field": "email", "message": "Invalid email format" }]
  }
}
```

**HTTP Status Codes:**
| Code | Usage |
|------|-------|
| 200 | Success |
| 201 | Created |
| 204 | No Content (delete) |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict (e.g., slot taken) |
| 422 | Unprocessable Entity |
| 429 | Rate Limited |
| 500 | Internal Server Error |

### API Versioning

- URL path versioning: `/v1/`, `/v2/`
- Support previous version for 6 months after new release
- Deprecation headers for sunset dates

### Rate Limiting

| Endpoint Category  | Limit   | Window |
| ------------------ | ------- | ------ |
| Authentication     | 10 req  | 1 min  |
| Public Read        | 100 req | 1 min  |
| Authenticated Read | 200 req | 1 min  |
| Write Operations   | 30 req  | 1 min  |

---

## Security Architecture

### Authentication Flow

```
┌─────────┐     ┌─────────────┐     ┌──────────────┐
│  Client │────▶│ API Gateway │────▶│ Auth Service │
└─────────┘     └─────────────┘     └──────────────┘
     │                                      │
     │ 1. POST /auth/login                  │
     │    {email, password}                 │
     │                                      │
     │                              2. Validate credentials
     │                              3. Generate tokens
     │                                      │
     │◀──────────────────────────────────────
     │ {accessToken, refreshToken}
     │
     │ 4. Store refreshToken (httpOnly cookie)
     │ 5. Use accessToken for API calls
     │
     │ 6. GET /api/v1/users/me
     │    Authorization: Bearer {accessToken}
     │                                      │
     │◀──────────────────────────────────────
     │ {user data}
```

### Token Strategy

| Token         | Lifetime | Storage         | Purpose           |
| ------------- | -------- | --------------- | ----------------- |
| Access Token  | 15 min   | Memory          | API authorization |
| Refresh Token | 7 days   | httpOnly cookie | Token refresh     |
| ID Token      | 15 min   | Memory          | User info (OIDC)  |

### Authorization (RBAC)

**Roles:**

```typescript
enum Role {
  GUEST = 'guest', // Unauthenticated
  USER = 'user', // Registered diner
  STAFF = 'staff', // Restaurant host
  MANAGER = 'manager', // Restaurant manager
  ADMIN = 'admin', // Platform admin
  SUPER_ADMIN = 'super_admin',
}
```

**Permission Matrix:**

| Resource                     | Guest | User | Staff | Manager | Admin |
| ---------------------------- | ----- | ---- | ----- | ------- | ----- |
| View restaurants             | ✓     | ✓    | ✓     | ✓       | ✓     |
| Make reservation             | ✓     | ✓    | ✓     | ✓       | ✓     |
| View own reservations        | -     | ✓    | -     | -       | -     |
| View restaurant reservations | -     | -    | ✓     | ✓       | ✓     |
| Manage reservations          | -     | -    | ✓     | ✓       | ✓     |
| Manage tables                | -     | -    | -     | ✓       | ✓     |
| Manage restaurant            | -     | -    | -     | ✓       | ✓     |
| Manage staff                 | -     | -    | -     | ✓       | ✓     |
| Platform admin               | -     | -    | -     | -       | ✓     |

### Data Protection

- **Encryption at Rest:** PostgreSQL with pgcrypto, AES-256 for sensitive columns
- **Encryption in Transit:** TLS 1.3 everywhere
- **PII Handling:** Hashed phone numbers, encrypted emails
- **Secrets Management:** HashiCorp Vault or AWS Secrets Manager
- **Audit Logging:** All data access logged for 90 days

---

## Infrastructure & Deployment

### Kubernetes Architecture

```yaml
# Namespace structure
namespaces:
  - restaurant-prod
  - restaurant-staging
  - restaurant-dev
  - monitoring
  - logging

# Per-service deployment pattern
apiVersion: apps/v1
kind: Deployment
metadata:
  name: reservation-service
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    spec:
      containers:
        - name: reservation-service
          image: registry/reservation-service:v1.0.0
          resources:
            requests:
              cpu: 100m
              memory: 256Mi
            limits:
              cpu: 500m
              memory: 512Mi
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 10
          readinessProbe:
            httpGet:
              path: /ready
              port: 3000
            initialDelaySeconds: 5
            periodSeconds: 5
```

### CI/CD Pipeline (GitHub Actions)

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run tests
        run: npm test
      - name: Run lint
        run: npm run lint

  build:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - name: Build Docker image
        run: docker build -t $IMAGE .
      - name: Push to registry
        run: docker push $IMAGE

  deploy-staging:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to staging
        run: kubectl apply -f k8s/staging/

  e2e-test:
    needs: deploy-staging
    runs-on: ubuntu-latest
    steps:
      - name: Run E2E tests
        run: npm run test:e2e

  deploy-prod:
    needs: e2e-test
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Deploy to production
        run: kubectl apply -f k8s/prod/
```

### Infrastructure Components

| Component          | Technology                | Purpose                     |
| ------------------ | ------------------------- | --------------------------- |
| Container Registry | AWS ECR / GCR             | Docker image storage        |
| Kubernetes         | EKS / GKE                 | Container orchestration     |
| Load Balancer      | AWS ALB / GCP LB          | Traffic distribution        |
| CDN                | Cloudflare                | Static assets, edge caching |
| Database           | AWS RDS / Cloud SQL       | Managed PostgreSQL          |
| Redis              | ElastiCache / Memorystore | Managed Redis               |
| Kafka              | Confluent Cloud / MSK     | Managed Kafka               |
| DNS                | Route53 / Cloud DNS       | DNS management              |
| SSL                | Let's Encrypt             | TLS certificates            |

---

## Observability

### Metrics (Prometheus)

**Application Metrics:**

```typescript
// HTTP request metrics
http_requests_total{method, path, status}
http_request_duration_seconds{method, path}

// Business metrics
reservations_created_total{restaurant_id, source}
reservations_cancelled_total{restaurant_id, reason}
availability_cache_hit_rate{restaurant_id}
```

**SLO Targets:**

| Metric              | Target | Alerting Threshold |
| ------------------- | ------ | ------------------ |
| Availability        | 99.9%  | < 99.5%            |
| Latency (p95)       | 300ms  | > 500ms            |
| Error Rate          | < 0.1% | > 1%               |
| Reservation Success | > 99%  | < 95%              |

### Logging (ELK Stack)

**Log Format:**

```json
{
  "timestamp": "2024-01-15T10:30:00Z",
  "level": "info",
  "service": "reservation-service",
  "traceId": "abc123",
  "spanId": "def456",
  "message": "Reservation created",
  "context": {
    "reservationId": "uuid",
    "restaurantId": "uuid",
    "userId": "uuid"
  }
}
```

**Log Levels:**

- ERROR: System errors requiring attention
- WARN: Potential issues
- INFO: Business events
- DEBUG: Development debugging (not in prod)

### Tracing (OpenTelemetry)

**Instrumentation:**

- HTTP requests (incoming/outgoing)
- Database queries
- Kafka messages
- Redis operations
- External API calls

**Trace Context Propagation:**

- W3C Trace Context headers
- Baggage for business context (userId, restaurantId)

### Dashboards (Grafana)

**Dashboard Suite:**

1. **Overview:** Request rate, error rate, latency, service health
2. **Reservations:** Bookings/hour, cancellations, no-shows
3. **Performance:** DB query times, cache hit rates, API latencies
4. **Infrastructure:** CPU, memory, network, disk by service

---

## Development Guidelines

### Repository Structure

```
restaurant-reservation/
├── apps/
│   ├── web/                    # Next.js frontend
│   ├── api-gateway/            # Kong configuration
│   └── services/
│       ├── auth/
│       ├── user/
│       ├── restaurant/
│       ├── availability/
│       ├── reservation/
│       ├── notification/
│       └── websocket/
├── packages/
│   ├── shared-types/           # TypeScript types
│   ├── common/                 # Shared utilities
│   ├── db-schema/              # Prisma schema
│   └── event-schemas/          # Kafka event schemas
├── infrastructure/
│   ├── terraform/
│   ├── kubernetes/
│   └── docker/
├── docs/
│   ├── architecture.md
│   ├── api/
│   └── runbooks/
└── scripts/
```

### Code Standards

**TypeScript Configuration:**

```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "esModuleInterop": true
  }
}
```

**Naming Conventions:**
| Element | Convention | Example |
|---------|------------|---------|
| Files | kebab-case | `reservation-service.ts` |
| Classes | PascalCase | `ReservationService` |
| Functions | camelCase | `createReservation` |
| Constants | UPPER_SNAKE | `MAX_PARTY_SIZE` |
| Interfaces | PascalCase (I prefix optional) | `Reservation` |
| Types | PascalCase | `ReservationStatus` |

### Testing Strategy

| Test Type   | Tool             | Coverage Target       |
| ----------- | ---------------- | --------------------- |
| Unit        | Jest             | 80%                   |
| Integration | Jest + Supertest | Key flows             |
| E2E         | Playwright       | Critical paths        |
| Contract    | Pact             | Service interfaces    |
| Load        | k6               | Performance baselines |

**Test File Naming:**

```
*.spec.ts    # Unit tests
*.int.spec.ts # Integration tests
*.e2e.spec.ts # E2E tests
```

### Error Handling

```typescript
// Domain errors
class ReservationError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: Record<string, any>
  ) {
    super(message);
  }
}

// Error codes
const ErrorCodes = {
  SLOT_UNAVAILABLE: 'SLOT_UNAVAILABLE',
  INVALID_PARTY_SIZE: 'INVALID_PARTY_SIZE',
  RESERVATION_NOT_FOUND: 'RESERVATION_NOT_FOUND',
  UNAUTHORIZED: 'UNAUTHORIZED',
  RATE_LIMITED: 'RATE_LIMITED',
} as const;
```

---

## Implementation Roadmap

### Phase 1: Foundation (Core MVP)

| Component            | Priority |
| -------------------- | -------- |
| Auth Service         | P0       |
| User Service         | P0       |
| Restaurant Service   | P0       |
| Availability Service | P0       |
| Reservation Service  | P0       |
| Web Frontend (Diner) | P0       |

### Phase 2: Operations

| Component            | Priority |
| -------------------- | -------- |
| Notification Service | P1       |
| Host Dashboard       | P1       |
| WebSocket Service    | P1       |
| Admin Portal         | P1       |

### Phase 3: Enhancement

| Component              | Priority |
| ---------------------- | -------- |
| Payment Adapter        | P2       |
| Analytics Service      | P2       |
| Search (ElasticSearch) | P2       |
| Mobile responsiveness  | P2       |

### Phase 4: Scale

| Component                | Priority |
| ------------------------ | -------- |
| Multi-region deployment  | P3       |
| Advanced caching         | P3       |
| Performance optimization | P3       |

---

## Appendix

### A. Environment Variables

```bash
# Common
NODE_ENV=production
LOG_LEVEL=info
PORT=3000

# Database
DATABASE_URL=postgresql://user:pass@host:5432/db
REDIS_URL=redis://host:6379

# Auth
JWT_SECRET=xxx
JWT_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d

# External Services
STRIPE_SECRET_KEY=sk_xxx
TWILIO_ACCOUNT_SID=xxx
TWILIO_AUTH_TOKEN=xxx
SENDGRID_API_KEY=xxx

# Kafka
KAFKA_BROKERS=broker1:9092,broker2:9092
KAFKA_CLIENT_ID=reservation-service
```

### B. API Examples

**Create Reservation:**

```bash
POST /api/v1/reservations
Authorization: Bearer {token}
Content-Type: application/json

{
  "restaurantId": "uuid",
  "slotStart": "2024-01-20T19:00:00Z",
  "partySize": 4,
  "guestInfo": {
    "name": "John Doe",
    "email": "john@example.com",
    "phone": "+1234567890"
  },
  "specialRequests": "Window table if available"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "confirmationCode": "ABC123",
    "status": "confirmed",
    "restaurant": {
      "id": "uuid",
      "name": "The Olive Terrace"
    },
    "slotStart": "2024-01-20T19:00:00Z",
    "slotEnd": "2024-01-20T20:30:00Z",
    "partySize": 4
  }
}
```

---

_Document generated via BMAD Architecture workflow_
_Version: 1.0 | Status: Complete_
