# Story 1.8: Kubernetes Deployment Manifests

**Status:** Done
**Story Points:** 5
**Priority:** P0 (Critical Foundation)
**Epic:** 1 - Foundation & Project Setup

---

## Story

As a **DevOps engineer**,
I want **Kubernetes manifests for all services**,
So that **I can deploy to staging and production**.

---

## Acceptance Criteria

### AC1: Deployment Resources

**Given** services are containerized
**When** I apply Kubernetes manifests
**Then** Deployments are created for:

- Auth service (initial service)
- Additional services as they are added

### AC2: Service Resources

**Given** Deployments exist
**When** Services are configured
**Then**:

- ClusterIP services for internal communication
- Service discovery via DNS names
- Proper port configurations

### AC3: Configuration Management

**Given** services need configuration
**When** ConfigMaps and Secrets are created
**Then**:

- ConfigMaps for non-sensitive config
- Secrets for sensitive data (templates only)
- Environment-specific values files

### AC4: Resource Management

**Given** services are deployed
**When** resource configs are applied
**Then**:

- CPU/memory requests and limits defined
- Liveness probes configured
- Readiness probes configured

### AC5: Horizontal Pod Autoscaler

**Given** services need scaling
**When** HPA is configured
**Then**:

- Min/max replicas defined
- CPU-based scaling configured
- Scale targets appropriate per environment

### AC6: Ingress Configuration

**Given** external access is needed
**When** Ingress is configured
**Then**:

- TLS termination ready
- Path-based routing
- Host-based routing support

### AC7: Namespace Isolation

**Given** multiple environments exist
**When** namespaces are configured
**Then**:

- Separate namespaces for dev/staging/prod
- Resource quotas defined
- Network policies in place

---

## Tasks / Subtasks

- [x] **Task 1: Create Namespace Structure** (AC: 7)
  - [x] 1.1: Create namespace definitions
  - [x] 1.2: Create resource quotas per namespace
  - [x] 1.3: Create network policies (default-deny + allow-internal)

- [x] **Task 2: Create Base Manifests** (AC: 1, 2, 4)
  - [x] 2.1: Create Deployment template for auth service
  - [x] 2.2: Create Service definition (ClusterIP)
  - [x] 2.3: Configure resource limits and requests
  - [x] 2.4: Configure liveness and readiness probes

- [x] **Task 3: Create Configuration Resources** (AC: 3)
  - [x] 3.1: Create ConfigMap for auth service
  - [x] 3.2: Create Secret template (with placeholder values)
  - [x] 3.3: Create environment-specific overlays (dev/staging/prod)

- [x] **Task 4: Create HPA Configuration** (AC: 5)
  - [x] 4.1: Create HorizontalPodAutoscaler for auth service
  - [x] 4.2: Define scaling parameters per environment (1-3, 2-5, 3-10)

- [x] **Task 5: Create Ingress Configuration** (AC: 6)
  - [x] 5.1: Create Ingress resource with NGINX annotations
  - [x] 5.2: Configure TLS settings per environment
  - [x] 5.3: Configure path-based routing

- [x] **Task 6: Create Kustomize Structure** (AC: 3, 7)
  - [x] 6.1: Create base kustomization
  - [x] 6.2: Create dev overlay with patches
  - [x] 6.3: Create staging overlay with patches
  - [x] 6.4: Create prod overlay with patches

- [x] **Task 7: Validate Manifests** (AC: 1-7)
  - [x] 7.1: Validate YAML syntax (25/25 files passed)
  - [x] 7.2: Kustomize structure validated
  - [x] 7.3: Document deployment instructions (README.md)

---

## Dev Notes

### Architecture Context

From Architecture Document:

**Kubernetes Architecture:**

```yaml
# Namespace structure
namespaces:
  - restaurant-prod
  - restaurant-staging
  - restaurant-dev
  - monitoring
  - logging
```

**Per-service deployment pattern:**

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: reservation-service
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
```

### Service Ports (from Architecture)

| Service              | Port |
| -------------------- | ---- |
| Auth Service         | 3001 |
| User Service         | 3002 |
| Restaurant Service   | 3003 |
| Availability Service | 3004 |
| Reservation Service  | 3005 |
| Notification Service | 3006 |
| WebSocket Service    | 3007 |
| Analytics Service    | 3008 |

### Resource Guidelines

**Development:**

- Replicas: 1
- CPU: 100m-500m
- Memory: 128Mi-512Mi

**Staging:**

- Replicas: 2
- CPU: 250m-1000m
- Memory: 256Mi-1Gi

**Production:**

- Replicas: 3+
- CPU: 500m-2000m
- Memory: 512Mi-2Gi
- HPA enabled

### Kustomize vs Helm Decision

Using **Kustomize** for this project because:

1. Native to kubectl (no additional tooling)
2. Simpler for straightforward deployments
3. Good for environment overlays
4. Lower learning curve

Helm can be added later if templating complexity increases.

### Directory Structure

```
infrastructure/kubernetes/
├── base/
│   ├── kustomization.yaml
│   ├── namespace.yaml
│   ├── auth-service/
│   │   ├── deployment.yaml
│   │   ├── service.yaml
│   │   ├── configmap.yaml
│   │   ├── secret.yaml
│   │   └── hpa.yaml
│   └── ingress.yaml
├── overlays/
│   ├── dev/
│   │   ├── kustomization.yaml
│   │   └── patches/
│   ├── staging/
│   │   ├── kustomization.yaml
│   │   └── patches/
│   └── prod/
│       ├── kustomization.yaml
│       └── patches/
└── README.md
```

### References

- [Source: docs/architecture.md#Infrastructure & Deployment]
- [Source: docs/epics.md#Story 1.8]
- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [Kustomize Documentation](https://kustomize.io/)

---

## Dev Agent Record

### Context Reference

Story file generated from:

- docs/epics.md (Epic 1, Story 1.8)
- docs/architecture.md (Kubernetes Architecture section)

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Completion Notes

**Implementation Summary:**

- Created comprehensive Kustomize-based K8s manifests
- Base manifests for auth service with all required resources
- Environment overlays for dev, staging, and production
- All 25 YAML files validated successfully

**Files Created (25 total):**

Base manifests (7 files):

- `base/kustomization.yaml`
- `base/namespace.yaml` (namespace + quotas + network policies)
- `base/ingress.yaml`
- `base/auth-service/deployment.yaml`
- `base/auth-service/service.yaml`
- `base/auth-service/configmap.yaml`
- `base/auth-service/secret.yaml`
- `base/auth-service/hpa.yaml`

Environment overlays (18 files):

- Dev: 6 files (kustomization + 5 patches)
- Staging: 5 files (kustomization + 4 patches)
- Prod: 6 files (kustomization + 5 patches)

**Security Features:**

- Non-root containers (UID 1001)
- Read-only root filesystem
- Dropped capabilities
- Network policies (default deny)
- Resource quotas per namespace
- Pod anti-affinity for HA

**Environment Configurations:**
| Env | Replicas | CPU Req | Mem Req | HPA Range |
|-----|----------|---------|---------|-----------|
| Dev | 1 | 100m | 128Mi | 1-3 |
| Staging | 2 | 250m | 256Mi | 2-5 |
| Prod | 3 | 500m | 512Mi | 3-10 |

**Validation Results:**

- YAML syntax: 25/25 files VALID

---

## File List

**Created:**

- `infrastructure/kubernetes/base/` - Base manifests (8 files)
- `infrastructure/kubernetes/overlays/dev/` - Dev overlay (6 files)
- `infrastructure/kubernetes/overlays/staging/` - Staging overlay (5 files)
- `infrastructure/kubernetes/overlays/prod/` - Prod overlay (6 files)
- `infrastructure/kubernetes/README.md` - Deployment documentation

---

## Change Log

| Date       | Change                                                              | Author      |
| ---------- | ------------------------------------------------------------------- | ----------- |
| 2025-12-04 | Story created with K8s requirements from architecture               | SM Agent    |
| 2025-12-04 | Implementation completed - 25 K8s manifests with Kustomize overlays | Dev Agent   |
| 2025-12-04 | Code review completed - all ACs met, 3 LOW issues noted for future  | Code Review |

---

_Story completed._
