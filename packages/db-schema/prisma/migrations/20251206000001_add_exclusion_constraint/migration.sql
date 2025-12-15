-- Story 4.12: Zero Double-Booking Verification
-- Task 1: Add PostgreSQL Exclusion Constraint
--
-- This migration adds database-level protection against double-booking
-- as a safety net in case the application-level Redis lock fails.
--
-- The exclusion constraint prevents overlapping time ranges for the same table.
-- Uses tstzrange (timestamp with timezone range) for accurate range comparison.

-- Step 1: Enable btree_gist extension (required for exclusion constraints on non-btree types)
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Step 2: Add exclusion constraint to reservations table
-- This constraint ensures no two active reservations can overlap on the same table.
--
-- Constraint logic:
-- - EXCLUDE USING gist: Uses GiST index for efficient range comparison
-- - table_id WITH =: Same table
-- - tstzrange(slot_start, slot_end) WITH &&: Time ranges overlap
-- - WHERE clause: Only applies to active reservations (not cancelled/no-show)
--   and only when table_id is assigned (NOT NULL)
--
-- PostgreSQL error code on violation: 23P01 (exclusion_violation)
ALTER TABLE reservations ADD CONSTRAINT no_overlapping_reservations
EXCLUDE USING gist (
  table_id WITH =,
  tstzrange(slot_start, slot_end, '[)') WITH &&
)
WHERE (status NOT IN ('cancelled', 'no_show') AND table_id IS NOT NULL);

-- Add a comment to document the constraint purpose
COMMENT ON CONSTRAINT no_overlapping_reservations ON reservations IS
  'Story 4.12: Prevents double-booking by rejecting overlapping time ranges on the same table. Uses GiST index for efficient range queries. Only applies when table_id is assigned and reservation is active.';

-- DOWN MIGRATION (for reference - run manually if needed):
-- ALTER TABLE reservations DROP CONSTRAINT IF EXISTS no_overlapping_reservations;
-- Note: btree_gist extension is shared and should NOT be dropped as other constraints may use it
