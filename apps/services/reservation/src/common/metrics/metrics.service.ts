import { Injectable, Logger } from '@nestjs/common';

/**
 * Story 4.12: Metrics Service for Reservation Conflicts
 *
 * This service provides a simple abstraction for tracking metrics.
 * In production, this would integrate with Prometheus/prom-client.
 *
 * Metrics tracked:
 * - reservation_conflicts_total: Counter for slot conflicts
 *   Labels: restaurant_id, conflict_type (lock_contention, db_constraint, slot_unavailable)
 */

export type ConflictType = 'lock_contention' | 'db_constraint' | 'slot_unavailable';

export interface ConflictMetricLabels {
  restaurantId: string;
  conflictType: ConflictType;
}

export interface ConflictContext {
  restaurantId: string;
  slotStart: string;
  partySize: number;
  conflictType: ConflictType;
  sessionId?: string;
  userId?: string;
}

@Injectable()
export class MetricsService {
  private readonly logger = new Logger(MetricsService.name);

  // In-memory counters for testing/development
  // In production, these would be Prometheus Counter objects from prom-client
  // WARNING: This Map grows unbounded with unique restaurant_id+conflict_type combinations.
  // For production deployment:
  // 1. Replace with prom-client Counter (handles memory efficiently)
  // 2. Or add periodic cleanup/eviction policy
  // 3. Or add maximum size limit with LRU eviction
  private readonly counters: Map<string, number> = new Map();

  /**
   * Increment the reservation conflict counter
   * Story 4.12 AC5: Conflict monitoring and alerting
   *
   * @param labels - Labels for the metric (restaurant_id, conflict_type)
   */
  incrementConflictCounter(labels: ConflictMetricLabels): void {
    const key = `reservation_conflicts_total{restaurant_id="${labels.restaurantId}",conflict_type="${labels.conflictType}"}`;
    const current = this.counters.get(key) || 0;
    this.counters.set(key, current + 1);

    // Log metric increment for observability
    this.logger.debug('Metric incremented: reservation_conflicts_total', {
      ...labels,
      value: current + 1,
    });
  }

  /**
   * Log a slot conflict with full context
   * Story 4.12 AC5: Structured logging for conflicts
   *
   * @param context - Full context of the conflict
   */
  logConflict(context: ConflictContext): void {
    // Structured log with all required fields from AC5
    this.logger.warn('Slot conflict detected (Story 4.12)', {
      ...context,
      timestamp: new Date().toISOString(),
      service: 'reservation-service',
    });

    // Also increment the metric
    this.incrementConflictCounter({
      restaurantId: context.restaurantId,
      conflictType: context.conflictType,
    });
  }

  /**
   * Get current counter value (for testing)
   */
  getConflictCount(labels: ConflictMetricLabels): number {
    const key = `reservation_conflicts_total{restaurant_id="${labels.restaurantId}",conflict_type="${labels.conflictType}"}`;
    return this.counters.get(key) || 0;
  }

  /**
   * Reset all counters (for testing)
   */
  resetCounters(): void {
    this.counters.clear();
  }

  /**
   * Get all counter values (for metrics endpoint)
   */
  getAllMetrics(): Record<string, number> {
    const metrics: Record<string, number> = {};
    this.counters.forEach((value, key) => {
      metrics[key] = value;
    });
    return metrics;
  }
}
