---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]
inputDocuments:
  - docs/sprint-artifacts/bmad_production_grade_restaurant_reservation_system_prd_english.md
  - docs/analysis/product-brief-restaurant-reservation-2025-12-04.md
workflowType: 'ux-design'
lastStep: 14
project_name: 'restaurant-reservation'
user_name: 'arda'
date: '2025-12-04'
status: complete
---

# UX Design Specification: restaurant-reservation

**Author:** arda
**Date:** 2025-12-04
**Status:** ✅ Complete

---

## Executive Summary

### Project Vision

A production-grade restaurant reservation platform designed to make dining discovery and booking effortless for customers while providing restaurant staff with powerful, real-time operational tools. The platform prioritizes human-friendly UX across three distinct interfaces: customer-facing booking, restaurant staff dashboard, and admin operations.

### Target Users

**Primary: Customers (Diners)**

- Goal: Discover restaurants and book tables quickly
- Context: Mobile-first, often booking on-the-go or during planning
- Needs: Fast search, clear availability, simple booking, easy management

**Secondary: Restaurant Staff/Hosts**

- Goal: Manage floor efficiently, reduce no-shows, maximize covers
- Context: Desktop or tablet at host stand, fast-paced environment
- Needs: At-a-glance status, quick actions, real-time updates

**Tertiary: Admins/Operators**

- Goal: Onboard restaurants, monitor health, analyze performance
- Context: Desktop, analytical workflows
- Needs: Bulk operations, detailed analytics, system visibility

### Key Design Challenges

1. **Complex Booking Flow** — Multi-step selection (restaurant → date → time → party → slot → confirm) must feel effortless
2. **Real-time State Management** — Live availability updates without confusing users or creating race conditions
3. **Three Distinct Interfaces** — Customer booking, restaurant dashboard, and admin portal require different UX approaches
4. **Mobile-First Constraints** — Map interactions, pickers, and forms must work flawlessly on small screens
5. **Information Density** — Restaurant dashboard must balance comprehensiveness with clarity

### Design Opportunities

1. **Smart Discovery** — Context-aware search and recommendations based on preferences and history
2. **Visual Table Selection** — Allow diners to see and choose their actual table position
3. **Real-time Host Experience** — Live-updating dashboard with zero refresh required
4. **Frictionless Guest Booking** — Complete booking without account, with gentle signup prompts
5. **Proactive Communication** — Smart notifications that anticipate user needs

---

## Core User Experience

### Defining Experience

**Diner Core Loop:** Search → Discover → Book → Confirm → Enjoy → Return
**Host Core Loop:** View → Manage → Seat → Update → Optimize

The defining experience for diners is **"Search to Confirmed Booking in under 60 seconds"** — the moment a user decides to dine out, they should have a confirmed table before the impulse fades.

For hosts, the defining experience is **"Glance and Know"** — understanding floor status, upcoming arrivals, and waitlist position in a single glance.

### Platform Strategy

- **Primary:** Responsive web application (mobile-first)
- **Diner Interface:** Touch-optimized for mobile, works on desktop
- **Host Interface:** Tablet-optimized for host stand, desktop-ready
- **Admin Interface:** Desktop-first for complex workflows
- **Future-ready:** API-first architecture for native apps

### Effortless Interactions

1. **Smart Discovery** — Location-aware defaults, preference memory, "just knows" what you want
2. **Visual Slot Selection** — Tap-to-select time grid, no form filling, instant availability feedback
3. **Minimal Checkout** — Guest booking with 3 fields max, optional account creation post-booking
4. **Live Position Updates** — Waitlist position and ETA update automatically, no refresh needed
5. **Drag-Drop Seating** — Visual table management with intuitive touch interactions

### Critical Success Moments

1. **First Search Results** — Must feel instant and relevant (< 200ms perceived)
2. **Slot Availability** — Real-time accuracy without slots "disappearing" mid-selection
3. **Booking Confirmation** — Immediate confirmation with calendar invite sent within seconds
4. **Guest Arrival** — Host finds reservation instantly, guest feels recognized
5. **Dashboard First Load** — Host sees everything needed without scrolling or clicking

### Experience Principles

1. **Speed First** — Every interaction optimized for completion speed
2. **Visual Clarity** — Information communicated visually before text
3. **Progressive Disclosure** — Complexity available but never required
4. **Graceful Real-time** — Live updates that inform, never confuse
5. **Mobile-Native Feel** — Web interactions that feel app-like

---

## Desired Emotional Response

### Primary Emotional Goals

**Diner Emotions:**

- **Discovery:** Excited and curious — "I can't wait to try this place!"
- **Booking:** Confident and decisive — "This is the one, let's do it"
- **Confirmation:** Relieved and assured — "All set, they've got me covered"
- **Arrival:** Anticipated and welcomed — "They know I'm coming"

**Host Emotions:**

- **Dashboard:** In control and informed — "I see everything at a glance"
- **Operations:** Empowered and efficient — "The system helps me succeed"
- **End of shift:** Accomplished and aware — "Great service, I can see results"

### Emotional Journey Mapping

**Diner:** Curious → Hopeful → Decisive → Relieved → Excited
**Host:** Ready → Oriented → Confident → Efficient → Satisfied

Key emotional transitions should feel natural and supported by the interface.

### Micro-Emotions

1. **Confidence over Confusion** — Clear visual hierarchy, obvious next steps
2. **Trust over Skepticism** — Instant confirmations, transparent real-time status
3. **Delight over Boredom** — Micro-animations, thoughtful details, celebration moments
4. **Accomplishment over Frustration** — Fast completions, minimal friction
5. **Control over Overwhelm** — Progressive disclosure, clean focused layouts

### Design Implications

- Rich imagery and vibrant photos to spark excitement during discovery
- Real-time availability indicators to build confidence
- Clear confirmation states with visual celebrations (checkmarks, animations)
- Consistent patterns and reliable updates to build trust
- Dashboard designed to reveal information progressively, not overwhelm
- Subtle animations on key moments (booking confirm, status changes)

### Emotional Design Principles

1. **Celebrate Success** — Every completed action deserves acknowledgment
2. **Prevent Anxiety** — Hold slots, show progress, confirm everything
3. **Build Trust Through Consistency** — Same patterns, predictable behavior
4. **Delight in Details** — Micro-interactions that show care
5. **Support, Don't Blame** — Errors feel helpful, not punishing

---

## UX Pattern Analysis & Inspiration

### Inspiring Products Analysis

**Direct Competitors:**

- **OpenTable:** Simple, trusted booking flow with prominent "Book a Table" CTA
- **Resy:** Premium visual aesthetic, editorial curation, photo-first discovery
- **Yelp:** Strong review/photo ecosystem, excellent map integration
- **TheFork:** Clear value proposition (discounts) visible in every interaction

**Adjacent Category Inspirations:**

- **Uber:** Real-time updates, map visualization, anxiety-reducing ETA
- **Airbnb:** Photo-first cards, natural-feeling filters, browsing over searching
- **Spotify:** Personalized recommendations that make users feel known
- **Apple Calendar:** Date/time picker simplicity, clean confirmations
- **Stripe:** Dashboard clarity, progressive disclosure of complex data

### Transferable UX Patterns

**Navigation:**

- Bottom tab bar for primary sections (Search / Saved / Bookings / Profile)
- Search-first homepage with location awareness
- Timeline view for host reservation management

**Interactions:**

- Visual tap-to-select time grids (not dropdowns)
- Pull-to-refresh for real-time dashboard updates
- Drag-to-reorder for waitlist prioritization
- Swipe gestures for quick filtering

**Visual:**

- Photo-first restaurant cards with overlay information
- Status pills with semantic colors (green=confirmed, amber=pending)
- Micro-animations for celebration moments (booking confirmed)
- Glanceable metrics cards for dashboard summaries

### Anti-Patterns to Avoid

1. **Dropdown time selection** → Use visual time grids instead
2. **Forced account creation** → Guest checkout with post-booking signup prompts
3. **Hidden confirmations** → Immediate multi-channel confirmation (visual + email + SMS)
4. **Stale dashboard data** → Real-time updates with visible freshness indicators
5. **Filter overload** → Progressive disclosure with "More filters" option
6. **Generic errors** → Specific messages with clear recovery paths

### Design Inspiration Strategy

**Adopt:** Photo-first cards, visual time grids, real-time updates, status badges
**Adapt:** Premium aesthetics made accessible, simplicity with added delight
**Avoid:** Information overload, dated visuals, complex onboarding

---

## Design System Foundation

### Design System Choice

**Selected:** shadcn/ui + Tailwind CSS + Radix UI

A themeable, component-based design system that provides:

- Accessible primitives from Radix UI
- Beautiful, customizable components from shadcn/ui
- Utility-first styling with Tailwind CSS
- Full code ownership (copy, don't install)

### Rationale for Selection

1. **Accessibility First:** Radix UI primitives handle complex accessibility patterns (modals, dropdowns, date pickers) correctly
2. **Speed + Control:** Pre-built components accelerate development while allowing full customization
3. **Mobile-First:** Tailwind's responsive utilities support our mobile-first strategy
4. **No Vendor Lock-in:** Components are copied into codebase, not installed as dependencies
5. **Modern Stack Alignment:** Perfect fit with React + TypeScript + Next.js/Vite

### Implementation Approach

**Component Layers:**

1. **Primitives:** Radix UI for unstyled, accessible base components
2. **UI Library:** shadcn/ui components customized with project tokens
3. **Domain Components:** Restaurant-specific components built on top
4. **Page Layouts:** Complete screens combining domain components

**Shared Infrastructure:**

- Design tokens in Tailwind config (colors, spacing, typography)
- CSS variables for runtime theming
- Lucide icons for consistent iconography
- Framer Motion / CSS for animations

### Customization Strategy

**Theme Variants:**

- **Consumer Theme:** Warm, inviting, photo-forward for diner booking experience
- **Dashboard Theme:** Clean, efficient, information-dense for host operations
- **Admin Theme:** Neutral, systematic for operational workflows

**Shared Tokens:**

- Typography: System font stack with clear hierarchy
- Colors: Brand palette with semantic status colors
- Spacing: 4px base grid system
- Radii: Consistent corner rounding
- Shadows: Elevation system for depth

---

## Defining User Experience

### The Defining Moment

**Diner:** "See a slot, tap it, you're booked"
The core experience is the fluid motion from seeing available times to having a confirmed reservation. It should feel like one step, not a form-filling exercise.

**Host:** "Glance, know, act"
The core experience is immediately understanding floor status and taking action with zero friction.

### User Mental Model

**Diners expect:**

- Call or multi-step online process
- Uncertainty about availability
- Form filling with redundant information

**Our approach:**

- Make booking feel like one fluid step
- Show availability visually (certainty before committing)
- Minimal information capture with smart defaults

**Hosts expect:**

- Multiple information sources
- Manual tracking and mental load
- Periodic checking and refreshing

**Our approach:**

- Single unified view with everything needed
- Automatic updates, zero refresh
- One-tap actions for all common tasks

### Success Criteria

**Diner Booking:**

- Time to book: < 60 seconds from search to confirmed
- Maximum taps: ≤ 5 from restaurant to confirmation
- Slot selection: Tap-to-select with instant visual feedback
- Confirmation: Immediate multi-channel confirmation
- Anxiety prevention: Slot held during checkout

**Host Dashboard:**

- First glance comprehension: < 3 seconds
- Action speed: One-tap for all common operations
- Refresh requirement: Zero (real-time push updates)
- Context: Never lose current state

### Experience Mechanics

**Diner Booking Flow:**

1. Initiation: Tap "Book" on restaurant card
2. Selection: Tap time slot in visual grid, adjust party size
3. Confirmation: Name + Phone + Email (3 fields max), tap Confirm
4. Completion: Celebration animation, confirmation card, calendar invite

**Host Dashboard Loop:**

1. Load: Default to NOW view with upcoming reservations and table map
2. Glance: Color-coded status, alerts for attention items, key metrics
3. Act: Tap for quick actions, swipe to confirm, drag to seat
4. Update: Real-time push, toast notifications, smooth animations

### Novel UX Patterns

**Slot Holding:** When user begins checkout, slot is held for 3 minutes with visible countdown, preventing "stolen" reservations and reducing anxiety.

**Visual Table Assignment:** Drag guest cards onto floor plan to seat, with automatic status updates and conflict prevention.

**Unified Timeline:** Host sees all reservations in timeline format with visual density indicators for busy periods.

---

## Visual Foundation

### Color System

**Brand Colors:**

```css
--brand-primary: #e85d04; /* Warm orange - energy, appetite */
--brand-secondary: #370617; /* Deep burgundy - premium, dining */
--brand-accent: #f48c06; /* Bright amber - highlights, CTAs */
```

**Semantic Colors:**

```css
--success: #10b981; /* Green - confirmed, available */
--warning: #f59e0b; /* Amber - pending, attention */
--error: #ef4444; /* Red - cancelled, unavailable */
--info: #3b82f6; /* Blue - informational */
```

**Neutral Palette:**

```css
--gray-50: #fafafa; /* Backgrounds */
--gray-100: #f4f4f5; /* Cards, elevated surfaces */
--gray-200: #e4e4e7; /* Borders, dividers */
--gray-500: #71717a; /* Secondary text */
--gray-900: #18181b; /* Primary text */
```

**Theme Variants:**

| Theme         | Background           | Accent           | Mood                 |
| ------------- | -------------------- | ---------------- | -------------------- |
| **Consumer**  | Warm white (#FFFBF5) | Orange (#E85D04) | Inviting, appetizing |
| **Dashboard** | Cool gray (#F8FAFC)  | Teal (#0D9488)   | Professional, clear  |
| **Admin**     | Neutral (#F4F4F5)    | Indigo (#4F46E5) | Systematic, focused  |

### Typography

**Font Stack:**

```css
--font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
--font-display: 'DM Sans', var(--font-sans); /* Headlines */
--font-mono: 'JetBrains Mono', monospace; /* Data, codes */
```

**Type Scale:**
| Level | Size | Weight | Line Height | Usage |
|-------|------|--------|-------------|-------|
| Display | 36px | 700 | 1.1 | Hero headlines |
| H1 | 30px | 600 | 1.2 | Page titles |
| H2 | 24px | 600 | 1.25 | Section headers |
| H3 | 20px | 500 | 1.3 | Card titles |
| Body | 16px | 400 | 1.5 | Main content |
| Small | 14px | 400 | 1.4 | Secondary text |
| Caption | 12px | 500 | 1.3 | Labels, metadata |

### Spacing System

**Base Unit:** 4px

| Token      | Value | Usage                     |
| ---------- | ----- | ------------------------- |
| `space-1`  | 4px   | Tight inline spacing      |
| `space-2`  | 8px   | Icon gaps, compact lists  |
| `space-3`  | 12px  | Button padding, card gaps |
| `space-4`  | 16px  | Standard padding          |
| `space-6`  | 24px  | Section spacing           |
| `space-8`  | 32px  | Large section gaps        |
| `space-12` | 48px  | Page margins              |

### Border Radius

```css
--radius-sm: 4px; /* Buttons, inputs */
--radius-md: 8px; /* Cards, modals */
--radius-lg: 12px; /* Large cards, images */
--radius-full: 9999px; /* Pills, avatars */
```

### Shadows & Elevation

```css
--shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05);
--shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
--shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
--shadow-xl: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
```

---

## User Journeys

### Journey 1: Diner Booking Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│ DISCOVER                                                             │
│ ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐            │
│ │  Home   │───▶│ Search  │───▶│ Results │───▶│ Detail  │            │
│ │  Page   │    │  Input  │    │  List   │    │  Page   │            │
│ └─────────┘    └─────────┘    └─────────┘    └─────────┘            │
│     │                              │              │                  │
│     └──── Location detected ───────┘              │                  │
│                                                   ▼                  │
├─────────────────────────────────────────────────────────────────────┤
│ BOOK                                                                 │
│ ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐            │
│ │  Slot   │───▶│ Party   │───▶│ Guest   │───▶│ Review  │            │
│ │  Grid   │    │  Size   │    │  Info   │    │ Confirm │            │
│ └─────────┘    └─────────┘    └─────────┘    └─────────┘            │
│     │                                              │                 │
│     └──── Slot held (3 min countdown) ─────────────┘                 │
│                                                   ▼                  │
├─────────────────────────────────────────────────────────────────────┤
│ CONFIRM                                                              │
│ ┌─────────┐    ┌─────────┐    ┌─────────┐                           │
│ │ Success │───▶│Calendar │───▶│  Email  │                           │
│ │Animation│    │  Add    │    │   SMS   │                           │
│ └─────────┘    └─────────┘    └─────────┘                           │
└─────────────────────────────────────────────────────────────────────┘
```

**Key Screens:**

1. **Home:** Search bar prominent, nearby restaurants, recent bookings
2. **Search Results:** Photo cards, filters, map toggle
3. **Restaurant Detail:** Photos, hours, menu, reviews, "Book Now" CTA
4. **Slot Selection:** Visual time grid, party size picker
5. **Guest Info:** 3 fields (name, phone, email), special requests
6. **Confirmation:** Celebration animation, booking details, next steps

### Journey 2: Host Dashboard Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│ OVERVIEW                                                             │
│ ┌──────────────────────────────────────────────────────────────┐    │
│ │  NOW VIEW                                                     │    │
│ │  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐                 │    │
│ │  │Covers  │ │Pending │ │Waitlist│ │No-shows│                 │    │
│ │  │  42    │ │   3    │ │   5    │ │   1    │                 │    │
│ │  └────────┘ └────────┘ └────────┘ └────────┘                 │    │
│ └──────────────────────────────────────────────────────────────┘    │
├─────────────────────────────────────────────────────────────────────┤
│ FLOOR MAP + TIMELINE                                                 │
│ ┌─────────────────────┐ ┌─────────────────────────────────────┐     │
│ │    FLOOR MAP        │ │     UPCOMING (next 2 hrs)          │     │
│ │  ┌──┐ ┌──┐ ┌──┐    │ │  7:00 ████████████                  │     │
│ │  │T1│ │T2│ │T3│    │ │  7:30 ██████                        │     │
│ │  └──┘ └──┘ └──┘    │ │  8:00 ████████████████████          │     │
│ │  ┌────┐  ┌────┐    │ │  8:30 ████████                      │     │
│ │  │ T4 │  │ T5 │    │ │                                      │     │
│ │  └────┘  └────┘    │ │                                      │     │
│ └─────────────────────┘ └─────────────────────────────────────┘     │
├─────────────────────────────────────────────────────────────────────┤
│ RESERVATION LIST                                                     │
│ ┌─────────────────────────────────────────────────────────────┐     │
│ │ 🟢 Smith, party of 4 @ 7:00pm - T3          [Seat] [Edit]   │     │
│ │ 🟡 Johnson, party of 2 @ 7:30pm - Pending    [Confirm] [X]  │     │
│ │ 🟢 Williams, party of 6 @ 8:00pm - T4+T5    [Seat] [Edit]   │     │
│ └─────────────────────────────────────────────────────────────┘     │
└─────────────────────────────────────────────────────────────────────┘
```

**Key Screens:**

1. **NOW View:** At-a-glance metrics, alerts, action items
2. **Floor Map:** Visual table status, drag-to-seat
3. **Timeline:** Hour-by-hour density, upcoming reservations
4. **Reservation Detail:** Guest info, history, notes, quick actions
5. **Waitlist:** Position management, SMS notifications

### Journey 3: Admin Operations Flow

```
ONBOARDING ─────▶ MONITORING ─────▶ ANALYTICS
    │                  │                │
    ▼                  ▼                ▼
┌────────┐       ┌────────┐       ┌────────┐
│  Add   │       │ System │       │ Reports│
│  Rest. │       │ Health │       │ Dash   │
└────────┘       └────────┘       └────────┘
    │                  │                │
    ▼                  ▼                ▼
┌────────┐       ┌────────┐       ┌────────┐
│ Tables │       │ Alerts │       │ Export │
│  Setup │       │  Feed  │       │  Data  │
└────────┘       └────────┘       └────────┘
```

---

## Component Strategy

### Core Components (shadcn/ui base)

| Component | Usage                               | Customization               |
| --------- | ----------------------------------- | --------------------------- |
| `Button`  | All CTAs, actions                   | Brand colors, size variants |
| `Card`    | Restaurant cards, reservation cards | Photo slots, overlay styles |
| `Dialog`  | Booking modal, confirmations        | Slide-up on mobile          |
| `Input`   | Search, forms                       | Floating labels, validation |
| `Select`  | Party size, filters                 | Visual picker alternative   |
| `Tabs`    | Dashboard sections                  | Underline style             |
| `Toast`   | Notifications                       | Slide from bottom           |

### Domain Components (Custom)

| Component          | Purpose             | Key Features                                     |
| ------------------ | ------------------- | ------------------------------------------------ |
| `RestaurantCard`   | Discovery display   | Photo, rating, cuisine, availability badge       |
| `SlotGrid`         | Time selection      | Horizontal scroll, tap-to-select, hold indicator |
| `PartyPicker`      | Guest count         | +/- buttons, quick presets (2, 4, 6)             |
| `TableMap`         | Floor visualization | SVG-based, drag-drop, status colors              |
| `ReservationRow`   | List item           | Swipe actions, status pill, quick buttons        |
| `MetricCard`       | Dashboard stats     | Number, label, trend indicator                   |
| `TimelineBar`      | Density view        | Hour segments, color intensity                   |
| `ConfirmationCard` | Booking success     | Confetti animation, share, calendar              |

### Component Variants by Theme

| Component | Consumer              | Dashboard          | Admin               |
| --------- | --------------------- | ------------------ | ------------------- |
| Card      | Rounded, shadow, warm | Flat, border, cool | Minimal, structured |
| Button    | Gradient, bold        | Solid, compact     | Outline, functional |
| Colors    | Warm oranges          | Cool teals         | Neutral indigos     |

---

## Interaction Patterns

### Touch Gestures

| Gesture     | Action                       | Context                     |
| ----------- | ---------------------------- | --------------------------- |
| Tap         | Select, open                 | Primary interaction         |
| Long press  | Context menu                 | Table actions, reservations |
| Swipe left  | Quick action (cancel/delete) | List items                  |
| Swipe right | Quick action (confirm/seat)  | List items                  |
| Pull down   | Refresh                      | Dashboard, lists            |
| Drag        | Reorder, assign              | Waitlist, table map         |
| Pinch       | Zoom                         | Floor map, photos           |

### Feedback Patterns

| Action           | Feedback                            |
| ---------------- | ----------------------------------- |
| Tap button       | Scale animation (0.95), color shift |
| Select slot      | Instant highlight, haptic pulse     |
| Submit form      | Button loading state, progress      |
| Success          | Confetti/checkmark animation, toast |
| Error            | Shake animation, inline message     |
| Real-time update | Smooth fade transition, badge pulse |

### Loading States

| Context       | Pattern                               |
| ------------- | ------------------------------------- |
| Page load     | Skeleton screens matching layout      |
| Button action | Spinner inside button, disabled state |
| List load     | Progressive reveal, staggered fade    |
| Real-time     | No loader, smooth data swap           |

### Empty States

| Screen         | Message                    | Action                   |
| -------------- | -------------------------- | ------------------------ |
| Search results | "No restaurants found"     | Adjust filters CTA       |
| Bookings       | "No upcoming reservations" | Discover restaurants CTA |
| Waitlist       | "Waitlist is empty"        | No action needed         |
| Dashboard      | "No reservations today"    | Add manual booking CTA   |

---

## Responsive Design

### Breakpoints

```css
--breakpoint-sm: 640px; /* Mobile landscape */
--breakpoint-md: 768px; /* Tablet */
--breakpoint-lg: 1024px; /* Desktop */
--breakpoint-xl: 1280px; /* Large desktop */
```

### Layout Adaptations

| Screen     | Mobile (< 768px) | Tablet (768-1024px) | Desktop (> 1024px)  |
| ---------- | ---------------- | ------------------- | ------------------- |
| Navigation | Bottom tab bar   | Bottom tab bar      | Side navigation     |
| Search     | Full width       | Full width          | Centered, max 600px |
| Results    | Single column    | 2 columns           | 3-4 columns         |
| Detail     | Full screen      | Slide-over          | Modal               |
| Dashboard  | Stacked sections | 2-column grid       | 3-column grid       |
| Table map  | Full width       | Side panel          | Split view          |

### Touch Targets

- Minimum: 44x44px (Apple HIG)
- Recommended: 48x48px for primary actions
- Spacing between targets: Minimum 8px

---

## Accessibility

### WCAG AA Compliance

**Color Contrast:**

- Text on background: Minimum 4.5:1
- Large text (18px+): Minimum 3:1
- UI components: Minimum 3:1

**Focus Management:**

- Visible focus indicators (2px ring, offset)
- Logical tab order
- Skip links for main content
- Focus trap in modals

**Screen Reader Support:**

- Semantic HTML (nav, main, article)
- ARIA labels for interactive elements
- Live regions for real-time updates
- Alt text for all images

### Keyboard Navigation

| Key         | Action                     |
| ----------- | -------------------------- |
| Tab         | Move focus forward         |
| Shift+Tab   | Move focus backward        |
| Enter/Space | Activate button/link       |
| Escape      | Close modal/menu           |
| Arrow keys  | Navigate within components |

### Motion Preferences

```css
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

### Form Accessibility

- Labels associated with inputs
- Error messages linked to fields
- Required field indicators
- Clear validation feedback
- Autofill support

---

## Animation Guidelines

### Timing Functions

```css
--ease-out: cubic-bezier(0.16, 1, 0.3, 1); /* Decelerate */
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1); /* Smooth */
--spring: cubic-bezier(0.34, 1.56, 0.64, 1); /* Bouncy */
```

### Duration Standards

| Type   | Duration  | Use Case                 |
| ------ | --------- | ------------------------ |
| Micro  | 100-150ms | Button feedback, hovers  |
| Short  | 200-300ms | Modals, transitions      |
| Medium | 300-500ms | Page transitions         |
| Long   | 500-800ms | Celebrations, onboarding |

### Key Animations

| Animation     | Trigger    | Effect                          |
| ------------- | ---------- | ------------------------------- |
| Button press  | On click   | Scale to 0.95, color shift      |
| Card hover    | On hover   | Slight lift, shadow increase    |
| Modal open    | On trigger | Fade + slide up                 |
| Slot select   | On tap     | Background color fill           |
| Confirmation  | On success | Confetti burst + checkmark      |
| Toast         | On event   | Slide from bottom, auto-dismiss |
| Status change | On update  | Smooth color transition         |

---

## Implementation Notes

### Performance Targets

| Metric                   | Target  |
| ------------------------ | ------- |
| First Contentful Paint   | < 1.5s  |
| Largest Contentful Paint | < 2.5s  |
| Time to Interactive      | < 3.5s  |
| Cumulative Layout Shift  | < 0.1   |
| First Input Delay        | < 100ms |

### Image Strategy

- Restaurant photos: WebP with JPEG fallback
- Lazy loading for below-fold images
- Responsive images with srcset
- Placeholder blur-up technique
- CDN with edge caching

### Real-time Implementation

- WebSocket for dashboard updates
- Optimistic UI for user actions
- Conflict resolution for simultaneous edits
- Graceful degradation if connection lost

---

## Next Steps

### For Designers

1. Create high-fidelity mockups in Figma
2. Build component library matching this spec
3. Design all responsive breakpoints
4. Create animation prototypes

### For Developers

1. Set up shadcn/ui + Tailwind CSS
2. Implement design tokens in config
3. Build core component variants
4. Create Storybook documentation

### For QA

1. Define accessibility test checklist
2. Create responsive testing matrix
3. Establish performance benchmarks
4. Plan usability testing sessions

---

_Document generated via BMAD UX Design workflow_
_Version: 1.0 | Status: Complete_
