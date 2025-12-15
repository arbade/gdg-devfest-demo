/**
 * k6 Load Test Script for Availability Service
 * Story 4-2: AC7 Performance Under Load
 *
 * Targets:
 * - Response time < 200ms at p95 (uncached)
 * - Response time < 50ms at p95 (cached)
 * - Throughput > 100 req/s
 *
 * Usage:
 *   k6 run availability-load-test.js
 *   k6 run --vus 50 --duration 60s availability-load-test.js
 *
 * Environment variables:
 *   BASE_URL - Availability service URL (default: http://localhost:3002)
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const cachedResponseTime = new Trend('cached_response_time', true);
const uncachedResponseTime = new Trend('uncached_response_time', true);

// Configuration
const BASE_URL = __ENV.BASE_URL || 'http://localhost:3002';

// Test options
export const options = {
  stages: [
    { duration: '10s', target: 10 },  // Ramp up to 10 users
    { duration: '30s', target: 50 },  // Ramp up to 50 users
    { duration: '60s', target: 100 }, // Sustained load at 100 users
    { duration: '10s', target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],     // 95% of requests should be < 500ms (uncached target)
    cached_response_time: ['p(95)<50'],   // Cached responses < 50ms at p95
    uncached_response_time: ['p(95)<200'], // Uncached responses < 200ms at p95
    errors: ['rate<0.01'],                 // Error rate < 1%
    http_reqs: ['rate>100'],               // Throughput > 100 req/s
  },
};

// Test restaurant IDs (should be seeded in test database)
const TEST_RESTAURANT_IDS = [
  '550e8400-e29b-41d4-a716-446655440000',
  '550e8400-e29b-41d4-a716-446655440001',
  '550e8400-e29b-41d4-a716-446655440002',
];

// Generate future dates for testing
function getFutureDate(daysAhead) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().split('T')[0];
}

// Get a random element from array
function randomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Main test scenario
export default function () {
  const restaurantId = randomElement(TEST_RESTAURANT_IDS);
  const date = getFutureDate(Math.floor(Math.random() * 14) + 1); // 1-14 days ahead
  const partySize = Math.floor(Math.random() * 6) + 2; // 2-7 guests

  // Test 1: First request (likely uncached)
  const uncachedUrl = `${BASE_URL}/api/v1/availability/${restaurantId}?date=${date}&partySize=${partySize}&_t=${Date.now()}`;
  const uncachedRes = http.get(uncachedUrl, {
    headers: { 'Content-Type': 'application/json' },
    tags: { type: 'uncached' },
  });

  const uncachedSuccess = check(uncachedRes, {
    'uncached status is 200 or 400': (r) => r.status === 200 || r.status === 400,
    'uncached response time < 500ms': (r) => r.timings.duration < 500,
  });

  if (!uncachedSuccess) {
    errorRate.add(1);
  } else {
    errorRate.add(0);
  }

  uncachedResponseTime.add(uncachedRes.timings.duration);

  sleep(0.1); // Small delay

  // Test 2: Same request again (should be cached)
  const cachedUrl = `${BASE_URL}/api/v1/availability/${restaurantId}?date=${date}&partySize=${partySize}`;
  const cachedRes = http.get(cachedUrl, {
    headers: { 'Content-Type': 'application/json' },
    tags: { type: 'cached' },
  });

  const cachedSuccess = check(cachedRes, {
    'cached status is 200 or 400': (r) => r.status === 200 || r.status === 400,
    'cached response time < 100ms': (r) => r.timings.duration < 100,
  });

  if (!cachedSuccess) {
    errorRate.add(1);
  } else {
    errorRate.add(0);
  }

  cachedResponseTime.add(cachedRes.timings.duration);

  // Test 3: Slot hold operation (distributed lock test)
  if (Math.random() < 0.1) { // 10% of requests test slot holding
    const slotStart = new Date(date + 'T18:00:00.000Z').toISOString();
    const holdUrl = `${BASE_URL}/api/v1/availability/${restaurantId}/hold`;
    const holdRes = http.post(holdUrl, JSON.stringify({ slotStart, ttlSeconds: 180 }), {
      headers: { 'Content-Type': 'application/json' },
      tags: { type: 'slot_hold' },
    });

    check(holdRes, {
      'hold status is 200 or 409': (r) =>
        r.status === 200 || r.status === 409,
      'response has success field': (r) => {
        try {
          const body = JSON.parse(r.body);
          return body.success !== undefined || body.code === 'SLOT_ALREADY_HELD';
        } catch {
          return false;
        }
      },
    });

    // Release the slot if we successfully held it
    if (holdRes.status === 200) {
      const releaseUrl = `${BASE_URL}/api/v1/availability/${restaurantId}/hold`;
      http.del(releaseUrl, JSON.stringify({ slotStart }), {
        headers: { 'Content-Type': 'application/json' },
        tags: { type: 'slot_release' },
      });
    }
  }

  sleep(0.5); // Think time between iterations
}

// Setup function - runs once before test
export function setup() {
  // Verify service is reachable
  const healthRes = http.get(`${BASE_URL}/api/health`);
  if (healthRes.status !== 200) {
    console.warn(`Warning: Health check returned ${healthRes.status}`);
  }

  return {
    startTime: new Date().toISOString(),
  };
}

// Teardown function - runs once after test
export function teardown(data) {
  console.log(`Load test completed. Started at: ${data.startTime}`);
}

/**
 * Concurrent booking stress test scenario
 * Tests AC6: Concurrent Request Safety
 */
export function stressTestConcurrentBooking() {
  const restaurantId = TEST_RESTAURANT_IDS[0];
  const date = getFutureDate(7);
  const slotStart = new Date(date + 'T19:00:00.000Z').toISOString();

  // Multiple users trying to hold the same slot
  const holdUrl = `${BASE_URL}/api/v1/availability/${restaurantId}/hold`;
  const res = http.post(holdUrl, JSON.stringify({ slotStart, ttlSeconds: 60 }), {
    headers: { 'Content-Type': 'application/json' },
    tags: { type: 'concurrent_hold' },
  });

  check(res, {
    'concurrent hold returns valid status': (r) =>
      r.status === 200 || r.status === 409,
    'response indicates lock status': (r) => {
      try {
        const body = JSON.parse(r.body);
        // Success case: got the lock
        if (r.status === 200) return body.success === true;
        // Conflict case: someone else has it
        if (r.status === 409) return body.code === 'SLOT_ALREADY_HELD';
        return false;
      } catch {
        return false;
      }
    },
  });

  // If we got the lock, release it for the next iteration
  if (res.status === 200) {
    const releaseUrl = `${BASE_URL}/api/v1/availability/${restaurantId}/hold`;
    http.del(releaseUrl, JSON.stringify({ slotStart }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
