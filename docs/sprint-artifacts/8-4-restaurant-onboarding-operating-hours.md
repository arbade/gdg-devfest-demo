# Story 8.4: Restaurant Onboarding - Operating Hours

Status: ready-for-dev

## Story

As an admin,
I want to set operating hours for restaurants during onboarding,
So that availability can be calculated correctly and diners see accurate open/close times.

## Acceptance Criteria

1. **Given** I completed Step 1 (Basic Info) of the onboarding wizard
   **When** I proceed to Step 2 (Operating Hours)
   **Then** I see the operating hours configuration interface
   **And** the step indicator shows Step 2 as active

2. **Given** I am on Step 2 (Operating Hours)
   **When** I configure the weekly schedule
   **Then** I can set for each day of the week (Monday-Sunday):
   - Open time (time picker, 15-min intervals)
   - Close time (time picker, 15-min intervals)
   - Or mark the day as closed (toggle)
   **And** times are displayed in 24-hour format with AM/PM option

3. **Given** I am setting operating hours
   **When** I have split shifts (lunch + dinner)
   **Then** I can add multiple time ranges per day
   **And** I can remove additional time ranges
   **And** time ranges cannot overlap within the same day

4. **Given** I am configuring hours
   **When** close time is before open time (e.g., 22:00 - 02:00)
   **Then** the system understands this as overnight hours
   **And** displays an "Overnight" indicator

5. **Given** I want to copy hours to other days
   **When** I click "Copy to other days" on a configured day
   **Then** I can select which days to copy the schedule to
   **And** the selected days update with the copied schedule

6. **Given** I am on the operating hours page
   **When** I need to set special holiday hours
   **Then** I can access a "Special Hours" section
   **And** I can add specific dates with custom hours or mark as closed
   **And** special hours override regular weekly hours

7. **Given** the restaurant has a timezone from Step 1
   **When** I view operating hours
   **Then** the timezone is displayed for reference
   **And** all times are in the restaurant's local timezone

8. **Given** I have configured valid operating hours
   **When** I click "Next"
   **Then** operating hours are saved to the restaurant
   **And** I proceed to Step 3 (Table Setup - Story 8.5)
   **And** onboardingStep is updated to 3

9. **Given** I am on Step 2
   **When** I click "Back"
   **Then** I return to Step 1 (Basic Info)
   **And** my operating hours configuration is preserved

10. **Given** I leave the wizard without completing Step 2
    **When** I return later
    **Then** my partial operating hours configuration is restored

## Tasks / Subtasks

- [ ] Backend/API (AC: 2,3,4,6,8)
  - [ ] Create OperatingHours type/interface in shared-types package
  - [ ] Create SpecialHours type for holiday overrides
  - [ ] Add UpdateOperatingHoursDto with validation
  - [ ] Create endpoint PUT /api/v1/admin/restaurants/drafts/:id/operating-hours
  - [ ] Add validation for time range conflicts (overlapping shifts)
  - [ ] Add validation for overnight hours detection
  - [ ] Implement special hours CRUD within operating hours

- [ ] Frontend Components (AC: 1,2,3,4,5,6,7,9,10)
  - [ ] Create OperatingHoursStep.tsx component
  - [ ] Create DayScheduleEditor component for single day editing
  - [ ] Create TimeRangePicker component with 15-min intervals
  - [ ] Create ClosedToggle component for marking days closed
  - [ ] Implement "Add shift" button for split shifts (lunch+dinner)
  - [ ] Implement "Copy to days" modal/popover
  - [ ] Create SpecialHoursEditor component for holidays
  - [ ] Add overnight hours visual indicator
  - [ ] Implement timezone display from Step 1 data
  - [ ] Wire up form state persistence to localStorage

- [ ] Validation & UX (AC: 3,4,8)
  - [ ] Add Zod schema for operating hours validation
  - [ ] Validate no overlapping time ranges within a day
  - [ ] Validate at least one day has operating hours (not all closed)
  - [ ] Show clear error messages for invalid configurations
  - [ ] Disable "Next" button until valid configuration exists

- [ ] Testing (AC: all)
  - [ ] Unit tests: time range validation, overlap detection, overnight hours
  - [ ] Unit tests: DayScheduleEditor, TimeRangePicker components
  - [ ] Integration tests: operating hours API endpoint
  - [ ] Test: copy hours to multiple days functionality
  - [ ] Test: special hours override behavior

## Dev Notes

### Data Model

The Restaurant model already has `operatingHours Json` field. The structure should be:

```typescript
// In packages/shared-types/src/restaurant.ts

interface TimeRange {
  open: string;  // "09:00" - 24h format
  close: string; // "22:00" - 24h format
}

interface DaySchedule {
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday, 6 = Saturday
  isClosed: boolean;
  timeRanges: TimeRange[]; // Multiple ranges for split shifts
}

interface SpecialHours {
  date: string;      // ISO date "2025-12-25"
  name?: string;     // "Christmas Day"
  isClosed: boolean;
  timeRanges?: TimeRange[]; // Custom hours if not closed
}

interface OperatingHours {
  weeklySchedule: DaySchedule[]; // 7 days
  specialHours: SpecialHours[];  // Holiday overrides
  timezone: string;              // From Step 1
}
```

### Validation Rules

```typescript
const operatingHoursSchema = z.object({
  weeklySchedule: z.array(z.object({
    dayOfWeek: z.number().min(0).max(6),
    isClosed: z.boolean(),
    timeRanges: z.array(z.object({
      open: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format'),
      close: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format'),
    })).optional(),
  })).length(7),
  specialHours: z.array(z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
    name: z.string().max(100).optional(),
    isClosed: z.boolean(),
    timeRanges: z.array(z.object({
      open: z.string(),
      close: z.string(),
    })).optional(),
  })).optional().default([]),
}).refine(
  (data) => data.weeklySchedule.some(day => !day.isClosed),
  { message: 'At least one day must have operating hours' }
);
```

### Time Range Overlap Detection

```typescript
function doTimeRangesOverlap(range1: TimeRange, range2: TimeRange): boolean {
  const toMinutes = (time: string) => {
    const [hours, mins] = time.split(':').map(Number);
    return hours * 60 + mins;
  };
  
  const start1 = toMinutes(range1.open);
  const end1 = toMinutes(range1.close);
  const start2 = toMinutes(range2.open);
  const end2 = toMinutes(range2.close);
  
  // Handle overnight hours (close < open)
  // This requires special logic - treat as two ranges
  
  return !(end1 <= start2 || end2 <= start1);
}
```

### Overnight Hours Handling

When `close` time is earlier than `open` time (e.g., 22:00 - 02:00):
- Display "Overnight" badge/indicator
- For availability calculation, treat as spanning to next day
- Store as-is, let availability service handle the logic

### UI Components Structure

```
apps/web/
├── components/admin/
│   ├── onboarding/
│   │   ├── OperatingHoursStep.tsx     # Step 2 main component
│   │   ├── DayScheduleEditor.tsx      # Single day editor
│   │   ├── TimeRangePicker.tsx        # Start/end time picker
│   │   ├── TimeSlotInput.tsx          # Single time input (15-min intervals)
│   │   ├── CopyHoursModal.tsx         # Copy to other days modal
│   │   ├── SpecialHoursEditor.tsx     # Holiday hours editor
│   │   ├── SpecialHoursRow.tsx        # Single special date row
│   │   └── OvernightIndicator.tsx     # Overnight hours badge
```

### Time Picker Implementation

Use shadcn/ui Select or custom dropdown with 15-minute intervals:

```typescript
const TIME_OPTIONS = Array.from({ length: 96 }, (_, i) => {
  const hours = Math.floor(i / 4).toString().padStart(2, '0');
  const mins = ((i % 4) * 15).toString().padStart(2, '0');
  return `${hours}:${mins}`;
}); // ["00:00", "00:15", "00:30", ... "23:45"]
```

### API Endpoint

```typescript
// PUT /api/v1/admin/restaurants/drafts/:id/operating-hours
interface UpdateOperatingHoursDto {
  weeklySchedule: DaySchedule[];
  specialHours?: SpecialHours[];
}

// Response includes updated restaurant with operatingHours
```

### Previous Story Learnings (8-3)

From Story 8-3 (Basic Info):
- OnboardingWizard container manages step state and navigation
- Form state persisted to localStorage with SSR safety check
- Use react-hook-form + Zod for validation
- StepIndicator component shows progress (reuse)
- Unsaved changes warning on navigation away
- API routes at `apps/web/app/api/admin/restaurants/drafts/[id]/`
- Error boundary wraps wizard for graceful error handling

### Integration with Availability Service

Operating hours are used by the Availability Service (Story 4.1, 4.2) to:
- Calculate available time slots
- Determine if restaurant is open at a given time
- Handle special hours/holidays

The `operatingHours` JSON structure must be consistent with what the Availability Service expects.

### Common Patterns to Avoid

From retros and code reviews:
- ❌ Don't use 12-hour time format in storage (always 24h)
- ❌ Don't store times without timezone context
- ❌ Don't allow overlapping time ranges
- ❌ Don't forget to handle Sunday (dayOfWeek: 0)
- ✅ Validate on both client and server
- ✅ Show preview of configured hours
- ✅ Allow quick "typical" presets (e.g., "Standard Restaurant Hours")

### References

- **Epic Context**: [Source: docs/epics.md#Story-8.4] - Story definition and AC
- **Previous Story**: [Source: docs/sprint-artifacts/8-3-restaurant-onboarding-wizard-basic-info.md] - Wizard patterns
- **Database Schema**: [Source: packages/db-schema/prisma/schema.prisma] - Restaurant.operatingHours
- **Architecture**: [Source: docs/architecture.md] - API patterns, service structure
- **Availability Logic**: [Source: apps/services/availability/] - How hours are consumed

## Dev Agent Record

### Context Reference

- Story 8.3 onboarding wizard patterns and components
- Restaurant model operatingHours JSON field structure
- Availability Service slot calculation algorithm

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List

