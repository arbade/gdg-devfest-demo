import { Test, TestingModule } from '@nestjs/testing';

import { MetricsService, ConflictType } from './metrics.service';

describe('MetricsService', () => {
  let service: MetricsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MetricsService],
    }).compile();

    service = module.get<MetricsService>(MetricsService);
    service.resetCounters(); // Start fresh for each test
  });

  describe('incrementConflictCounter', () => {
    it('should increment counter for new conflict', () => {
      const labels = {
        restaurantId: 'restaurant-123',
        conflictType: 'lock_contention' as ConflictType,
      };

      service.incrementConflictCounter(labels);

      expect(service.getConflictCount(labels)).toBe(1);
    });

    it('should increment existing counter', () => {
      const labels = {
        restaurantId: 'restaurant-123',
        conflictType: 'db_constraint' as ConflictType,
      };

      service.incrementConflictCounter(labels);
      service.incrementConflictCounter(labels);
      service.incrementConflictCounter(labels);

      expect(service.getConflictCount(labels)).toBe(3);
    });

    it('should track different conflict types separately', () => {
      const lockLabels = {
        restaurantId: 'restaurant-123',
        conflictType: 'lock_contention' as ConflictType,
      };
      const dbLabels = {
        restaurantId: 'restaurant-123',
        conflictType: 'db_constraint' as ConflictType,
      };

      service.incrementConflictCounter(lockLabels);
      service.incrementConflictCounter(lockLabels);
      service.incrementConflictCounter(dbLabels);

      expect(service.getConflictCount(lockLabels)).toBe(2);
      expect(service.getConflictCount(dbLabels)).toBe(1);
    });

    it('should track different restaurants separately', () => {
      const restaurant1Labels = {
        restaurantId: 'restaurant-1',
        conflictType: 'lock_contention' as ConflictType,
      };
      const restaurant2Labels = {
        restaurantId: 'restaurant-2',
        conflictType: 'lock_contention' as ConflictType,
      };

      service.incrementConflictCounter(restaurant1Labels);
      service.incrementConflictCounter(restaurant2Labels);
      service.incrementConflictCounter(restaurant2Labels);

      expect(service.getConflictCount(restaurant1Labels)).toBe(1);
      expect(service.getConflictCount(restaurant2Labels)).toBe(2);
    });
  });

  describe('logConflict', () => {
    it('should log conflict and increment counter', () => {
      const context = {
        restaurantId: 'restaurant-123',
        slotStart: '2025-12-15T19:00:00.000Z',
        partySize: 4,
        conflictType: 'lock_contention' as ConflictType,
        userId: 'user-456',
      };

      service.logConflict(context);

      expect(
        service.getConflictCount({
          restaurantId: context.restaurantId,
          conflictType: context.conflictType,
        }),
      ).toBe(1);
    });

    it('should handle missing optional fields', () => {
      const context = {
        restaurantId: 'restaurant-123',
        slotStart: '2025-12-15T19:00:00.000Z',
        partySize: 4,
        conflictType: 'slot_unavailable' as ConflictType,
      };

      expect(() => service.logConflict(context)).not.toThrow();
    });
  });

  describe('getConflictCount', () => {
    it('should return 0 for non-existent metric', () => {
      const labels = {
        restaurantId: 'non-existent',
        conflictType: 'lock_contention' as ConflictType,
      };

      expect(service.getConflictCount(labels)).toBe(0);
    });
  });

  describe('resetCounters', () => {
    it('should reset all counters', () => {
      const labels = {
        restaurantId: 'restaurant-123',
        conflictType: 'lock_contention' as ConflictType,
      };

      service.incrementConflictCounter(labels);
      service.incrementConflictCounter(labels);
      expect(service.getConflictCount(labels)).toBe(2);

      service.resetCounters();
      expect(service.getConflictCount(labels)).toBe(0);
    });
  });

  describe('getAllMetrics', () => {
    it('should return all metrics', () => {
      service.incrementConflictCounter({
        restaurantId: 'restaurant-1',
        conflictType: 'lock_contention',
      });
      service.incrementConflictCounter({
        restaurantId: 'restaurant-2',
        conflictType: 'db_constraint',
      });

      const metrics = service.getAllMetrics();

      expect(Object.keys(metrics)).toHaveLength(2);
      expect(
        metrics[
          'reservation_conflicts_total{restaurant_id="restaurant-1",conflict_type="lock_contention"}'
        ],
      ).toBe(1);
      expect(
        metrics[
          'reservation_conflicts_total{restaurant_id="restaurant-2",conflict_type="db_constraint"}'
        ],
      ).toBe(1);
    });

    it('should return empty object when no metrics', () => {
      const metrics = service.getAllMetrics();
      expect(metrics).toEqual({});
    });
  });
});
