# System-Level Test Design: restaurant-reservation

**Date:** 2025-12-04
**Author:** arda (TEA Agent)
**Mode:** System-Level (Phase 3 - Solutioning)
**Status:** Complete

---

## Executive Summary

**Scope:** System-level testability review for restaurant-reservation platform

**Architecture Type:** Cloud-native microservices (11 services)

**Technology Stack:**

- Backend: TypeScript/NestJS
- Frontend: Next.js 14+
- Database: PostgreSQL + Redis
- Messaging: Apache Kafka
- Container: Kubernetes
- Gateway: Kong

**Testability Rating:** ✅ PASS (with minor concerns)

---

## Testability Assessment

### Controllability ✅ PASS

**Definition:** Can we control system state for testing?

| Aspect           | Status | Evidence                                          |
| ---------------- | ------ | ------------------------------------------------- |
| API Seeding      | ✅     | REST APIs for all entities, admin endpoints       |
| Database Reset   | ✅     | PostgreSQL with Prisma migrations, soft deletes   |
| External Mocking | ✅     | Clear service boundaries, DI via NestJS           |
| State Injection  | ✅     | Redis for sessions, configurable via env vars     |
| Error Triggering | ⚠️     | Need chaos engineering hooks for circuit breakers |

**Recommendations:**

1. Add test-only endpoints for state reset (`/test/reset`)
2. Implement feature flags for fault injection
3. Create factory patterns for test data generation

---

### Observability ✅ PASS

**Definition:** Can we inspect system state during testing?

| Aspect              | Status | Evidence                                     |
| ------------------- | ------ | -------------------------------------------- |
| Structured Logging  | ✅     | JSON logs with traceId, spanId, context      |
| Distributed Tracing | ✅     | OpenTelemetry instrumentation planned        |
| Metrics             | ✅     | Prometheus metrics for HTTP, business events |
| Test Results        | ✅     | Clear success/failure states via HTTP status |
| Event Visibility    | ✅     | Kafka events with schema registry            |

**Recommendations:**

1. Implement test-specific trace sampling
2. Add correlation IDs to all API responses
3. Create observability dashboard for test runs

---

### Reliability ✅ PASS

**Definition:** Can tests run consistently and in parallel?

| Aspect               | Status | Evidence                                   |
| -------------------- | ------ | ------------------------------------------ |
| Test Isolation       | ✅     | Stateless microservices, UUID for entities |
| Parallel Safety      | ✅     | No shared mutable state between services   |
| Cleanup Discipline   | ✅     | Soft deletes, event sourcing pattern       |
| Deterministic Waits  | ⚠️     | Async Kafka events need careful handling   |
| Failure Reproduction | ✅     | Event replay capability via Kafka          |

**Recommendations:**

1. Implement idempotency keys for all write operations
2. Add test utilities for Kafka event synchronization
3. Create deterministic wait patterns for async flows

---

## Architecturally Significant Requirements (ASRs)

### High-Priority ASRs (Score ≥6)

| ASR ID  | Requirement                   | Category | Prob | Impact | Score | Test Approach                                             |
| ------- | ----------------------------- | -------- | ---- | ------ | ----- | --------------------------------------------------------- |
| ASR-001 | Zero double-booking guarantee | DATA     | 3    | 3      | **9** | Concurrency tests, stress tests, DB constraint validation |
| ASR-002 | 99.9% system uptime           | OPS      | 2    | 3      | **6** | Chaos testing, failover tests, health check validation    |
| ASR-003 | API p95 ≤ 300ms               | PERF     | 2    | 3      | **6** | Load tests with k6, latency monitoring                    |
| ASR-004 | 5k concurrent sessions        | PERF     | 2    | 3      | **6** | Load tests, autoscaling validation                        |
| ASR-005 | JWT authentication security   | SEC      | 2    | 3      | **6** | Security tests, token validation, OWASP checks            |
| ASR-006 | PII encryption at rest        | SEC      | 2    | 3      | **6** | Encryption validation, audit tests                        |

### Medium-Priority ASRs (Score 3-4)

| ASR ID  | Requirement                      | Category | Prob | Impact | Score | Test Approach                              |
| ------- | -------------------------------- | -------- | ---- | ------ | ----- | ------------------------------------------ |
| ASR-007 | Reservation slot holding (3 min) | TECH     | 2    | 2      | 4     | Timeout tests, lock expiration tests       |
| ASR-008 | Email/SMS delivery               | TECH     | 2    | 2      | 4     | Integration tests with mocked providers    |
| ASR-009 | Real-time WebSocket updates      | TECH     | 2    | 2      | 4     | WebSocket connection tests, event delivery |
| ASR-010 | Audit logging (90 days)          | OPS      | 1    | 3      | 3     | Log retention validation, query tests      |

### Low-Priority ASRs (Score 1-2)

| ASR ID  | Requirement            | Category | Prob | Impact | Score | Test Approach                    |
| ------- | ---------------------- | -------- | ---- | ------ | ----- | -------------------------------- |
| ASR-011 | Multi-timezone support | BUS      | 1    | 2      | 2     | Unit tests for timezone handling |
| ASR-012 | Guest checkout         | BUS      | 1    | 2      | 2     | Happy path E2E tests             |

---

## Test Levels Strategy

### Recommended Distribution

Based on API-heavy microservices architecture:

| Level               | Target % | Rationale                               |
| ------------------- | -------- | --------------------------------------- |
| **Unit**            | 50%      | Business logic, utilities, validation   |
| **API/Integration** | 35%      | Service contracts, database integration |
| **E2E**             | 10%      | Critical user journeys only             |
| **Contract**        | 5%       | Inter-service communication             |

### Test Level Decision Matrix

| Scenario Type             | Recommended Level | Rationale                       |
| ------------------------- | ----------------- | ------------------------------- |
| Business logic validation | Unit              | Fast, isolated, many edge cases |
| API endpoint behavior     | API               | Tests real HTTP, DB integration |
| Multi-service workflows   | E2E               | Validates complete flow         |
| Service communication     | Contract (Pact)   | Ensures compatibility           |
| Performance targets       | Load (k6)         | Validates NFRs                  |
| Security controls         | Security (OWASP)  | Validates security posture      |

### Per-Service Test Strategy

| Service              | Unit | API | E2E | Contract | Notes                  |
| -------------------- | ---- | --- | --- | -------- | ---------------------- |
| auth-service         | 60%  | 35% | 5%  | Yes      | High security coverage |
| user-service         | 50%  | 40% | 10% | Yes      | Standard CRUD          |
| restaurant-service   | 50%  | 40% | 10% | Yes      | Geospatial queries     |
| availability-service | 60%  | 35% | 5%  | Yes      | Complex algorithm      |
| reservation-service  | 50%  | 35% | 15% | Yes      | Critical path focus    |
| notification-service | 40%  | 50% | 10% | No       | External integrations  |
| websocket-service    | 30%  | 60% | 10% | No       | Connection handling    |

---

## NFR Testing Approach

### Security Testing

**Requirements:** OAuth2/OIDC, RBAC, encryption at rest, TLS 1.3, audit logging

| Test Type            | Tool                | Coverage                    |
| -------------------- | ------------------- | --------------------------- |
| Authentication tests | Playwright + custom | Login flows, token handling |
| Authorization tests  | API tests (Jest)    | RBAC matrix validation      |
| OWASP Top 10         | OWASP ZAP           | Automated security scan     |
| Secret scanning      | Trivy, gitleaks     | No secrets in code          |
| Dependency audit     | npm audit, Snyk     | Known vulnerabilities       |
| Penetration testing  | Manual (quarterly)  | Deep security review        |

**P0 Security Scenarios:**

1. Token expiration and refresh
2. Invalid token rejection
3. Role-based access enforcement
4. SQL injection prevention
5. XSS prevention

---

### Performance Testing

**Requirements:** p95 ≤ 300ms, 5k concurrent, burst to 20k

| Test Type      | Tool    | Targets                            |
| -------------- | ------- | ---------------------------------- |
| Load testing   | k6      | 5k concurrent users, p95 < 300ms   |
| Stress testing | k6      | Find breaking point (target: 20k+) |
| Spike testing  | k6      | 0 → 5k → 0 in 5 minutes            |
| Soak testing   | k6      | 2k users for 4 hours               |
| Database perf  | pgbench | Query optimization validation      |

**Performance Test Scenarios:**

```javascript
// k6 load test example
export const options = {
  scenarios: {
    booking_flow: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: 1000 },
        { duration: '5m', target: 5000 },
        { duration: '2m', target: 5000 },
        { duration: '2m', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<300'],
    http_req_failed: ['rate<0.01'],
  },
};
```

**Critical Endpoints to Test:**

- `GET /availability/:restaurantId` - Most called, caching critical
- `POST /reservations` - Transactional, locking
- `GET /restaurants` - Search, geospatial

---

### Reliability Testing

**Requirements:** 99.9% uptime, graceful degradation, circuit breakers

| Test Type            | Tool                  | Purpose                   |
| -------------------- | --------------------- | ------------------------- |
| Chaos testing        | Chaos Monkey / Litmus | Service failure handling  |
| Failover testing     | Manual + automated    | Database, cache failover  |
| Recovery testing     | Manual                | RTO/RPO validation        |
| Health check testing | API tests             | Liveness/readiness probes |
| Circuit breaker      | Integration tests     | External service failures |

**Chaos Scenarios:**

1. Kill random service pod
2. Database connection loss
3. Redis unavailable
4. Kafka broker down
5. Network partition between services

---

### Maintainability Testing

**Requirements:** Code quality, coverage targets, documentation

| Test Type        | Tool              | Targets                    |
| ---------------- | ----------------- | -------------------------- |
| Code coverage    | Jest + c8         | ≥80% overall               |
| Mutation testing | Stryker           | Validate test quality      |
| Lint/Format      | ESLint, Prettier  | Zero violations            |
| Type safety      | TypeScript strict | No any types               |
| Documentation    | TypeDoc           | API documentation coverage |

---

## Test Environment Requirements

### Environment Tiers

| Environment    | Purpose             | Data              | External Services |
| -------------- | ------------------- | ----------------- | ----------------- |
| **Local**      | Development         | Fixtures          | Mocked            |
| **CI**         | Automated testing   | Factory-generated | Mocked            |
| **Staging**    | Integration testing | Synthetic         | Sandboxed         |
| **Pre-prod**   | Performance testing | Production-like   | Sandboxed         |
| **Production** | Smoke tests only    | Real              | Real              |

### Infrastructure Requirements

| Component     | Local          | CI         | Staging    |
| ------------- | -------------- | ---------- | ---------- |
| PostgreSQL    | Docker         | Docker     | Managed    |
| Redis         | Docker         | Docker     | Managed    |
| Kafka         | Docker         | Docker     | Managed    |
| Services      | Docker Compose | Kubernetes | Kubernetes |
| External APIs | MSW/nock       | MSW/nock   | Sandbox    |

### Test Data Strategy

**Factory Pattern (Recommended):**

```typescript
// factories/reservation.factory.ts
import { faker } from '@faker-js/faker';

export const createReservation = (overrides = {}) => ({
  id: faker.string.uuid(),
  restaurantId: faker.string.uuid(),
  partySize: faker.number.int({ min: 1, max: 10 }),
  slotStart: faker.date.future(),
  status: 'pending',
  guestInfo: {
    name: faker.person.fullName(),
    email: faker.internet.email(),
    phone: faker.phone.number(),
  },
  ...overrides,
});
```

---

## Testability Concerns

### ⚠️ Concerns (Not Blocking)

| ID     | Category | Concern                                      | Mitigation                          | Owner  |
| ------ | -------- | -------------------------------------------- | ----------------------------------- | ------ |
| TC-001 | TECH     | Kafka async events may cause flaky E2E tests | Add event synchronization utilities | QA     |
| TC-002 | TECH     | Distributed locks (Redis) timing in tests    | Use shorter TTL in test mode        | Dev    |
| TC-003 | OPS      | Multiple databases across services           | Single Docker Compose for tests     | DevOps |
| TC-004 | TECH     | WebSocket testing complexity                 | Use Playwright WebSocket support    | QA     |
| TC-005 | DATA     | Geospatial queries require PostGIS           | Include PostGIS in test containers  | DevOps |

### ✅ No Blocking Concerns

The architecture is well-designed for testability:

- Clear service boundaries enable mocking
- Event-driven architecture supports async testing
- Stateless services enable parallel test execution
- Comprehensive observability aids debugging

---

## Recommendations for Sprint 0

### Test Framework Setup (`@framework` workflow)

1. **Unit Testing:**
   - Jest with TypeScript support
   - Configure coverage thresholds (80%)
   - Set up test utilities and factories

2. **API Testing:**
   - Supertest for HTTP testing
   - Testcontainers for database
   - MSW for external service mocking

3. **E2E Testing:**
   - Playwright for web UI
   - Configure browser matrix (Chrome, Firefox, Safari)
   - Set up visual regression (optional)

4. **Contract Testing:**
   - Pact for consumer-driven contracts
   - Configure broker for contract storage

5. **Load Testing:**
   - k6 scripts for critical endpoints
   - InfluxDB + Grafana for results

### CI Pipeline Setup (`@ci` workflow)

```yaml
# Recommended pipeline stages
stages:
  - lint # ESLint, Prettier, TypeScript
  - unit # Jest unit tests (parallel)
  - build # Docker images
  - integration # API + DB tests (Testcontainers)
  - contract # Pact verification
  - security # npm audit, Trivy
  - e2e # Playwright (staging)
  - performance # k6 (pre-prod, scheduled)
```

### Test Utilities to Build

| Utility           | Purpose                 | Sprint |
| ----------------- | ----------------------- | ------ |
| Test factories    | Generate test data      | 0      |
| Database seeder   | Reset and seed data     | 0      |
| Kafka test helper | Wait for events         | 0      |
| Auth helper       | Generate test tokens    | 0      |
| API client        | Type-safe test client   | 1      |
| WebSocket helper  | Test real-time features | 2      |

---

## Quality Gate Criteria

### Definition of Ready (Test Design)

- [ ] Acceptance criteria are testable
- [ ] Risk assessment completed
- [ ] Test level assigned
- [ ] Priority (P0-P3) assigned
- [ ] Data requirements identified

### Definition of Done (Test Implementation)

- [ ] P0 tests pass (100%)
- [ ] P1 tests pass (≥95%)
- [ ] Code coverage ≥80%
- [ ] No high-risk items unmitigated
- [ ] Security tests pass
- [ ] Performance targets met

### Gate Check Readiness

**Implementation Readiness Gate:**

- ✅ Testability assessment: PASS
- ✅ ASRs identified and scored
- ✅ Test levels strategy defined
- ✅ NFR testing approach documented
- ⚠️ Minor concerns documented with mitigations

**Recommendation:** ✅ **PROCEED** to Implementation Phase

---

## Summary

| Metric                    | Value                                      |
| ------------------------- | ------------------------------------------ |
| **Testability Score**     | PASS                                       |
| **High-Priority ASRs**    | 6                                          |
| **Medium-Priority ASRs**  | 4                                          |
| **Test Level Split**      | 50% Unit / 35% API / 10% E2E / 5% Contract |
| **Blocking Concerns**     | 0                                          |
| **Non-Blocking Concerns** | 5                                          |

---

## Next Steps

1. **Framework Setup** - Run `@framework` workflow to set up test infrastructure
2. **CI Pipeline** - Run `@ci` workflow to configure automated testing
3. **Epic Test Design** - After implementation starts, run `@test-design` per epic
4. **ATDD** - Use `@atdd` workflow to generate failing tests for P0 scenarios

---

_Document generated via BMAD TEA Agent - Test Design Module_
_Workflow: `.bmad/bmm/testarch/test-design`_
_Version: 4.0 (BMad v6)_
