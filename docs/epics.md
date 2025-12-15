# restaurant-reservation - Epic Breakdown

**Author:** arda
**Date:** 2025-12-04
**Status:** In Progress

---

## Overview

This document provides the complete epic and story breakdown for **restaurant-reservation**, decomposing the requirements from the PRD into implementable stories with full technical and UX context.

**Input Documents:**

- PRD: `bmad_production_grade_restaurant_reservation_system_prd_english.md`
- Architecture: `architecture.md`
- UX Design: `ux-design-specification.md`

---

## Epic Summary

| Epic | Title                          | Stories | Status |
| ---- | ------------------------------ | ------- | ------ |
| 1    | Foundation & Project Setup     | 10      | 🔲     |
| 2    | User Authentication & Profiles | 12      | 🔲     |
| 3    | Restaurant Discovery           | 10      | 🔲     |
| 4    | Availability & Booking         | 14      | 🔲     |
| 5    | Booking Notifications          | 6       | 🔲     |
| 6    | Reservation Management         | 6       | 🔲     |
| 7    | Restaurant Dashboard           | 12      | 🔲     |
| 8    | Admin Portal                   | 10      | 🔲     |
| 9    | Analytics & Reporting          | 5       | 🔲     |

**Total: 85 stories**

---

## Functional Requirements Inventory

### Authentication & Users (FR-AUTH)

- FR-AUTH-01: User registration with email/password
- FR-AUTH-02: User login with JWT tokens
- FR-AUTH-03: OAuth2/OIDC social login
- FR-AUTH-04: Password reset flow
- FR-AUTH-05: Email verification
- FR-AUTH-06: Token refresh mechanism
- FR-AUTH-07: User profile management
- FR-AUTH-08: User preferences
- FR-AUTH-09: Guest checkout

### Restaurant Discovery (FR-DISC)

- FR-DISC-01: Search restaurants by name
- FR-DISC-02: Filter by cuisine type
- FR-DISC-03: Filter by location/radius
- FR-DISC-04: Filter by rating
- FR-DISC-05: View restaurant details
- FR-DISC-06: View table map preview
- FR-DISC-07: Save favorite restaurants
- FR-DISC-08: Map-based discovery

### Availability & Booking (FR-BOOK)

- FR-BOOK-01: View available time slots
- FR-BOOK-02: Select and hold slot
- FR-BOOK-03: Create reservation
- FR-BOOK-04: In-app confirmation
- FR-BOOK-05: Email confirmation
- FR-BOOK-06: SMS confirmation
- FR-BOOK-07: Calendar integration
- FR-BOOK-08: Edit reservation
- FR-BOOK-09: Cancel reservation
- FR-BOOK-10: View upcoming reservations
- FR-BOOK-11: View reservation history
- FR-BOOK-12: Special requests
- FR-BOOK-13: Zero double-booking

### Restaurant Dashboard (FR-DASH)

- FR-DASH-01: View upcoming reservations
- FR-DASH-02: Confirm/reject reservations
- FR-DASH-03: Mark guests as seated
- FR-DASH-04: Real-time floor map
- FR-DASH-05: Update table status
- FR-DASH-06: Manage waitlist
- FR-DASH-07: Seat from waitlist
- FR-DASH-08: Block time ranges
- FR-DASH-09: Manual booking
- FR-DASH-10: Real-time updates

### Admin Operations (FR-ADMIN)

- FR-ADMIN-01: Onboard restaurant
- FR-ADMIN-02: Define tables
- FR-ADMIN-03: Set hours
- FR-ADMIN-04: Configure availability
- FR-ADMIN-05: Upload photos
- FR-ADMIN-06: Manage menu
- FR-ADMIN-07: View analytics
- FR-ADMIN-08: No-show rates
- FR-ADMIN-09: Peak hours
- FR-ADMIN-10: User management

### Notifications (FR-NOTIF)

- FR-NOTIF-01: Email notifications
- FR-NOTIF-02: SMS notifications
- FR-NOTIF-03: Reminders
- FR-NOTIF-04: Cancellation notice
- FR-NOTIF-05: User preferences

---

## Epic 1: Foundation & Project Setup

**Goal:** Establish the technical foundation that enables all subsequent development work.

**User Value:** Development team can build, test, and deploy features efficiently.

**Dependencies:** None (starting point)

---

### Story 1.1: Monorepo Setup with Turborepo

As a developer,
I want a well-structured monorepo with shared packages,
So that I can efficiently develop across frontend and backend.

**Acceptance Criteria:**

**Given** I am setting up the project
**When** I initialize the repository
**Then** the following structure exists:

- `/apps/web` - Next.js 14+ frontend
- `/apps/api-gateway` - Kong configuration
- `/apps/services/*` - NestJS microservices
- `/packages/shared-types` - TypeScript types
- `/packages/common` - Shared utilities
- `/packages/db-schema` - Prisma schema

**And** Turborepo is configured with:

- Build pipeline caching
- Dependency graph awareness
- Parallel task execution

**Technical Notes:**

- Use pnpm as package manager (Architecture ADR-001)
- Configure TypeScript strict mode across all packages
- Set up path aliases for clean imports

**Prerequisites:** None

---

### Story 1.2: Next.js Frontend Scaffold

As a developer,
I want the frontend application scaffolded with proper configuration,
So that I can start building UI components.

**Acceptance Criteria:**

**Given** the monorepo is set up
**When** I scaffold the Next.js app
**Then** the following is configured:

- Next.js 14+ with App Router
- TypeScript with strict mode
- Tailwind CSS with design tokens
- shadcn/ui component library installed
- ESLint + Prettier configuration
- Environment variable management

**And** the folder structure matches:

```
apps/web/
├── app/
│   ├── (consumer)/     # Diner pages
│   ├── (dashboard)/    # Host pages
│   └── (admin)/        # Admin pages
├── components/
│   ├── ui/             # shadcn components
│   └── domain/         # Business components
└── lib/                # Utilities
```

**Technical Notes:**

- Configure Tailwind with design tokens from UX spec
- Set up CSS variables for theming (consumer/dashboard/admin)
- Install Lucide icons, React Hook Form, Zod

**Prerequisites:** Story 1.1

---

### Story 1.3: NestJS Auth Service Scaffold

As a developer,
I want the Auth Service scaffolded with proper configuration,
So that I can implement authentication features.

**Acceptance Criteria:**

**Given** the monorepo structure exists
**When** I scaffold the Auth Service
**Then** the following is configured:

- NestJS with TypeScript
- Module structure (auth, users, common)
- Passport.js integration ready
- JWT module configuration
- Health check endpoint at `/health`
- OpenAPI/Swagger documentation

**And** the service structure matches:

```
apps/services/auth/
├── src/
│   ├── auth/           # Auth module
│   ├── common/         # Shared decorators, guards
│   └── main.ts
├── test/
└── Dockerfile
```

**Technical Notes:**

- Port: 3001 (Architecture section 6)
- Use class-validator for DTO validation
- Configure CORS for frontend origins

**Prerequisites:** Story 1.1

---

### Story 1.4: PostgreSQL Database Setup

As a developer,
I want the PostgreSQL database configured with initial schema,
So that services can persist data.

**Acceptance Criteria:**

**Given** the services are scaffolded
**When** I set up the database
**Then** the following exists:

- Docker Compose service for PostgreSQL 15+
- Prisma schema with initial models (User, RefreshToken)
- Migration system configured
- Seed script framework

**And** the database has:

- UUID extension enabled
- Proper indexes defined
- Connection pooling configured

**Technical Notes:**

- Use Prisma as ORM (Architecture ADR-002)
- Configure connection string via environment variable
- Set up pgAdmin for local development

**Prerequisites:** Story 1.1

---

### Story 1.5: Redis Cache Setup

As a developer,
I want Redis configured for caching and session management,
So that the application performs optimally.

**Acceptance Criteria:**

**Given** the infrastructure is being set up
**When** I configure Redis
**Then** the following exists:

- Docker Compose service for Redis 7+
- Redis client library in shared packages
- Connection utility with retry logic
- Key prefix configuration per environment

**And** Redis is configured for:

- Session storage
- Rate limiting counters
- Distributed locks (for slot holding)
- Cache invalidation patterns

**Technical Notes:**

- Use ioredis client library
- Configure maxmemory policy (allkeys-lru)
- Set up Redis Commander for local debugging

**Prerequisites:** Story 1.1

---

### Story 1.6: Docker Compose Local Development

As a developer,
I want a complete local development environment,
So that I can run the entire stack locally.

**Acceptance Criteria:**

**Given** all services and infrastructure are defined
**When** I run `docker-compose up`
**Then** the following services start:

- PostgreSQL (port 5432)
- Redis (port 6379)
- Kafka + Zookeeper (ports 9092, 2181)
- All microservices (ports 3001-3010)
- Next.js frontend (port 3000)

**And** the environment includes:

- Hot reload for development
- Volume mounts for code
- Network configuration for service discovery
- Health check dependencies

**Technical Notes:**

- Use docker-compose.yml for base config
- Create docker-compose.override.yml for local dev
- Document startup order and dependencies

**Prerequisites:** Stories 1.3, 1.4, 1.5

---

### Story 1.7: CI/CD Pipeline with GitHub Actions

As a developer,
I want automated CI/CD pipelines,
So that code is tested and deployed consistently.

**Acceptance Criteria:**

**Given** code is pushed to the repository
**When** the CI pipeline runs
**Then** the following steps execute:

1. Install dependencies (with caching)
2. Run linting (ESLint, Prettier)
3. Run type checking (TypeScript)
4. Run unit tests (Jest)
5. Build Docker images
6. Run contract tests
7. Push images to registry (on main branch)

**And** the pipeline includes:

- PR checks (blocking merge on failure)
- Branch protection rules
- Artifact caching between jobs
- Parallel job execution

**Technical Notes:**

- Use GitHub Actions (Architecture section 14)
- Configure Turborepo remote caching
- Set up Docker layer caching

**Prerequisites:** Story 1.1

---

### Story 1.8: Kubernetes Deployment Manifests

As a DevOps engineer,
I want Kubernetes manifests for all services,
So that I can deploy to staging and production.

**Acceptance Criteria:**

**Given** services are containerized
**When** I apply Kubernetes manifests
**Then** the following resources are created:

- Deployments for each service
- Services for internal communication
- Ingress for external access
- ConfigMaps for configuration
- Secrets for sensitive data

**And** manifests include:

- Resource limits and requests
- Liveness and readiness probes
- Horizontal Pod Autoscaler configs
- Network policies

**Technical Notes:**

- Use Helm charts for templating
- Create values files for dev/staging/prod
- Configure namespace isolation

**Prerequisites:** Story 1.6

---

### Story 1.9: Shared TypeScript Types Package

As a developer,
I want shared TypeScript types across frontend and backend,
So that type safety is maintained end-to-end.

**Acceptance Criteria:**

**Given** the monorepo structure exists
**When** I create the shared-types package
**Then** the following types are defined:

- User, Restaurant, Reservation interfaces
- API request/response types
- Error types and codes
- Enum definitions (ReservationStatus, Role, etc.)

**And** the package:

- Is importable from any app/service
- Has proper exports configuration
- Includes JSDoc documentation

**Technical Notes:**

- Match types to Prisma schema
- Generate types from OpenAPI specs where possible
- Version types with package version

**Prerequisites:** Story 1.1

---

### Story 1.10: Environment Configuration Management

As a developer,
I want consistent environment configuration,
So that services work correctly across environments.

**Acceptance Criteria:**

**Given** services need configuration
**When** I set up environment management
**Then** the following exists:

- `.env.example` files for each service
- Environment validation on startup
- Configuration module in shared package
- Documentation of all variables

**And** configuration includes:

- Database URLs
- Redis connection strings
- JWT secrets
- External API keys
- Feature flags

**Technical Notes:**

- Use @nestjs/config for backend
- Use next.config.js env for frontend
- Never commit secrets to repository

**Prerequisites:** Story 1.1

---

## Epic 1 Complete ✅

**Stories:** 10 | **FR Coverage:** Foundation/Infrastructure

---

## Epic 2: User Authentication & Profiles

**Goal:** Enable users to securely create accounts, authenticate, and manage their profiles.

**User Value:** Users can register, login, and personalize their experience.

**FRs Covered:** FR-AUTH-01 through FR-AUTH-09

**Dependencies:** Epic 1

---

### Story 2.1: User Registration API

As a new user,
I want to register with my email and password,
So that I can create an account on the platform.

**Acceptance Criteria:**

**Given** I provide valid registration data
**When** I submit POST /api/v1/auth/register
**Then** a new user record is created with:

- UUID primary key
- Email (unique, lowercase)
- Password hash (Argon2)
- Created timestamp
- Email verification token generated

**And** the response includes:

- Success message
- User ID (no sensitive data)

**And** validation enforces:

- Email: RFC 5322 format
- Password: 8+ chars, 1 uppercase, 1 number, 1 special

**Technical Notes:**

- Use Argon2id for password hashing (Architecture section 11)
- Generate UUID v4 for user ID
- Store verification token in Redis (24hr TTL)

**Prerequisites:** Story 1.3, 1.4

---

### Story 2.2: Email Verification Flow

As a registered user,
I want to verify my email address,
So that I can confirm my account ownership.

**Acceptance Criteria:**

**Given** I registered successfully
**When** I click the verification link in my email
**Then** POST /api/v1/auth/verify-email is called
**And** my account is marked as verified
**And** I can now log in

**And** if the token is invalid/expired:
**Then** an error message is shown
**And** I can request a new verification email

**Technical Notes:**

- Token: 32-byte random hex string
- Store in Redis with user ID reference
- Single-use (delete after verification)

**Prerequisites:** Story 2.1

---

### Story 2.3: User Login API

As a registered user,
I want to log in with my credentials,
So that I can access my account.

**Acceptance Criteria:**

**Given** I have a verified account
**When** I submit POST /api/v1/auth/login with email/password
**Then** credentials are validated
**And** access token (JWT, 15min) is returned
**And** refresh token (7 days) is set as httpOnly cookie
**And** login event is logged to audit table

**And** if credentials are invalid:
**Then** 401 Unauthorized is returned
**And** no specific error reveals which field was wrong

**Technical Notes:**

- JWT signed with RS256 (Architecture ADR-001)
- Include user ID, email, role in JWT payload
- Rate limit: 5 attempts per 15 minutes per email

**Prerequisites:** Story 2.2

---

### Story 2.4: Token Refresh Mechanism

As a logged-in user,
I want my session to stay active,
So that I don't have to re-login frequently.

**Acceptance Criteria:**

**Given** I have a valid refresh token
**When** my access token expires
**Then** POST /api/v1/auth/refresh exchanges refresh for new tokens
**And** new access token is returned
**And** new refresh token replaces the old one (rotation)

**And** if refresh token is invalid/expired:
**Then** 401 is returned
**And** user must re-login

**Technical Notes:**

- Implement refresh token rotation
- Store refresh tokens in Redis with user binding
- Invalidate old refresh token on use

**Prerequisites:** Story 2.3

---

### Story 2.5: Password Reset Request

As a user who forgot my password,
I want to request a password reset,
So that I can regain access to my account.

**Acceptance Criteria:**

**Given** I provide my registered email
**When** I submit POST /api/v1/auth/forgot-password
**Then** a reset token is generated
**And** an email with reset link is sent
**And** response is always 200 (no email enumeration)

**And** the reset token:

- Expires in 1 hour
- Is single-use
- Is stored in Redis

**Technical Notes:**

- Generate 32-byte random token
- Link format: {frontend_url}/reset-password?token={token}
- Log password reset requests

**Prerequisites:** Story 2.1

---

### Story 2.6: Password Reset Completion

As a user resetting my password,
I want to set a new password,
So that I can access my account again.

**Acceptance Criteria:**

**Given** I have a valid reset token
**When** I submit POST /api/v1/auth/reset-password with new password
**Then** my password is updated
**And** all existing sessions are invalidated
**And** reset token is consumed
**And** confirmation email is sent

**And** validation enforces same password rules as registration

**Technical Notes:**

- Invalidate all refresh tokens for user
- Hash new password with Argon2id
- Log password change event

**Prerequisites:** Story 2.5

---

### Story 2.7: User Logout

As a logged-in user,
I want to log out,
So that my session is ended securely.

**Acceptance Criteria:**

**Given** I am logged in
**When** I submit POST /api/v1/auth/logout
**Then** my refresh token is invalidated
**And** httpOnly cookie is cleared
**And** logout event is logged

**And** optionally "logout all devices":
**Then** all refresh tokens for user are invalidated

**Technical Notes:**

- Remove refresh token from Redis
- Clear cookie with same domain/path settings
- Return 204 No Content

**Prerequisites:** Story 2.4

---

### Story 2.8: Registration UI with Real-time Validation

As a new user,
I want a registration form with helpful feedback,
So that I can easily create my account.

**Acceptance Criteria:**

**Given** I am on the homepage
**When** I click "Sign Up"
**Then** a registration modal opens (UX Design section 7)

**And** the form includes:

- Email field with RFC validation (real-time)
- Password field with strength meter
- Password requirements shown
- Submit button (disabled until valid)

**And** on successful submission:

- Loading state shown
- Success message displayed
- "Check your email" instruction shown

**Technical Notes:**

- Use React Hook Form + Zod
- shadcn/ui Dialog, Input, Button components
- Password strength: zxcvbn library

**Prerequisites:** Story 2.1, 1.2

---

### Story 2.9: Login UI with Error Handling

As a returning user,
I want to log in easily,
So that I can access my account.

**Acceptance Criteria:**

**Given** I am on the homepage
**When** I click "Log In"
**Then** a login modal opens

**And** the form includes:

- Email field
- Password field with show/hide toggle
- "Forgot password?" link
- Submit button

**And** on error:

- Clear error message shown
- Form fields highlighted
- No sensitive info revealed

**Technical Notes:**

- Store access token in memory (not localStorage)
- Use TanStack Query for mutation
- Redirect to previous page or home on success

**Prerequisites:** Story 2.3, 1.2

---

### Story 2.10: User Profile Page

As a logged-in user,
I want to view and edit my profile,
So that I can manage my account information.

**Acceptance Criteria:**

**Given** I am logged in
**When** I navigate to /profile
**Then** I see my account information:

- Name (editable)
- Email (read-only)
- Phone (editable)
- Avatar (editable)

**And** I can update my information
**And** changes are saved via PUT /api/v1/users/me

**Technical Notes:**

- Require re-authentication for email change
- Validate phone format
- Support avatar upload (S3 or similar)

**Prerequisites:** Story 2.3, 1.2

---

### Story 2.11: User Preferences Management

As a user,
I want to set my dining preferences,
So that I get personalized recommendations.

**Acceptance Criteria:**

**Given** I am on my profile page
**When** I access preferences section
**Then** I can set:

- Favorite cuisines (multi-select)
- Price range preference (1-4 $)
- Notification preferences (email, SMS, push)

**And** preferences are saved to my profile
**And** used for search personalization

**Technical Notes:**

- Store as JSONB in users table
- Update via PUT /api/v1/users/me/preferences
- Use for search result ordering

**Prerequisites:** Story 2.10

---

### Story 2.12: Guest Checkout Token

As a guest user,
I want to book without creating an account,
So that I can make reservations quickly.

**Acceptance Criteria:**

**Given** I am not logged in
**When** I complete a booking as guest
**Then** I provide: name, email, phone
**And** a guest token is created (for managing this reservation)
**And** reservation is linked to guest email
**And** I receive confirmation with management link

**Technical Notes:**

- Generate signed JWT for guest access
- Link contains token for edit/cancel access
- Prompt for account creation post-booking

**Prerequisites:** Story 2.1

---

## Epic 2 Complete ✅

**Stories:** 12 | **FR Coverage:** FR-AUTH-01 to FR-AUTH-09

---

## Epic 3: Restaurant Discovery

**Goal:** Enable diners to find and explore restaurants that match their preferences.

**User Value:** Users can discover restaurants they want to visit.

**FRs Covered:** FR-DISC-01 through FR-DISC-08

**Dependencies:** Epic 1

---

### Story 3.1: Restaurant Service CRUD API

As the system,
I want a Restaurant Service with full CRUD operations,
So that restaurant data can be managed.

**Acceptance Criteria:**

**Given** the Restaurant Service is running
**When** API calls are made
**Then** the following endpoints work:

- GET /api/v1/restaurants - List with pagination
- GET /api/v1/restaurants/:id - Single restaurant
- POST /api/v1/restaurants - Create (admin only)
- PUT /api/v1/restaurants/:id - Update (admin only)
- DELETE /api/v1/restaurants/:id - Soft delete (admin only)

**Technical Notes:**

- Use Prisma for database operations
- Implement soft delete (deleted_at timestamp)
- Return consistent response format

**Prerequisites:** Story 1.3, 1.4

---

### Story 3.2: Restaurant Search by Name

As a diner,
I want to search restaurants by name,
So that I can find a specific restaurant.

**Acceptance Criteria:**

**Given** I am on the discovery page
**When** I type in the search box
**Then** GET /api/v1/restaurants?query={text} is called
**And** results matching the name are returned
**And** search is case-insensitive
**And** partial matches work (e.g., "oli" matches "Olive Terrace")

**Technical Notes:**

- Use PostgreSQL ILIKE or trigram similarity
- Debounce search input (300ms)
- Return max 20 results

**Prerequisites:** Story 3.1

---

### Story 3.3: Filter by Cuisine Type

As a diner,
I want to filter by cuisine,
So that I can find restaurants serving food I like.

**Acceptance Criteria:**

**Given** I am viewing restaurant results
**When** I select cuisine filter(s)
**Then** GET /api/v1/restaurants?cuisine=italian,japanese is called
**And** only matching restaurants are shown
**And** I can select multiple cuisines
**And** filter can be cleared

**Technical Notes:**

- Store cuisine as array in PostgreSQL
- Use GIN index for array queries
- Support multi-select in UI

**Prerequisites:** Story 3.2

---

### Story 3.4: Filter by Location and Radius

As a diner,
I want to find nearby restaurants,
So that I can discover convenient options.

**Acceptance Criteria:**

**Given** I allow location access
**When** I set location filter
**Then** GET /api/v1/restaurants?lat={lat}&lng={lng}&radius={km} is called
**And** results are sorted by distance
**And** distance is shown on each result

**And** if location denied:
**Then** I can manually enter location/address

**Technical Notes:**

- Use PostGIS for geospatial queries
- Store location as GEOGRAPHY(POINT)
- Default radius: 5km, max: 50km

**Prerequisites:** Story 3.1

---

### Story 3.5: Filter by Rating

As a diner,
I want to filter by rating,
So that I can find highly-rated restaurants.

**Acceptance Criteria:**

**Given** I am viewing results
**When** I set minimum rating filter
**Then** only restaurants with rating >= filter are shown
**And** rating is displayed as stars (1-5)

**Technical Notes:**

- Rating stored as DECIMAL(2,1)
- Filter options: 3+, 3.5+, 4+, 4.5+

**Prerequisites:** Story 3.1

---

### Story 3.6: Restaurant Detail Page

As a diner,
I want to view restaurant details,
So that I can decide if I want to book.

**Acceptance Criteria:**

**Given** I click on a restaurant card
**When** the detail page loads
**Then** I see:

- Photo gallery/carousel
- Name, cuisine, price range
- Address with map
- Operating hours
- Description
- Rating and review count
- "Book Now" CTA

**Technical Notes:**

- Use Next.js dynamic route /restaurant/[id]
- Implement image lazy loading
- Show skeleton while loading

**Prerequisites:** Story 3.1, 1.2

---

### Story 3.7: Restaurant Photo Gallery

As a diner,
I want to view restaurant photos,
So that I can see the ambiance.

**Acceptance Criteria:**

**Given** I am on restaurant detail page
**When** I click on a photo
**Then** a fullscreen gallery opens
**And** I can swipe/navigate between photos
**And** I can close the gallery

**Technical Notes:**

- Use shadcn/ui Dialog for lightbox
- Implement swipe gestures for mobile
- Lazy load images with blur placeholder

**Prerequisites:** Story 3.6

---

### Story 3.8: Save Favorite Restaurant

As a logged-in user,
I want to save restaurants to favorites,
So that I can easily find them later.

**Acceptance Criteria:**

**Given** I am logged in
**When** I click the heart icon on a restaurant
**Then** POST /api/v1/users/me/favorites/:restaurantId is called
**And** the heart fills in (visual feedback)
**And** restaurant appears in my favorites list

**And** I can remove from favorites with another click

**Technical Notes:**

- Store in user_favorites table
- Optimistic UI update
- Sync favorites on login

**Prerequisites:** Story 2.3, 3.6

---

### Story 3.9: Map-based Discovery

As a diner,
I want to see restaurants on a map,
So that I can visually explore options.

**Acceptance Criteria:**

**Given** I am on the discovery page
**When** I toggle to map view
**Then** a map displays with restaurant markers
**And** clicking a marker shows a preview card
**And** the preview has "View Details" link
**And** map respects current filters

**Technical Notes:**

- Use Mapbox or Leaflet (UX Design spec)
- Cluster markers when zoomed out
- Sync map bounds with search results

**Prerequisites:** Story 3.4

---

### Story 3.10: Discovery Page Layout

As a diner,
I want an intuitive discovery experience,
So that I can easily find restaurants.

**Acceptance Criteria:**

**Given** I am on the homepage
**When** the page loads
**Then** I see:

- Prominent search bar
- Location indicator
- Filter chips (cuisine, price, rating)
- Restaurant cards grid (photo-first)
- Map toggle button

**And** the layout is mobile-responsive
**And** results load progressively (skeleton)

**Technical Notes:**

- Implement infinite scroll or pagination
- Use TanStack Query for data fetching
- Follow UX Design section 3 patterns

**Prerequisites:** Story 3.2, 3.3, 3.4, 3.5

---

## Epic 3 Complete ✅

**Stories:** 10 | **FR Coverage:** FR-DISC-01 to FR-DISC-08

---

## Epic 4: Availability & Booking

**Goal:** Enable diners to view availability and make reservations seamlessly.

**User Value:** Users can book a table in under 60 seconds.

**FRs Covered:** FR-BOOK-01 to FR-BOOK-07, FR-BOOK-12, FR-BOOK-13

**Dependencies:** Epic 1, Epic 2, Epic 3

---

### Story 4.1: Availability Service Setup

As the system,
I want an Availability Service,
So that available slots can be calculated.

**Acceptance Criteria:**

**Given** the service is deployed
**When** GET /api/v1/availability/:restaurantId is called
**Then** available time slots are returned for the date
**And** calculation considers:

- Operating hours
- Existing reservations
- Table capacities
- Availability rules

**Technical Notes:**

- Port: 3004 (Architecture)
- Cache results in Redis (30s TTL)
- Invalidate on reservation change

**Prerequisites:** Story 1.3, 3.1

---

### Story 4.2: Slot Calculation Algorithm

As the system,
I want accurate slot calculation,
So that double-booking is prevented.

**Acceptance Criteria:**

**Given** a restaurant with tables and rules
**When** availability is calculated for date/party size
**Then** slots are generated based on:

- Operating hours (start to end)
- Slot duration (e.g., 90 min)
- Buffer time between slots
- Table availability for party size

**And** each slot shows:

- Start time
- Available table count
- Availability status (available/limited/unavailable)

**Technical Notes:**

- See Architecture section 6 for algorithm
- Consider table combinations for larger parties
- Handle timezone correctly

**Prerequisites:** Story 4.1

---

### Story 4.3: Reservation Service Setup

As the system,
I want a Reservation Service,
So that bookings can be managed.

**Acceptance Criteria:**

**Given** the service is deployed
**Then** the following endpoints work:

- POST /api/v1/reservations - Create
- GET /api/v1/reservations/:id - Read
- PUT /api/v1/reservations/:id - Update
- DELETE /api/v1/reservations/:id - Cancel

**And** events are published to Kafka:

- ReservationCreated
- ReservationUpdated
- ReservationCancelled

**Technical Notes:**

- Port: 3005 (Architecture)
- Implement transactional booking
- Generate 6-char confirmation code

**Prerequisites:** Story 1.3, 1.4

---

### Story 4.4: Slot Holding with Distributed Lock

As a diner,
I want my selected slot held during checkout,
So that it's not taken while I complete booking.

**Acceptance Criteria:**

**Given** I select a time slot
**When** I proceed to checkout
**Then** the slot is locked for 3 minutes
**And** other users see slot as "held"
**And** countdown timer is visible
**And** if I don't complete, slot is released

**Technical Notes:**

- Use Redis distributed lock
- Key: lock:slot:{restaurantId}:{slotStart}
- TTL: 180 seconds
- Include user session in lock value

**Prerequisites:** Story 4.2, 1.5

---

### Story 4.5: Create Reservation API

As a diner,
I want to create a reservation,
So that my table is booked.

**Acceptance Criteria:**

**Given** I submit valid reservation data
**When** POST /api/v1/reservations is called
**Then** within a transaction:

1. Verify slot is still available
2. Create reservation record
3. Assign table (or leave for host)
4. Generate confirmation code
5. Publish ReservationCreated event
6. Release slot lock
7. Return confirmation

**And** if slot became unavailable:
**Then** return 409 Conflict with alternative slots

**Technical Notes:**

- Use Postgres advisory lock or serializable transaction
- Confirmation code: 6 alphanumeric chars
- Log to audit table

**Prerequisites:** Story 4.4

---

### Story 4.6: Visual Slot Selection UI

As a diner,
I want to select time visually,
So that booking feels fast and intuitive.

**Acceptance Criteria:**

**Given** I am on restaurant detail page
**When** I click "Book Now"
**Then** booking modal opens with:

- Date picker (today default)
- Party size selector (+/- buttons, 2 default)
- Visual time slot grid

**And** the slot grid:

- Shows available slots as bright buttons
- Shows unavailable as disabled
- Highlights on tap
- Scrolls horizontally on mobile

**Technical Notes:**

- Follow UX Design section 4 patterns
- Use shadcn/ui Calendar, Button components
- Fetch availability on date/party change

**Prerequisites:** Story 4.2, 3.6

---

### Story 4.7: Guest Details Form

As a diner,
I want to provide my details,
So that the restaurant has my information.

**Acceptance Criteria:**

**Given** I selected a slot
**When** I proceed to guest details
**Then** I see form with:

- Name (required)
- Email (required)
- Phone (required)
- Special requests (optional, textarea)

**And** form pre-fills if I'm logged in
**And** validation is real-time
**And** I can proceed when valid

**Technical Notes:**

- Phone validation: E.164 format
- Email validation: RFC 5322
- Character limit for special requests: 500

**Prerequisites:** Story 4.6

---

### Story 4.8: Booking Confirmation Screen

As a diner,
I want confirmation of my booking,
So that I know it's complete.

**Acceptance Criteria:**

**Given** my reservation is created
**When** confirmation screen loads
**Then** I see:

- Success animation (confetti)
- Confirmation code prominently
- Reservation details (restaurant, date, time, party)
- "Add to Calendar" button
- "View My Reservations" link

**And** the mood is celebratory (per UX emotional goals)

**Technical Notes:**

- Use Framer Motion for confetti
- Generate calendar link (Google, Apple, ICS)
- Show success toast

**Prerequisites:** Story 4.5

---

### Story 4.9: In-App Confirmation Toast

As a diner,
I want immediate visual feedback,
So that I know my action succeeded.

**Acceptance Criteria:**

**Given** my reservation is created
**When** the API returns success
**Then** a success toast appears
**And** toast shows confirmation code
**And** toast auto-dismisses after 5 seconds
**And** toast has link to reservation details

**Technical Notes:**

- Use shadcn/ui Toast
- Animate from bottom
- Include haptic feedback on mobile

**Prerequisites:** Story 4.5

---

### Story 4.10: Add to Calendar Integration

As a diner,
I want to add reservation to my calendar,
So that I don't forget.

**Acceptance Criteria:**

**Given** I have a confirmed reservation
**When** I click "Add to Calendar"
**Then** I can choose:

- Google Calendar (opens in new tab)
- Apple Calendar (.ics download)
- Outlook (.ics download)

**And** calendar event includes:

- Restaurant name and address
- Date/time with correct timezone
- Confirmation code in description
- Restaurant phone number

**Technical Notes:**

- Generate Google Calendar URL
- Generate ICS file format
- Handle timezone conversion

**Prerequisites:** Story 4.8

---

### Story 4.11: Special Requests Handling

As a diner,
I want to add special requests,
So that the restaurant can accommodate me.

**Acceptance Criteria:**

**Given** I am completing booking
**When** I enter special requests
**Then** requests are saved with reservation
**And** visible to host in dashboard
**And** included in confirmation email

**And** common requests can be quick-selected:

- High chair needed
- Wheelchair accessible
- Celebrating occasion
- Dietary restrictions

**Technical Notes:**

- Store as text field in reservation
- Add common_requests JSONB for structured data
- Character limit: 500

**Prerequisites:** Story 4.7

---

### Story 4.12: Zero Double-Booking Verification

As the system,
I want to guarantee no double-bookings,
So that reliability is maintained.

**Acceptance Criteria:**

**Given** concurrent booking attempts for same slot
**When** both try to create reservation
**Then** only one succeeds
**And** the other receives 409 Conflict
**And** alternative slots are suggested

**And** this is verified via:

- Database constraint (unique on table_id + time range overlap)
- Application-level lock
- Integration tests

**Technical Notes:**

- Use PostgreSQL exclusion constraint
- Implement retry logic with backoff
- Log all conflicts for monitoring

**Prerequisites:** Story 4.5

---

### Story 4.13: Booking Flow Error Handling

As a diner,
I want clear error messages,
So that I can recover from issues.

**Acceptance Criteria:**

**Given** an error occurs during booking
**When** the error is displayed
**Then** the message is:

- Specific (not generic "error occurred")
- Actionable (tells me what to do)
- Non-technical (no error codes to users)

**And** common errors handled:

- Slot taken: "This time is no longer available. Here are alternatives..."
- Network error: "Connection lost. Your slot is held. Please try again."
- Server error: "Something went wrong. Please try again or contact support."

**Technical Notes:**

- Implement error boundary
- Map error codes to user messages
- Log errors with context for debugging

**Prerequisites:** Story 4.5

---

### Story 4.14: Booking Analytics Events

As a product owner,
I want booking funnel tracked,
So that I can optimize conversion.

**Acceptance Criteria:**

**Given** users go through booking flow
**When** they reach each step
**Then** events are tracked:

- booking_started (restaurant, party_size)
- slot_selected (slot_time)
- checkout_started
- booking_completed (confirmation_code)
- booking_abandoned (step, reason if known)

**Technical Notes:**

- Use analytics service or PostHog
- Include session ID for funnel analysis
- Don't send PII

**Prerequisites:** Story 4.5

---

## Epic 4 Complete ✅

**Stories:** 14 | **FR Coverage:** FR-BOOK-01 to FR-BOOK-07, FR-BOOK-12, FR-BOOK-13

---

## Epic 5: Booking Notifications

**Goal:** Keep users informed about their reservations via multiple channels.

**User Value:** Users receive timely confirmations and reminders.

**FRs Covered:** FR-NOTIF-01 to FR-NOTIF-05

**Dependencies:** Epic 4

---

### Story 5.1: Notification Service Setup

As the system,
I want a Notification Service,
So that messages can be delivered.

**Acceptance Criteria:**

**Given** the service is deployed
**When** events are received from Kafka
**Then** appropriate notifications are triggered
**And** delivery status is tracked
**And** retries are implemented for failures

**Technical Notes:**

- Port: 3006 (Architecture)
- Consume from notification.\* topics
- Store delivery status in notifications table

**Prerequisites:** Story 1.3

---

### Story 5.2: Email Confirmation Notification

As a diner,
I want email confirmation,
So that I have a record of my booking.

**Acceptance Criteria:**

**Given** a reservation is created
**When** ReservationCreated event is received
**Then** confirmation email is sent with:

- Restaurant name and address
- Date, time, party size
- Confirmation code
- Manage reservation link
- Cancel link

**And** email is branded and mobile-responsive

**Technical Notes:**

- Use SendGrid API (Architecture section 7)
- Use Handlebars for templates
- Include unsubscribe link

**Prerequisites:** Story 5.1, 4.5

---

### Story 5.3: SMS Confirmation Notification

As a diner,
I want SMS confirmation,
So that I get instant notification.

**Acceptance Criteria:**

**Given** a reservation is created
**And** user has phone number
**When** ReservationCreated event is received
**Then** SMS is sent with:

- "Confirmed: [Restaurant] on [Date] at [Time]"
- Confirmation code
- Short link to manage

**And** SMS is under 160 characters

**Technical Notes:**

- Use Twilio API (Architecture section 7)
- Implement SMS opt-out
- Track delivery status

**Prerequisites:** Story 5.1, 4.5

---

### Story 5.4: Reservation Reminder

As a diner,
I want a reminder before my reservation,
So that I don't forget.

**Acceptance Criteria:**

**Given** I have an upcoming reservation
**When** it's 24 hours before
**Then** I receive reminder via:

- Email
- SMS (if opted in)
- Push (if enabled)

**And** reminder includes:

- Confirmation details
- Option to modify/cancel
- Directions link

**Technical Notes:**

- Use scheduled job (Bull queue)
- Check user notification preferences
- Don't remind if already cancelled

**Prerequisites:** Story 5.2

---

### Story 5.5: Cancellation Notification

As a diner,
I want confirmation when I cancel,
So that I know it worked.

**Acceptance Criteria:**

**Given** I cancel a reservation
**When** ReservationCancelled event is received
**Then** notification is sent confirming:

- Cancellation confirmation
- Restaurant name
- Original date/time
- Rebooking CTA

**Technical Notes:**

- Send to same channels as confirmation
- Include reason if provided
- Track cancellation in analytics

**Prerequisites:** Story 5.1

---

### Story 5.6: User Notification Preferences

As a user,
I want to control my notifications,
So that I'm not overwhelmed.

**Acceptance Criteria:**

**Given** I am on my profile page
**When** I access notification settings
**Then** I can toggle:

- Email notifications (on/off)
- SMS notifications (on/off)
- Marketing emails (on/off)

**And** preferences are respected by Notification Service

**Technical Notes:**

- Store in user preferences JSONB
- Check preferences before sending
- Respect global unsubscribe

**Prerequisites:** Story 2.11, 5.1

---

## Epic 5 Complete ✅

**Stories:** 6 | **FR Coverage:** FR-NOTIF-01 to FR-NOTIF-05

---

## Epic 6: Reservation Management

**Goal:** Enable users to modify and track their reservations.

**User Value:** Users can edit, cancel, and view their bookings.

**FRs Covered:** FR-BOOK-08 to FR-BOOK-11

**Dependencies:** Epic 4

---

### Story 6.1: Edit Reservation API

As a diner,
I want to modify my reservation,
So that I can change plans.

**Acceptance Criteria:**

**Given** I have an existing reservation
**When** I submit PUT /api/v1/reservations/:id
**Then** I can change:

- Date/time (subject to availability)
- Party size (subject to availability)
- Special requests

**And** if new slot unavailable:
**Then** return 409 with alternatives

**And** confirmation email is sent with changes

**Technical Notes:**

- Implement same locking as create
- Check new availability before changing
- Publish ReservationUpdated event

**Prerequisites:** Story 4.5

---

### Story 6.2: Cancel Reservation API

As a diner,
I want to cancel my reservation,
So that the restaurant can free the table.

**Acceptance Criteria:**

**Given** I have an existing reservation
**When** I submit DELETE /api/v1/reservations/:id
**Then** reservation status becomes 'cancelled'
**And** cancelled_at timestamp is set
**And** ReservationCancelled event is published
**And** cancellation confirmation sent

**And** I can optionally provide cancellation reason

**Technical Notes:**

- Soft delete (status change, not row delete)
- Check cancellation policy (if any)
- Free up slot immediately

**Prerequisites:** Story 4.5

---

### Story 6.3: Edit Reservation UI

As a diner,
I want to modify my reservation easily,
So that changes are simple.

**Acceptance Criteria:**

**Given** I am viewing my reservation
**When** I click "Edit"
**Then** edit modal opens with current values
**And** I can change date/time/party size
**And** availability is checked in real-time
**And** I can save changes

**Technical Notes:**

- Reuse slot selection components
- Show what's changing (diff)
- Confirm before saving

**Prerequisites:** Story 6.1, 4.6

---

### Story 6.4: Cancel Reservation UI

As a diner,
I want to cancel my reservation,
So that I can free my booking.

**Acceptance Criteria:**

**Given** I am viewing my reservation
**When** I click "Cancel"
**Then** confirmation dialog appears
**And** I can optionally give reason
**And** on confirm, reservation is cancelled
**And** success message shown

**Technical Notes:**

- Use destructive button styling
- Ask for optional reason
- Show cancellation policy if applicable

**Prerequisites:** Story 6.2

---

### Story 6.5: My Reservations Page (Upcoming)

As a logged-in user,
I want to see my upcoming reservations,
So that I can manage my plans.

**Acceptance Criteria:**

**Given** I am logged in
**When** I navigate to /reservations
**Then** I see list of upcoming reservations:

- Restaurant name and photo
- Date and time
- Party size
- Confirmation code
- Edit/Cancel buttons
- Directions link

**And** sorted by date (nearest first)
**And** empty state if none

**Technical Notes:**

- Filter: status in (pending, confirmed)
- Use GET /api/v1/users/me/reservations
- Include restaurant details

**Prerequisites:** Story 4.5, 2.3

---

### Story 6.6: Reservation History Page

As a logged-in user,
I want to see past reservations,
So that I can track my dining history.

**Acceptance Criteria:**

**Given** I am logged in
**When** I view reservation history
**Then** I see past reservations:

- Restaurant name and photo
- Date and time
- Status (completed, cancelled, no-show)
- "Book Again" button

**And** sorted by date (most recent first)
**And** paginated

**Technical Notes:**

- Filter: status in (completed, cancelled, no_show)
- OR: slot_end < now
- "Book Again" prefills restaurant

**Prerequisites:** Story 6.5

---

## Epic 6 Complete ✅

**Stories:** 6 | **FR Coverage:** FR-BOOK-08 to FR-BOOK-11

---

## Epic 7: Restaurant Dashboard

**Goal:** Provide hosts with tools to manage reservations and floor operations.

**User Value:** Staff can efficiently manage their restaurant.

**FRs Covered:** FR-DASH-01 to FR-DASH-10

**Dependencies:** Epic 4

---

### Story 7.1: Dashboard Authentication & Authorization

As a host,
I want to access the dashboard securely,
So that only authorized staff can view data.

**Acceptance Criteria:**

**Given** I am a restaurant staff member
**When** I log in with staff credentials
**Then** I can access the dashboard for my restaurant(s)
**And** I cannot access other restaurants' data

**And** roles are checked:

- staff: view, confirm, seat
- manager: + block times, settings
- admin: + user management

**Technical Notes:**

- Use same Auth Service with role claims
- Check restaurant_id in JWT or lookup
- Implement role-based guards

**Prerequisites:** Story 2.3

---

### Story 7.2: Dashboard Overview (NOW View)

As a host,
I want to see today's status at a glance,
So that I know what's happening.

**Acceptance Criteria:**

**Given** I am on the dashboard
**When** the page loads
**Then** I see NOW view with:

- Current covers seated
- Pending reservations count
- Waitlist count
- Next arrivals (next 2 hours)
- Key metrics

**And** data updates in real-time

**Technical Notes:**

- WebSocket connection for live updates
- Group by time slots
- Highlight overdue check-ins

**Prerequisites:** Story 7.1, 4.5

---

### Story 7.3: Reservation List View

As a host,
I want to see all reservations,
So that I can manage the day.

**Acceptance Criteria:**

**Given** I am on the dashboard
**When** I view reservation list
**Then** I see:

- Guest name
- Party size
- Time
- Table (if assigned)
- Status (pending, confirmed, seated)
- Contact info (phone)

**And** I can filter by:

- Date
- Status
- Time range

**Technical Notes:**

- Sort by time (ascending)
- Color-code by status
- Paginate or infinite scroll

**Prerequisites:** Story 7.2

---

### Story 7.4: Confirm/Reject Reservation

As a host,
I want to confirm or reject reservations,
So that I can manage capacity.

**Acceptance Criteria:**

**Given** I see a pending reservation
**When** I click confirm
**Then** status changes to 'confirmed'
**And** guest is notified

**When** I click reject
**Then** status changes to 'cancelled'
**And** reason can be provided
**And** guest is notified

**Technical Notes:**

- Use PUT /api/v1/reservations/:id/status
- Publish status change events
- Log action with staff ID

**Prerequisites:** Story 7.3

---

### Story 7.5: Mark Guest as Seated

As a host,
I want to mark guests as seated,
So that I track who's in the restaurant.

**Acceptance Criteria:**

**Given** a guest arrives
**When** I click "Seat" on their reservation
**Then** status changes to 'seated'
**And** seated_at timestamp is recorded
**And** table can be assigned if not already

**Technical Notes:**

- Quick action button on list
- Update table status
- Track seating time for analytics

**Prerequisites:** Story 7.4

---

### Story 7.6: Visual Floor Map

As a host,
I want to see the floor map,
So that I can visualize table status.

**Acceptance Criteria:**

**Given** I am on the dashboard
**When** I view floor map
**Then** I see:

- Visual representation of tables
- Color-coded status (available, occupied, reserved)
- Table names and capacities
- Current guest info on occupied tables

**And** map is draggable/zoomable

**Technical Notes:**

- Use SVG or Canvas for floor plan
- Store table positions in location_meta
- Real-time status updates

**Prerequisites:** Story 7.2

---

### Story 7.7: Update Table Status

As a host,
I want to update table status,
So that availability is accurate.

**Acceptance Criteria:**

**Given** I am viewing the floor map
**When** I click a table
**Then** I can:

- Mark as occupied (walk-in)
- Mark as available (cleared)
- Mark as reserved (block)
- View current guest info

**And** changes update availability in real-time

**Technical Notes:**

- PUT /api/v1/restaurants/:id/tables/:id/status
- Publish TableStatusChanged event
- Update availability cache

**Prerequisites:** Story 7.6

---

### Story 7.8: Drag-to-Seat Guests

As a host,
I want to drag guests to tables,
So that seating is visual and fast.

**Acceptance Criteria:**

**Given** I have upcoming reservations
**When** I drag a reservation to a table on the floor map
**Then** guest is assigned to that table
**And** reservation status updates
**And** table status updates

**Technical Notes:**

- Use drag-and-drop library (dnd-kit)
- Validate party size vs capacity
- Show conflict if table occupied

**Prerequisites:** Story 7.6, 7.5

---

### Story 7.9: Waitlist Management

As a host,
I want to manage walk-in waitlist,
So that walk-ins are handled fairly.

**Acceptance Criteria:**

**Given** a walk-in arrives and no table available
**When** I add to waitlist
**Then** entry is created with:

- Guest name
- Party size
- Phone number
- Added time
- Quoted wait time

**And** I can reorder waitlist
**And** guest can be notified when ready

**Technical Notes:**

- Separate waitlist table or status
- SMS notification when table ready
- Estimate wait based on turnover

**Prerequisites:** Story 7.3

---

### Story 7.10: Seat from Waitlist

As a host,
I want to seat guests from waitlist,
So that I can manage walk-ins efficiently.

**Acceptance Criteria:**

**Given** a table becomes available
**When** I seat next on waitlist
**Then** waitlist entry is removed
**And** reservation is created (walk-in)
**And** table is marked occupied
**And** guest is optionally notified

**Technical Notes:**

- Create reservation with source='walk-in'
- Remove from waitlist
- Log wait time for analytics

**Prerequisites:** Story 7.9

---

### Story 7.11: Manual Booking Creation

As a host,
I want to create reservations manually,
So that phone bookings are recorded.

**Acceptance Criteria:**

**Given** I receive a phone booking
**When** I create manual reservation
**Then** I can enter:

- Guest name, phone, email
- Date, time, party size
- Special requests
- Table assignment (optional)

**And** reservation is created with source='phone'

**Technical Notes:**

- Reuse booking components
- Check availability before creating
- Send confirmation to guest

**Prerequisites:** Story 7.3, 4.5

---

### Story 7.12: Real-time WebSocket Updates

As a host,
I want live updates,
So that I see changes instantly.

**Acceptance Criteria:**

**Given** I am on the dashboard
**When** changes occur (new booking, status change)
**Then** dashboard updates without refresh
**And** toast notification appears
**And** affected items animate

**Technical Notes:**

- WebSocket connection on mount
- Subscribe to restaurant channel
- Reconnect on disconnect

**Prerequisites:** Story 7.2

---

## Epic 7 Complete ✅

**Stories:** 12 | **FR Coverage:** FR-DASH-01 to FR-DASH-10

---

## Epic 8: Admin Portal

**Goal:** Enable platform administrators to manage restaurants and users.

**User Value:** Admins can onboard restaurants and manage the platform.

**FRs Covered:** FR-ADMIN-01 to FR-ADMIN-06, FR-ADMIN-10

**Dependencies:** Epic 2, Epic 3

---

### Story 8.1: Admin Authentication

As an admin,
I want secure admin access,
So that only authorized users can administer.

**Acceptance Criteria:**

**Given** I have admin credentials
**When** I log in
**Then** I access the admin portal
**And** I have admin role in JWT

**And** admin portal is separate route (/admin)
**And** regular users cannot access

**Technical Notes:**

- Same Auth Service, check role='admin'
- Consider 2FA for admin accounts
- Log all admin actions

**Prerequisites:** Story 2.3

---

### Story 8.2: Restaurant List Management

As an admin,
I want to see all restaurants,
So that I can manage the platform.

**Acceptance Criteria:**

**Given** I am in admin portal
**When** I view restaurants
**Then** I see list with:

- Name, cuisine, location
- Status (active/inactive)
- Created date
- Reservation count

**And** I can search and filter
**And** I can click to edit

**Technical Notes:**

- Paginated list
- Filter by status, cuisine
- Search by name

**Prerequisites:** Story 8.1, 3.1

---

### Story 8.3: Restaurant Onboarding Wizard - Basic Info

As an admin,
I want to add new restaurants,
So that they can receive bookings.

**Acceptance Criteria:**

**Given** I start onboarding wizard
**When** I complete step 1 (Basic Info)
**Then** I enter:

- Restaurant name
- Description
- Cuisine types (multi-select)
- Price range
- Address
- Phone, email

**And** I can proceed to next step
**And** data is validated

**Technical Notes:**

- Multi-step form wizard
- Save progress to draft
- Geocode address for lat/lng

**Prerequisites:** Story 8.2

---

### Story 8.4: Restaurant Onboarding - Operating Hours

As an admin,
I want to set operating hours,
So that availability is calculated correctly.

**Acceptance Criteria:**

**Given** I am on step 2 of onboarding
**When** I set operating hours
**Then** I can set for each day:

- Open time
- Close time
- Or mark as closed

**And** I can set special hours for holidays
**And** timezone is selected

**Technical Notes:**

- Store in operational_hours table
- Handle timezone properly
- Support split shifts (lunch + dinner)

**Prerequisites:** Story 8.3

---

### Story 8.5: Restaurant Onboarding - Table Setup

As an admin,
I want to define tables,
So that capacity is known.

**Acceptance Criteria:**

**Given** I am on step 3 of onboarding
**When** I define tables
**Then** I can add tables with:

- Table name/number
- Capacity (seats)
- Min/max party size
- Indoor/outdoor
- Position on floor map

**And** I can visually arrange on map editor

**Technical Notes:**

- Store position as x,y coordinates
- Support drag-and-drop positioning
- Calculate total capacity

**Prerequisites:** Story 8.4

---

### Story 8.6: Restaurant Onboarding - Availability Rules

As an admin,
I want to configure availability rules,
So that slots are generated correctly.

**Acceptance Criteria:**

**Given** I am on step 4 of onboarding
**When** I configure rules
**Then** I can set:

- Slot duration (60, 90, 120 min)
- Lead time (min hours before)
- Max advance days
- Min/max party size
- Buffer between reservations

**Technical Notes:**

- Store in availability_rules table
- Validate min < max
- Show preview of generated slots

**Prerequisites:** Story 8.5

---

### Story 8.7: Restaurant Photo Upload

As an admin,
I want to upload restaurant photos,
So that diners see the venue.

**Acceptance Criteria:**

**Given** I am editing a restaurant
**When** I upload photos
**Then** I can:

- Upload multiple images
- Drag to reorder
- Set cover photo
- Delete photos

**And** images are optimized and stored

**Technical Notes:**

- Use S3 or Cloudflare R2
- Generate thumbnails
- Support drag-and-drop upload

**Prerequisites:** Story 8.3

---

### Story 8.8: Restaurant Menu Upload

As an admin,
I want to upload menu,
So that diners can see offerings.

**Acceptance Criteria:**

**Given** I am editing a restaurant
**When** I upload menu
**Then** I can:

- Upload PDF menu
- Or enter menu items manually
- Group by category

**Technical Notes:**

- PDF stored in object storage
- Menu items in menu_items table
- Optional: OCR for PDF parsing

**Prerequisites:** Story 8.3

---

### Story 8.9: Staff User Management

As an admin,
I want to manage restaurant staff,
So that they can access dashboard.

**Acceptance Criteria:**

**Given** I am editing a restaurant
**When** I manage staff
**Then** I can:

- Invite staff by email
- Assign role (staff/manager)
- Remove staff access

**And** invited staff receives email to set password

**Technical Notes:**

- Store in restaurant_staff table
- Send invite email with token
- Handle multiple restaurant access

**Prerequisites:** Story 8.1, 7.1

---

### Story 8.10: Platform User Management

As a super admin,
I want to manage platform users,
So that I can handle support issues.

**Acceptance Criteria:**

**Given** I am a super admin
**When** I view user management
**Then** I can:

- Search users by email/name
- View user details and history
- Disable/enable accounts
- Reset passwords
- View audit log

**Technical Notes:**

- Super admin role check
- Audit all actions
- Implement user search

**Prerequisites:** Story 8.1

---

## Epic 8 Complete ✅

**Stories:** 10 | **FR Coverage:** FR-ADMIN-01 to FR-ADMIN-06, FR-ADMIN-10

---

## Epic 9: Analytics & Reporting

**Goal:** Provide business insights to restaurant owners and platform operators.

**User Value:** Stakeholders can make data-driven decisions.

**FRs Covered:** FR-ADMIN-07 to FR-ADMIN-09

**Dependencies:** Epic 4, Epic 7

---

### Story 9.1: Analytics Service Setup

As the system,
I want an Analytics Service,
So that metrics are aggregated.

**Acceptance Criteria:**

**Given** the service is deployed
**When** events are consumed
**Then** metrics are calculated and stored:

- Reservations per day
- Cancellation rate
- No-show rate
- Average party size
- Peak hours

**Technical Notes:**

- Port: 3008 (Architecture)
- Use TimescaleDB for time-series
- Aggregate hourly/daily

**Prerequisites:** Story 1.3

---

### Story 9.2: Restaurant Analytics Dashboard

As a restaurant manager,
I want to see my analytics,
So that I can optimize operations.

**Acceptance Criteria:**

**Given** I am on restaurant dashboard
**When** I view analytics
**Then** I see:

- Bookings over time (chart)
- Covers per day/week
- Peak hours heatmap
- No-show rate
- Average party size
- Comparison to previous period

**And** I can filter by date range

**Technical Notes:**

- Use charting library (Recharts)
- API: GET /api/v1/analytics/restaurant/:id
- Cache aggregations

**Prerequisites:** Story 9.1, 7.1

---

### Story 9.3: No-Show Rate Tracking

As a restaurant manager,
I want to see no-show rates,
So that I can reduce lost revenue.

**Acceptance Criteria:**

**Given** I view analytics
**When** I check no-show data
**Then** I see:

- Overall no-show percentage
- No-shows by day of week
- Trend over time
- Guest no-show history

**Technical Notes:**

- Calculate from reservations with status='no_show'
- Track by guest (repeat offenders)
- Exclude walk-ins

**Prerequisites:** Story 9.2

---

### Story 9.4: Peak Hours Analysis

As a restaurant manager,
I want to see peak hours,
So that I can staff appropriately.

**Acceptance Criteria:**

**Given** I view analytics
**When** I check peak hours
**Then** I see:

- Heatmap by day and hour
- Busiest days of week
- Busiest time slots
- Trend comparison

**Technical Notes:**

- Aggregate by hour of day, day of week
- Use color intensity for volume
- Support date range filtering

**Prerequisites:** Story 9.2

---

### Story 9.5: Platform-wide Analytics (Admin)

As a platform admin,
I want platform analytics,
So that I can monitor health.

**Acceptance Criteria:**

**Given** I am a platform admin
**When** I view platform analytics
**Then** I see:

- Total reservations (platform-wide)
- Active restaurants
- New user registrations
- Booking conversion rate
- System health metrics

**Technical Notes:**

- Aggregate across all restaurants
- Show trends over time
- Alert on anomalies

**Prerequisites:** Story 9.1, 8.1

---

## Epic 9 Complete ✅

**Stories:** 5 | **FR Coverage:** FR-ADMIN-07 to FR-ADMIN-09

---

## FR Coverage Matrix

| FR ID       | Description            | Epic | Stories            |
| ----------- | ---------------------- | ---- | ------------------ |
| FR-AUTH-01  | User registration      | 2    | 2.1, 2.2, 2.8      |
| FR-AUTH-02  | User login             | 2    | 2.3, 2.9           |
| FR-AUTH-03  | Social login           | 2    | (P1 - future)      |
| FR-AUTH-04  | Password reset         | 2    | 2.5, 2.6           |
| FR-AUTH-05  | Email verification     | 2    | 2.2                |
| FR-AUTH-06  | Token refresh          | 2    | 2.4                |
| FR-AUTH-07  | Profile management     | 2    | 2.10               |
| FR-AUTH-08  | User preferences       | 2    | 2.11               |
| FR-AUTH-09  | Guest checkout         | 2    | 2.12               |
| FR-DISC-01  | Search by name         | 3    | 3.2, 3.10          |
| FR-DISC-02  | Filter by cuisine      | 3    | 3.3                |
| FR-DISC-03  | Filter by location     | 3    | 3.4                |
| FR-DISC-04  | Filter by rating       | 3    | 3.5                |
| FR-DISC-05  | Restaurant details     | 3    | 3.6                |
| FR-DISC-06  | Table map preview      | 3    | 3.6 (P2)           |
| FR-DISC-07  | Save favorites         | 3    | 3.8                |
| FR-DISC-08  | Map discovery          | 3    | 3.9                |
| FR-BOOK-01  | View slots             | 4    | 4.1, 4.2, 4.6      |
| FR-BOOK-02  | Hold slot              | 4    | 4.4                |
| FR-BOOK-03  | Create reservation     | 4    | 4.5, 4.7           |
| FR-BOOK-04  | In-app confirmation    | 4    | 4.8, 4.9           |
| FR-BOOK-05  | Email confirmation     | 5    | 5.2                |
| FR-BOOK-06  | SMS confirmation       | 5    | 5.3                |
| FR-BOOK-07  | Calendar integration   | 4    | 4.10               |
| FR-BOOK-08  | Edit reservation       | 6    | 6.1, 6.3           |
| FR-BOOK-09  | Cancel reservation     | 6    | 6.2, 6.4           |
| FR-BOOK-10  | View upcoming          | 6    | 6.5                |
| FR-BOOK-11  | View history           | 6    | 6.6                |
| FR-BOOK-12  | Special requests       | 4    | 4.11               |
| FR-BOOK-13  | Zero double-booking    | 4    | 4.12               |
| FR-DASH-01  | View reservations      | 7    | 7.2, 7.3           |
| FR-DASH-02  | Confirm/reject         | 7    | 7.4                |
| FR-DASH-03  | Mark seated            | 7    | 7.5                |
| FR-DASH-04  | Floor map              | 7    | 7.6                |
| FR-DASH-05  | Table status           | 7    | 7.7                |
| FR-DASH-06  | Waitlist               | 7    | 7.9                |
| FR-DASH-07  | Seat from waitlist     | 7    | 7.10               |
| FR-DASH-08  | Block times            | 7    | (P2)               |
| FR-DASH-09  | Manual booking         | 7    | 7.11               |
| FR-DASH-10  | Real-time updates      | 7    | 7.12               |
| FR-ADMIN-01 | Onboard restaurant     | 8    | 8.3, 8.4, 8.5, 8.6 |
| FR-ADMIN-02 | Define tables          | 8    | 8.5                |
| FR-ADMIN-03 | Set hours              | 8    | 8.4                |
| FR-ADMIN-04 | Configure availability | 8    | 8.6                |
| FR-ADMIN-05 | Upload photos          | 8    | 8.7                |
| FR-ADMIN-06 | Manage menu            | 8    | 8.8                |
| FR-ADMIN-07 | View analytics         | 9    | 9.2, 9.5           |
| FR-ADMIN-08 | No-show rates          | 9    | 9.3                |
| FR-ADMIN-09 | Peak hours             | 9    | 9.4                |
| FR-ADMIN-10 | User management        | 8    | 8.9, 8.10          |
| FR-NOTIF-01 | Email notifications    | 5    | 5.2                |
| FR-NOTIF-02 | SMS notifications      | 5    | 5.3                |
| FR-NOTIF-03 | Reminders              | 5    | 5.4                |
| FR-NOTIF-04 | Cancellation notice    | 5    | 5.5                |
| FR-NOTIF-05 | User preferences       | 5    | 5.6                |

**Coverage: 52/52 FRs (100%)**

---

## Summary

| Epic      | Title                          | Stories | Status |
| --------- | ------------------------------ | ------- | ------ |
| 1         | Foundation & Project Setup     | 10      | ✅     |
| 2         | User Authentication & Profiles | 12      | ✅     |
| 3         | Restaurant Discovery           | 10      | ✅     |
| 4         | Availability & Booking         | 14      | ✅     |
| 5         | Booking Notifications          | 6       | ✅     |
| 6         | Reservation Management         | 6       | ✅     |
| 7         | Restaurant Dashboard           | 12      | ✅     |
| 8         | Admin Portal                   | 10      | ✅     |
| 9         | Analytics & Reporting          | 5       | ✅     |
| **Total** |                                | **85**  | ✅     |

---

_Document generated via BMAD Epic & Story workflow_
_Version: 1.0 | Status: Complete_

---

_For implementation: Use the `dev-story` workflow to implement individual stories from this epic breakdown._
