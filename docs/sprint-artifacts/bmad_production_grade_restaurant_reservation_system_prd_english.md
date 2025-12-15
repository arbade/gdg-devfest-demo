# BMAD PRD — Production-grade Microservices Restaurant Reservation Platform

**Last updated:** 2025-12-03
**Audience:** Product Manager, Engineers, DevOps, Designers, QA, BMAD agents

---

## 1. Executive summary

Build a production-grade, containerized, microservices-based restaurant reservation platform (web frontend + backend services + admin portal + AI agent integration) using the BMAD method artifacts. The system must support at least _20 active restaurants_ with real-looking seed data, provide secure user authentication and authorization, full reservation lifecycle (create, update, cancel, view, search), table management, availability engine, notifications, analytics, and admin operations. It should be cloud-native, observable, testable, and ready for an enterprise deployment pipeline.

Key outcomes:

- Human-friendly web UX (desktop + mobile responsive)
- Robust microservice architecture with clear API contracts
- Containerized services (Docker) and Kubernetes deployment recipes
- CI/CD, automated tests, and observability (metrics, tracing, logs)
- AI Agent-friendly spec: clear YAML/JSON task definitions and agent handoffs compatible with BMAD workflows

---

## 2. Goals & success metrics (BMAD: Business)

**Primary goals**

- Enable customers to discover restaurants, view availability, and make or edit reservations quickly and reliably.
- Provide restaurant staff and admins with tools to manage tables, shifts, and reservations.
- Support integrations: calendar invites, SMS/email notifications, payment capture (optional), and channel partners.

**Success metrics (KPIs)**

- Conversion: web booking conversion ≥ 8% (sessions → reservations) within 30 days of launch.
- Availability: system uptime ≥ 99.9% monthly.
- Latency: average API p95 ≤ 300ms under normal load; reservation commit p99 ≤ 1s.
- Scalability: handle 5k concurrent sessions, burst to 20k with autoscaling.
- Reliability: reservation double-booking rate = 0.
- Compliance: audit logs for reservation changes for 90 days.

---

## 3. Scope (what's in / out)

**Included (MVP+):**

- Public website (React) for discovery, search, details, booking flows, profile, reservation management
- Restaurant Dashboard (web) for staff: view/confirm/cancel reservations, table map, availability calendar
- Admin Portal: restaurant onboarding, user management, analytics
- Backend microservices: Auth, Users, Restaurants, Reservations, Availability, Notifications, Payments (adapter), Analytics
- Database: relational primary store (Postgres), read models (Redis, ElasticSearch optional)
- Messaging: Kafka or RabbitMQ for async flows; fallback SQS for AWS-centric deployments
- Containerization: Dockerfiles + Helm charts for Kubernetes; Compose for local dev
- CI/CD: GitHub Actions or GitLab pipelines with build/test/deploy
- Observability: Prometheus metrics, Grafana dashboards, OpenTelemetry tracing, ELK (logs)
- End-to-end tests, contract tests, unit tests, load test scripts
- Seed data with at least 20 restaurants covering different sizes, cuisines, timezones

**Out of scope (phase 1):**

- Multi-language internationalization beyond English/Turkish (but designed for later)
- Native mobile apps (but API-first ready)
- Deep payment settlement / refunds (adapter skeleton provided)

---

## 4. Actors & personas

- **Customer (end-user)** — browse, book, edit, cancel, receive notifications
- **Restaurant Staff / Host** — view upcoming covers, seat guests, manage table map
- **Admin / Ops** — manage restaurants, view analytics, system health
- **AI Agent (BMAD agents)** — consumes PRD artifacts, produces implementation artifacts and testing scripts
- **Third-party systems** — calendar (Google Calendar), SMS provider (Twilio), Email (SendGrid), payment gateway (Stripe)

---

## 5. User journeys & stories (high priority)

### 5.1 Booking flow (guest)

- As a guest, I can search restaurants by name, cuisine, location, and rating.
- As a guest, I can view restaurant details (hours, table sizes, menu snapshot, photos).
- As a guest, I can pick date/time/party size, see available slots, and confirm a booking.
- As a guest, I can create an account or continue as a guest; if creating account, save preferences.
- As a guest, I receive email/SMS confirmation and calendar invite.

**Acceptance criteria:** reservation appears in user profile, restaurant dashboard, and notification sent.

### 5.2 Manage reservation

- Edit date/time/party size subject to availability.
- Cancel a reservation; cancellation policy applied.
- View reservation history and upcoming bookings.

### 5.3 Restaurant operations

- Host can view real-time floor map and mark tables as occupied/available.
- Staff can view waitlist and seat from waitlist.
- Manager can block time ranges for private events.

### 5.4 Admin

- Admin can onboard a new restaurant: upload menu, define tables, hours, time slots.
- Admin can view analytics: bookings per day, no-show rate, peak hours.

---

## 6. System architecture (BMAD: Architecture)

### 6.1 High-level overview

Microservices, each containerized, communicating over HTTP/gRPC and event bus. Use domain-driven split:

- **API Gateway / Edge**: ingress controller (Kong/Traefik/NGINX) + request routing, JWT validation
- **Auth Service**: OAuth2 / OpenID Connect, JWT issuance (supports social login via Google/Facebook), refresh tokens
- **User Service**: profiles, preferences, saved cards (tokens only), rate limits
- **Restaurant Service**: restaurant metadata, operational settings, table definitions, photos
- **Availability Service**: computes available slots using booking rules, table allocation algorithm
- **Reservation Service**: transactional booking engine, optimistic concurrency, event sourcing optional
- **Notification Service**: email/SMS/push workers
- **Payment Adapter**: connector to Stripe (authorize/capture optional)
- **Admin Service**: role-based admin operations and analytics access
- **Analytics Service**: aggregates events into metrics, stores in timeseries/OLAP
- **Gateway & BFF**: Backend-For-Frontend for web-specific joins and caching
- **Jobs / Scheduler**: recurring tasks (reminders, cleanup)

All services expose OpenAPI specs and include contract tests.

### 6.2 Data flow (reservation example)

1. User requests a reservation via BFF -> Availability Service asks Restaurant Service for table config -> Availability returns candidate slots.
2. User confirms slot -> BFF calls Reservation Service.
3. Reservation Service performs transactional checks (table lock using Redis distributed lock or DB row lock), creates reservation, persists, and emits `ReservationCreated` event to event bus.
4. Notification Service consumes event and sends email/SMS and calendar invite; Analytics consumes event.
5. Restaurant Dashboard subscribes to events to update host view in near real-time.

### 6.3 Transactional guarantees

- Reservation commit must be ACID-like for seat allocation. Use Postgres serialized transactions + advisory locks or implement optimistic reservation with eventual reconciliation. For cross-service consistency, use Saga pattern via event bus.

### 6.4 Scalability & resiliency

- Stateless microservices behind autoscaling groups or k8s HPA.
- Caching layer (Redis) for availability computations and rate limiting.
- Circuit breaker patterns for third-party integrations.
- Graceful degradation: show approximate availability if availability service slow, block booking if slot uncertain.

---

## 7. APIs & Contracts (Representative)

All services provide OpenAPI 3.0 YAML/JSON files.

### 7.1 Public BFF endpoints (selected)

```
GET /restaurants?query=&cuisine=&lat=&lng=&radius=&limit=&page=
GET /restaurants/{id}
GET /restaurants/{id}/availability?date=YYYY-MM-DD&party_size=4
POST /reservations        # body: {restaurant_id, slot_id/date-time, party_size, user, payment_token?}
GET /reservations/{id}
PUT /reservations/{id}
DELETE /reservations/{id}
POST /auth/login
POST /auth/register
POST /auth/refresh
```

### 7.2 Reservation Service events (event bus)

- `ReservationCreated {reservation_id, restaurant_id, time, party_size, user_id}`
- `ReservationUpdated`
- `ReservationCancelled`
- `TableStatusChanged`

Contracts are versioned; every event has schema (JSON Schema) and stored in Schema Registry (if using Kafka).

---

## 8. Data model (core tables)

**Users**: id, email, phone, name, password_hash, created_at, verified

**Restaurants**: id, name, address, lat, lng, timezone, cuisine[], rating, operational_hours

**Tables**: id, restaurant_id, name, capacity, location_meta (x,y), is_outdoor

**AvailabilityRules**: restaurant_id, slot_duration, lead_time_minutes, max_advance_days, min_party, max_party

**Reservations**: id, restaurant_id, table_id (nullable), slot_start, slot_end, party_size, status, user_id, notes, created_by, created_at, updated_at

**Events**: id, type, payload (json), produced_at

**Notifications**: id, reservation_id, channel, status, attempts

Provide ER-diagram ascii in the doc and sample SQL schema in /db/migrations.

---

## 9. UI / UX requirements (Frontend)

**Design system & tech**

- React + TypeScript + Vite or Next.js (SSG/SSR where needed)
- Component library: Tailwind CSS + Radix UI or shadcn (designer-ready)
- Accessibility: WCAG AA, keyboard flows for booking, ARIA roles
- Responsive: mobile-first design with breakpoints for small/medium/large

**Key pages & components**

- Home / Discovery with search, filters, and map (Leaflet or Mapbox)
- Restaurant Detail: photos carousel, hours, menu snapshot, reviews, table map preview
- Availability/Booking modal with live slot picker and guest details
- Checkout/confirm screen with optional payment tokenization
- User Account: upcoming & past reservations, profile, notifications settings
- Restaurant Dashboard: timeline view, real-time table map, waitlist, manual booking
- Admin Portal: restaurant onboarding wizard, system metrics

**Design deliverables**

- High-fidelity Figma files (desktop + mobile screens), component library tokens
- Clickable prototypes for primary flows
- Design tokens and style guide for dev handoff

---

## 10. AI Agent integration (BMAD friendly)

Provide AI-agent consumable artifacts so BMAD agents can take over iterations:

- `prd.yaml` top-level metadata (goals, KPIs, scope)
- OpenAPI specs for all services under `/openapi/*.yaml`
- Helm values and `k8s/*.yaml` for deployment
- `bmads/tasks/*.yaml` with task sequences for agents: `analyst -> pm -> architect -> ux -> dev -> qa -> devops`

Agent tasks examples:

- `analyst`: validate KPIs, produce competitor matrix
- `pm`: generate backlog (epics, stories) with priority and acceptance criteria
- `architect`: produce sequence diagrams, infra-as-code templates
- `ux`: generate Figma components and accessibility checklist
- `dev`: generate boilerplate microservices with tests and container images

Include a `bmads/README.md` that explains how to feed these artifacts to BMAD agents and expected outputs.

---

## 11. Security & compliance

- Authentication: OAuth2/OIDC, hashed passwords (argon2), salted
- Authorization: RBAC for Admin/Restaurant/Staff roles
- Data protection: PII encrypted at rest (DB-level column encryption for phone), TLS everywhere
- Secrets management: HashiCorp Vault or cloud KMS
- Audit logging: write reservation change logs to append-only store with retention policy
- Rate limiting & abuse detection
- GDPR/Local privacy: data retention and right-to-be-forgotten process

---

## 12. Observability & SRE

- Metrics: Prometheus scrape for service metrics and business metrics (bookings/minute)
- Tracing: OpenTelemetry instrumentation across services, trace reservation flow
- Logs: structured JSON logs sent to ELK or cloud logging
- Alerts: SLO-based alerts (error budget, latency, queue depth)
- Runbooks: incident runbooks for reservation failure, DB outage, payment failures

---

## 13. Testing strategy

- Unit tests for services
- Contract tests for service interactions (PACT)
- Integration tests (spinning local compose stack with seeded data)
- End-to-end tests for booking flows (Playwright/Cypress)
- Load tests (k6) with test plans (simulate 5k concurrent users)
- Security scans: Snyk/Trivy for container images

---

## 14. CI/CD & release

- Git branch strategy: trunk-based or GitFlow (recommended: trunk with feature branches)
- Pipelines: lint → unit tests → build images → contract tests → push to registry → deploy to staging → e2e tests → promote
- Canary deployments and automated rollbacks
- Infrastructure as code: Terraform + Helm; provide example for AWS EKS/GCP GKE

---

## 15. Non-functional requirements

- Multi-region capable; timezone-safe scheduling
- Horizontal scalability for API servers and workers
- Backups: daily DB backups with 30-day retention
- RTO < 1 hour for core services, RPO < 4 hours
- SLA targets documented and enforced by SLOs

---

## 16. Seed data (20 restaurants) — example list

Provide seeded JSON fixtures under `/seed/restaurants.json` including:

1. The Olive Terrace (Mediterranean) — 40 seats
2. Sakura Sushi Bar (Japanese) — 30 seats
3. La Piazza (Italian) — 60 seats
4. Ember Steakhouse (Steak) — 50 seats
5. Café Nova (Cafe) — 20 seats
6. Spice Route (Indian) — 45 seats
7. El Mercado (Mexican) — 35 seats
8. Blue Lagoon (Seafood) — 70 seats
9. Little Anatolia (Turkish) — 55 seats
10. Le Petit (French bistro) — 25 seats
11. Green Garden (Vegan) — 30 seats
12. Night Owl Diner (Late-night) — 40 seats
13. Rooftop 9 (Fine dining) — 20 seats
14. Bistro 77 (Contemporary) — 45 seats
15. Dim Sum House (Chinese) — 40 seats
16. Pasta Fresca (Italian) — 30 seats
17. Kebab Corner (Fast-casual) — 25 seats
18. Harbor View (Seafood) — 60 seats
19. Brunch & Co (Brunch) — 35 seats
20. Saffron Lounge (Middle Eastern) — 50 seats

Include table maps, opening hours, timezones, sample photos links, and sample menus.

---

## 17. Deliverables (what I'll hand over)

- `prd.md` and `prd.yaml` (BMAD-ready)
- OpenAPI specs for every service
- Code scaffold for each microservice (TypeScript + Node NestJS or Go + Gin; choose one stack)
- React frontend repo with components and Figma links
- Dockerfiles, Helm charts, Terraform examples
- Test suites and load test scripts
- Seed data and migration scripts
- BMAD tasks workflow YAML for agent-driven iterations
- Observability dashboards (Grafana JSON), Prometheus rules

---

## 18. Suggested tech stack (opinionated)

- Frontend: React + TypeScript + Vite/Next.js, TailwindCSS
- Backend microservices: Node.js (NestJS/Express) + TypeScript or Go (recommended for high-concurrency services)
- DB: PostgreSQL (primary), Redis (cache & locks), ElasticSearch (optional search)
- Message bus: Kafka (self-host) or AWS SQS + SNS
- Containers: Docker, orchestrated with Kubernetes (EKS/GKE)
- CI/CD: GitHub Actions
- Monitoring: Prometheus + Grafana, OpenTelemetry
- Auth: Keycloak or Auth0 for OIDC
- Payments: Stripe
- Notifications: Twilio (SMS), SendGrid (email)

---

## 19. Milestones & rough phases (example)

- Phase 0 — Planning & design (2 weeks): finalize PRD, design system, OpenAPI drafts
- Phase 1 — Core MVP (6–8 weeks): Auth, Restaurants, Availability, Reservations, frontend booking flow
- Phase 2 — Fill gaps (4 weeks): Notifications, Admin, Restaurant dashboard, seed data
- Phase 3 — Hardening (2–4 weeks): testing, observability, CI/CD, docs
- Phase 4 — Pilot & iterate (2–4 weeks): canary release, feedback, final polish

(These are planning estimates — BMAD agents can convert into a task-level backlog with time estimates.)

---

## 20. Acceptance criteria & definition of done

- All high-priority user stories implemented and acceptance tests passing.
- OpenAPI specs implemented and contract tests pass.
- End-to-end booking flows (create/edit/cancel) pass in staging environment.
- Performance targets met in load tests.
- Observability and alerting configured.
- Documentation and runbooks delivered.

---

## 21. Next actions for BMAD agents / engineering

1. Feed `prd.yaml` to BMAD Analyst agent to generate competitor analysis and market assumptions.
2. PM agent: create atomic user stories and acceptance tests in issue tracker format (GitHub issues/Jira).
3. Architect agent: output infra-as-code templates and sequence diagrams.
4. UX agent: generate Figma design tokens and initial screens.
5. Dev agents: scaffold microservices, create CI pipelines, and implement contract tests.

---

## 22. Appendix

- Sample OpenAPI snippet and sample SQL migration templates.
- Table allocation algorithm pseudo-code.
- Example event schemas (JSON Schema) and sample Kafka topic naming conventions.

---

_If you want, I can now:_

- Generate the `prd.yaml` and the BMAD tasks folder so BMAD agents can start; or
- Scaffold one microservice (e.g., Reservation Service) with full tests and Dockerfile; or
- Produce the Figma-ready UI screens for primary flows.

Choose one and I'll produce the next artifact.
