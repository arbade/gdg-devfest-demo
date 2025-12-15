# 🍽️ Restaurant Reservation Platform - GDG Devfest Demo

A production-grade, cloud-native restaurant reservation platform built using the **BMAD Method** - an AI-powered software development methodology that transforms how we build software with AI agents.

[![Built with BMAD Method](https://img.shields.io/badge/Built%20with-BMAD%20Method%20v6-blue)](https://github.com/bmad-code-org/BMAD-METHOD)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10.0-red)](https://nestjs.com/)
[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org/)
[![Progress](https://img.shields.io/badge/Stories-73%2F85%20Complete-green)](docs/sprint-artifacts/sprint-status.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## ✨ Platform Features

### For Diners 🍴
- **Restaurant Discovery** - Search, filter by cuisine/location/rating, map-based exploration
- **Real-time Availability** - See available time slots with live updates
- **60-Second Booking** - Quick reservation flow with slot holding
- **Multi-channel Notifications** - Email, SMS confirmations and reminders
- **Reservation Management** - Edit, cancel, view history

### For Restaurant Staff 👨‍🍳
- **Live Dashboard** - Real-time reservation overview
- **Visual Floor Map** - Drag-and-drop table management
- **Waitlist Management** - Handle walk-ins efficiently
- **Guest Seating** - One-click status updates

### For Platform Admins 🔧
- **Restaurant Onboarding** - Multi-step wizard for new restaurants
- **Staff Management** - Role-based access control
- **Analytics Dashboard** - Booking trends, no-show rates, peak hours

---

## 📖 Table of Contents

<details open>
<summary><strong>Overview</strong></summary>

- [✨ Platform Features](#-platform-features)
- [🤖 About BMAD Method](#-about-bmad-method)
  - [The Core Concept](#the-core-concept)
  - [AI Agents](#ai-agents)
  - [Why BMAD Works](#why-bmad-works)

</details>

<details open>
<summary><strong>Project Journey</strong></summary>

- [🏗️ How This Project Was Built](#️-how-this-project-was-built)
  - [Phase 0: Discovery (Skipped)](#phase-0-discovery-skipped)
  - [Phase 1: Planning](#phase-1-planning)
  - [Phase 2: Solutioning](#phase-2-solutioning)
  - [Phase 3: Implementation](#phase-3-implementation)
  - [Current Progress](#current-progress)

</details>

<details open>
<summary><strong>Development Process</strong></summary>

- [🔄 Development Cycle with BMAD](#-development-cycle-with-bmad)
  - [Real Example: Story 8-3](#real-example-story-8-3)
  - [Epic Retrospectives](#epic-retrospectives)
- [📚 Project Documentation](#-project-documentation)
  - [Key Documents](#key-documents)

</details>

<details open>
<summary><strong>Getting Started</strong></summary>

- [🚀 Quick Start](#-quick-start)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Service Ports](#service-ports)
  - [Management UIs](#management-uis)
- [📁 Project Structure](#-project-structure)

</details>

<details>
<summary><strong>Technical Reference</strong></summary>

- [🛠️ Tech Stack](#️-tech-stack)
  - [Frontend](#frontend)
  - [Backend](#backend)
  - [Infrastructure](#infrastructure)
- [📜 Available Scripts](#-available-scripts)
- [🎯 BMAD Commands Reference](#-bmad-commands-reference)

</details>

<details>
<summary><strong>Support & Contributing</strong></summary>

- [🔧 Troubleshooting](#-troubleshooting)
- [🤝 Contributing](#-contributing)
  - [Development Workflow](#development-workflow)
  - [Code Standards](#code-standards)
  - [Branching Strategy](#branching-strategy)
- [📊 Project Metrics](#-project-metrics)
- [🙏 Acknowledgments](#-acknowledgments)
- [📄 License](#-license)

</details>

---

## 🤖 About BMAD Method

**BMAD Method** (BMM) is an AI-powered software development methodology that uses specialized AI agents to guide you through the entire software lifecycle - from ideation to production code.

### The Core Concept

Instead of writing code directly with AI, BMAD follows a structured approach:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         BMAD METHOD PHASES                               │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Phase 0          Phase 1          Phase 2          Phase 3              │
│  DISCOVERY        PLANNING         SOLUTIONING      IMPLEMENTATION       │
│  (Optional)       (Required)       (Required)       (Required)           │
│                                                                          │
│  ┌─────────┐     ┌─────────┐      ┌─────────────┐  ┌─────────────────┐  │
│  │Brainstorm│ →  │   PRD   │  →   │Architecture │→ │ Story → Code    │  │
│  │Research  │     │   UX    │      │   Epics     │  │ Review → Done   │  │
│  │Brief     │     │         │      │   Stories   │  │                 │  │
│  └─────────┘     └─────────┘      └─────────────┘  └─────────────────┘  │
│                                                                          │
│     Analyst         PM              Architect          SM + DEV          │
│     Agent          Agent             Agent             Agents            │
│                   UX Agent                                               │
└─────────────────────────────────────────────────────────────────────────┘
```

### AI Agents

Each phase uses specialized AI agents with distinct personas and expertise:

| Agent | Role | What They Create |
|-------|------|-----------------|
| **Analyst** | Discovery & Research | Product briefs, market research, brainstorming |
| **PM (John)** | Product Manager | PRD, requirements, epics & stories |
| **UX Designer (Sally)** | User Experience | UX specifications, wireframes, design systems |
| **Architect (Winston)** | Technical Design | Architecture docs, ADRs, tech decisions |
| **SM (Bob)** | Scrum Master | Story drafts, sprint planning, retrospectives |
| **DEV (Amelia)** | Developer | Implementation, tests, code reviews |
| **TEA (Murat)** | Test Architect | Test design, E2E frameworks, quality gates |

### Why BMAD Works

1. **Structured Context** - Each phase builds on previous artifacts, giving AI comprehensive understanding
2. **Quality Gates** - Validation workflows catch issues before implementation
3. **Traceability** - Every line of code traces back to requirements
4. **Fresh Contexts** - Each workflow runs in a new chat to avoid hallucinations
5. **Human in the Loop** - You make decisions, agents execute

---

## 🏗️ How This Project Was Built

This restaurant reservation platform was built entirely using BMAD Method. Here's the actual journey:

### Phase 0: Discovery (Skipped)

We started with a clear vision, so we skipped the optional brainstorming phase.

### Phase 1: Planning

**1. PRD Creation** (PM Agent)
```bash
# Load PM agent, run PRD workflow
*prd
```
Created: `docs/sprint-artifacts/bmad_production_grade_restaurant_reservation_system_prd_english.md`

**2. UX Design** (UX Designer Agent)
```bash
# Load UX Designer agent, run UX design workflow
*create-ux-design
```
Created: `docs/ux-design-specification.md`

### Phase 2: Solutioning

**3. Architecture** (Architect Agent)
```bash
# Load Architect agent, run architecture workflow
*create-architecture
```
Created: `docs/architecture.md`

**4. Epics & Stories** (PM Agent)
```bash
# Load PM agent, break down requirements into epics
*create-epics-and-stories
```
Created: `docs/epics.md` - **9 Epics, 85 Stories**

**5. Implementation Readiness** (Architect Agent)
```bash
# Validate all planning artifacts are aligned
*implementation-readiness
```
Created: `docs/implementation-readiness-report-2025-12-04.md`

### Phase 3: Implementation

**6. Sprint Planning** (SM Agent)
```bash
# Initialize sprint tracking
*sprint-planning
```
Created: `docs/sprint-artifacts/sprint-status.yaml`

**7. Story-by-Story Development** (SM + DEV Agents)
```bash
# For each story:
# SM Agent:
*create-story  # Draft the story with comprehensive context

# DEV Agent:
*dev-story     # Implement the story
*code-review   # Review and fix issues
```

### Current Progress

| Epic | Description | Stories | Status |
|------|-------------|---------|--------|
| 1 | Foundation & Project Setup | 10/10 | ✅ Complete |
| 2 | User Authentication & Profiles | 12/12 | ✅ Complete |
| 3 | Restaurant Discovery | 10/10 | ✅ Complete |
| 4 | Availability & Booking | 14/14 | ✅ Complete |
| 5 | Booking Notifications | 6/6 | ✅ Complete |
| 6 | Reservation Management | 6/6 | ✅ Complete |
| 7 | Restaurant Dashboard | 12/12 | ✅ Complete |
| 8 | Admin Portal | 3/10 | 🔄 In Progress |
| 9 | Analytics & Reporting | 0/5 | 📋 Backlog |

**Overall: 73/85 Stories Complete (86%)**

---

## 🔄 Development Cycle with BMAD

Every story follows this cycle:

```
┌─────────────────────────────────────────────────────────────────┐
│                    BMAD STORY DEVELOPMENT CYCLE                  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
              ┌───────────────────────────────┐
              │  1. CREATE STORY (SM Agent)   │
              │                               │
              │  *create-story                │
              │                               │
              │  - Analyzes epics.md          │
              │  - Pulls architecture context │
              │  - Reviews previous stories   │
              │  - Creates comprehensive      │
              │    implementation guide       │
              └───────────────┬───────────────┘
                              │
                              ▼
              ┌───────────────────────────────┐
              │  2. DEV STORY (DEV Agent)     │
              │                               │
              │  *dev-story                   │
              │                               │
              │  - Reads story file           │
              │  - Implements task by task    │
              │  - Writes tests (TDD)         │
              │  - Updates story checkboxes   │
              │  - Marks story done           │
              └───────────────┬───────────────┘
                              │
                              ▼
              ┌───────────────────────────────┐
              │  3. CODE REVIEW (DEV Agent)   │
              │                               │
              │  *code-review                 │
              │                               │
              │  - Reviews implementation     │
              │  - Checks against story ACs   │
              │  - Identifies issues          │
              │  - Fixes HIGH/MEDIUM issues   │
              │  - Documents in story file    │
              └───────────────┬───────────────┘
                              │
                              ▼
              ┌───────────────────────────────┐
              │  4. NEXT STORY                │
              │                               │
              │  Repeat cycle for next story  │
              │  in sprint-status.yaml        │
              └───────────────────────────────┘
```

### Real Example: Story 8-3

Here's how Story 8-3 (Restaurant Onboarding Wizard) was developed:

**Step 1: Create Story**
```bash
# SM Agent creates comprehensive story file
*create-story 8-3
```

This created `docs/sprint-artifacts/8-3-restaurant-onboarding-wizard-basic-info.md` containing:
- User story statement
- 8 detailed acceptance criteria
- Task/subtask breakdown
- Architecture references
- Previous story learnings
- File structure guidance

**Step 2: Implement Story**
```bash
# DEV Agent implements following the story file
*dev-story
```

The DEV agent:
- Created Prisma schema updates
- Built DTOs with validation
- Implemented API endpoints
- Created React components (OnboardingWizard, BasicInfoStep, etc.)
- Added geocoding integration
- Wrote unit & integration tests

**Step 3: Code Review**
```bash
# Fresh context, DEV agent reviews the work
*code-review
```

Review found and fixed:
- ✅ HIGH: Location validation (Null Island issue)
- ✅ HIGH: Geocoding rate limiting
- ✅ HIGH: Timezone validation
- ✅ MEDIUM: Error boundary for wizard
- ✅ MEDIUM: SSR safety for localStorage
- ✅ LOW: Unused variables cleanup

### Epic Retrospectives

After each epic, the SM agent runs a retrospective with all agents (Party Mode):

```bash
*epic-retrospective
```

This creates documents like `docs/sprint-artifacts/epic-7-retro-2025-12-09.md` capturing:
- What went well
- What needs improvement
- Action items for next epic

---

## 📚 Project Documentation

All documentation lives in the `docs/` folder:

```
docs/
├── bmm-workflow-status.yaml          # BMAD workflow tracking
├── architecture.md                    # System architecture & ADRs
├── epics.md                          # All 9 epics with 85 stories
├── ux-design-specification.md        # UX patterns & components
├── CONFIGURATION.md                  # Environment setup guide
├── implementation-readiness-report-2025-12-04.md
├── validation-report-architecture-2025-12-04.md
├── test-design-system.md
│
├── analysis/
│   └── product-brief-restaurant-reservation-2025-12-04.md
│
└── sprint-artifacts/
    ├── sprint-status.yaml            # Current sprint tracking
    ├── bmad_...prd_english.md        # Product Requirements Document
    ├── 1-1-monorepo-setup-with-turborepo.md
    ├── 1-2-nextjs-frontend-scaffold.md
    ├── ... (73 story files)
    ├── epic-1-retro-2025-12-04.md
    ├── epic-2-retro-2025-12-05.md
    └── ... (7 retrospective files)
```

### Key Documents

| Document | Purpose |
|----------|---------|
| `sprint-status.yaml` | Tracks all epics/stories status (backlog → done) |
| `epics.md` | Complete breakdown of 85 stories across 9 epics |
| `architecture.md` | Technical decisions, service design, data models |
| `ux-design-specification.md` | UI patterns, components, accessibility |

---

## 🚀 Quick Start

### Prerequisites

- Node.js >= 20.0.0
- pnpm >= 8.14.0
- Docker & Docker Compose

### Installation

```bash
# Install pnpm if not already installed
npm install -g pnpm

# Install dependencies
pnpm install

# Copy environment files
cp .env.example .env

# Start infrastructure (PostgreSQL, Redis, Kafka)
docker compose up -d

# Run database migrations
pnpm --filter @repo/db-schema migrate:dev

# Start development
pnpm dev
```

### Service Ports

| Service | Port | URL |
|---------|------|-----|
| Frontend | 3000 | http://localhost:3000 |
| Auth Service | 3001 | http://localhost:3001 |
| PostgreSQL | 5433 | localhost:5433 |
| Redis | 6379 | localhost:6379 |
| Kafka | 9092 | localhost:9092 |
| pgAdmin | 5050 | http://localhost:5050 |
| Redis Commander | 8081 | http://localhost:8081 |
| Kafka UI | 8082 | http://localhost:8082 |

### Management UIs

- **pgAdmin** (PostgreSQL): http://localhost:5050
  - Email: admin@admin.com
  - Password: admin
- **Redis Commander**: http://localhost:8081
- **Kafka UI**: http://localhost:8082

---

## 📁 Project Structure

```
restaurant-reservation/
├── .bmad/                      # BMAD Method configuration
│   ├── bmm/                    # BMM module (agents, workflows)
│   ├── core/                   # Core BMAD functionality
│   └── _cfg/                   # Agent customizations
│
├── apps/
│   ├── web/                    # Next.js 14 frontend
│   ├── api-gateway/            # Kong API Gateway config
│   └── services/
│       ├── auth/               # Authentication (NestJS)
│       ├── restaurant/         # Restaurant management
│       ├── availability/       # Slot calculation
│       ├── reservation/        # Booking engine
│       ├── notification/       # Email/SMS/Push
│       └── websocket/          # Real-time updates
│
├── packages/
│   ├── shared-types/           # TypeScript types
│   ├── common/                 # Shared utilities
│   ├── db-schema/              # Prisma schema
│   ├── event-schemas/          # Kafka event definitions
│   └── redis-client/           # Redis utilities
│
├── infrastructure/
│   ├── kubernetes/             # K8s manifests
│   └── terraform/              # Cloud infrastructure
│
└── docs/                       # BMAD-generated documentation
    ├── sprint-artifacts/       # Stories & retrospectives
    ├── architecture.md
    ├── epics.md
    └── ux-design-specification.md
```

---

## 🛠️ Tech Stack

### Frontend
- **Next.js 14** - React framework with App Router
- **TailwindCSS** - Utility-first CSS
- **shadcn/ui** - Component library
- **TanStack Query** - Data fetching
- **React Hook Form + Zod** - Form validation

### Backend
- **NestJS** - Node.js framework
- **TypeScript** - Type safety
- **Prisma** - ORM
- **Passport.js** - Authentication

### Infrastructure
- **PostgreSQL** - Primary database
- **Redis** - Caching & distributed locks
- **Apache Kafka** - Event streaming
- **Docker & Kubernetes** - Containerization
- **Kong** - API Gateway

---

## 📜 Available Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start all services in development mode |
| `pnpm build` | Build all packages and apps |
| `pnpm lint` | Run ESLint across all packages |
| `pnpm test` | Run tests across all packages |
| `pnpm typecheck` | Run TypeScript type checking |
| `pnpm clean` | Clean all build artifacts |
| `pnpm format` | Format code with Prettier |

---

## 🎯 BMAD Commands Reference

When working with this project using BMAD:

### SM Agent (Scrum Master)
```bash
*sprint-planning      # Initialize/update sprint tracking
*create-story         # Draft next story from backlog
*validate-create-story # Validate story quality
*epic-retrospective   # Run epic retrospective
```

### DEV Agent (Developer)
```bash
*dev-story           # Implement current story
*code-review         # Review and fix implementation
```

### PM Agent (Product Manager)
```bash
*workflow-status     # Check current workflow status
*correct-course      # Handle scope changes
```

### Architect Agent
```bash
*create-excalidraw-diagram  # Create architecture diagrams
```

---

## 🔧 Troubleshooting

### Common Issues

<details>
<summary><strong>Port Conflicts</strong></summary>

If you have local PostgreSQL running, it may conflict with port 5432. Our Docker setup uses port **5433** to avoid this.

```bash
# Check what's using a port
lsof -i :5432
```

</details>

<details>
<summary><strong>Docker Services Not Starting</strong></summary>

```bash
# Check logs for specific service
docker compose logs postgres
docker compose logs kafka

# Restart a specific service
docker compose restart kafka

# Full reset (removes volumes)
docker compose down -v && docker compose up -d
```

</details>

<details>
<summary><strong>Kafka Connection Issues</strong></summary>

Ensure Zookeeper is healthy before Kafka starts:

```bash
docker compose logs zookeeper
# Wait for "binding to port" message before starting Kafka
```

</details>

<details>
<summary><strong>Database Migration Errors</strong></summary>

```bash
# Reset database and re-run migrations
pnpm --filter @repo/db-schema migrate:reset

# Generate Prisma client
pnpm --filter @repo/db-schema generate
```

</details>

---

## 🤝 Contributing

We welcome contributions! This project follows the BMAD Method, so please familiarize yourself with the workflow.

### Development Workflow

1. **Check Sprint Status**
   ```bash
   # Review docs/sprint-artifacts/sprint-status.yaml
   # Find stories marked as 'backlog'
   ```

2. **Create Story (if not exists)**
   ```bash
   # Load SM agent
   *create-story [epic-story-number]
   ```

3. **Implement**
   ```bash
   # Load DEV agent
   *dev-story
   ```

4. **Review**
   ```bash
   # Fresh context, DEV agent
   *code-review
   ```

### Code Standards

- **TypeScript** - Strict mode enabled
- **Testing** - Write tests before implementation (TDD)
- **Documentation** - Update story files with completion notes
- **Commits** - Follow conventional commits format

### Branching Strategy

```
main          # Production-ready code
├── epic-X    # Epic branches (optional)
│   ├── X-Y-story-name  # Story branches
```

---

## 📊 Project Metrics

| Metric | Value |
|--------|-------|
| **Total Epics** | 9 |
| **Total Stories** | 85 |
| **Stories Completed** | 73 (86%) |
| **Test Coverage** | 87%+ |
| **Services** | 7 microservices |
| **Lines of Documentation** | 15,000+ |

---

## 🙏 Acknowledgments

- **[BMAD Method](https://github.com/bmad-code-org/BMAD-METHOD)** - The AI-powered development methodology that made this project possible
- **[NestJS](https://nestjs.com/)** - Progressive Node.js framework
- **[Next.js](https://nextjs.org/)** - React framework for production
- **[Prisma](https://www.prisma.io/)** - Next-generation ORM
- **[shadcn/ui](https://ui.shadcn.com/)** - Beautiful component library

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  <img src="https://img.shields.io/badge/Built%20with-BMAD%20Method-blue?style=for-the-badge" alt="Built with BMAD Method"/>
  <br/><br/>
  <strong>🍽️ Restaurant Reservation Platform</strong>
  <br/>
  Built with ❤️ using <a href="https://github.com/bmad-code-org/BMAD-METHOD">BMAD Method v6</a>
  <br/><br/>
  <sub>From PRD to Production with AI Agents</sub>
</p>
