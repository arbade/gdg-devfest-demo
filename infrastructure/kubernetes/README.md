# Kubernetes Deployment

This directory contains Kubernetes manifests for deploying the Restaurant Reservation platform.

## Structure

```
kubernetes/
├── base/                          # Base manifests (shared configuration)
│   ├── kustomization.yaml         # Kustomize configuration
│   ├── namespace.yaml             # Namespace, quotas, network policies
│   ├── ingress.yaml               # Ingress configuration
│   └── auth-service/              # Auth service manifests
│       ├── deployment.yaml        # Deployment with probes and security
│       ├── service.yaml           # ClusterIP service
│       ├── configmap.yaml         # Non-sensitive configuration
│       ├── secret.yaml            # Sensitive data (templates only!)
│       └── hpa.yaml               # Horizontal Pod Autoscaler
├── overlays/                      # Environment-specific overrides
│   ├── dev/                       # Development environment
│   ├── staging/                   # Staging environment
│   └── prod/                      # Production environment
└── README.md                      # This file
```

## Prerequisites

- Kubernetes cluster (1.25+)
- kubectl configured with cluster access
- Kustomize (built into kubectl 1.14+)
- NGINX Ingress Controller installed
- TLS certificates configured

## Deployment

### Development Environment

```bash
# Preview the manifests
kubectl kustomize overlays/dev

# Apply to cluster
kubectl apply -k overlays/dev

# Or using kustomize directly
kustomize build overlays/dev | kubectl apply -f -
```

### Staging Environment

```bash
kubectl apply -k overlays/staging
```

### Production Environment

```bash
kubectl apply -k overlays/prod
```

## Environment Differences

| Setting        | Dev            | Staging            | Prod            |
| -------------- | -------------- | ------------------ | --------------- |
| Namespace      | restaurant-dev | restaurant-staging | restaurant-prod |
| Replicas       | 1              | 2                  | 3               |
| CPU Request    | 100m           | 250m               | 500m            |
| CPU Limit      | 500m           | 1000m              | 2000m           |
| Memory Request | 128Mi          | 256Mi              | 512Mi           |
| Memory Limit   | 512Mi          | 1Gi                | 2Gi             |
| HPA Min        | 1              | 2                  | 3               |
| HPA Max        | 3              | 5                  | 10              |
| Log Level      | debug          | info               | warn            |

## Secrets Management

**IMPORTANT:** The `secret.yaml` files contain placeholder values only!

For production deployments, use one of these approaches:

1. **External Secrets Operator**: Sync secrets from external providers
2. **Sealed Secrets**: Encrypt secrets for GitOps workflows
3. **HashiCorp Vault**: Dynamic secret injection
4. **Cloud Provider**: AWS Secrets Manager, GCP Secret Manager

Example with kubectl (NOT for production):

```bash
kubectl create secret generic auth-service-secrets \
  --from-literal=DATABASE_USER=myuser \
  --from-literal=DATABASE_PASSWORD=mypassword \
  --from-literal=JWT_SECRET=my-jwt-secret \
  --from-literal=JWT_REFRESH_SECRET=my-refresh-secret \
  -n restaurant-dev
```

## Verification

### Check deployment status

```bash
kubectl get pods -n restaurant-dev
kubectl get services -n restaurant-dev
kubectl get hpa -n restaurant-dev
```

### View logs

```bash
kubectl logs -f deployment/auth-service -n restaurant-dev
```

### Check health

```bash
kubectl exec -it deployment/auth-service -n restaurant-dev -- wget -qO- localhost:3001/health
```

## Scaling

### Manual scaling

```bash
kubectl scale deployment/auth-service --replicas=5 -n restaurant-prod
```

### View HPA status

```bash
kubectl get hpa auth-service -n restaurant-prod -w
```

## Troubleshooting

### Pod not starting

```bash
# Check pod events
kubectl describe pod <pod-name> -n <namespace>

# Check resource quotas
kubectl describe resourcequota -n <namespace>
```

### Network issues

```bash
# Check network policies
kubectl get networkpolicies -n <namespace>

# Test DNS resolution
kubectl run -it --rm debug --image=busybox -- nslookup auth-service
```

### Ingress not working

```bash
# Check ingress status
kubectl describe ingress restaurant-ingress -n <namespace>

# Check ingress controller logs
kubectl logs -n ingress-nginx -l app.kubernetes.io/name=ingress-nginx
```

## Adding New Services

1. Create service directory under `base/`:

   ```
   base/
   └── new-service/
       ├── deployment.yaml
       ├── service.yaml
       ├── configmap.yaml
       ├── secret.yaml
       └── hpa.yaml
   ```

2. Add to `base/kustomization.yaml`:

   ```yaml
   resources:
     - new-service/deployment.yaml
     - new-service/service.yaml
     # ...
   ```

3. Add route to `base/ingress.yaml`:

   ```yaml
   - path: /api/v1/new-service
     pathType: Prefix
     backend:
       service:
         name: new-service
         port:
           number: 300X
   ```

4. Create environment patches in overlays if needed

## Security Notes

- All pods run as non-root (UID 1001)
- Read-only root filesystem enabled
- All capabilities dropped
- Network policies restrict ingress by default
- Resource quotas prevent resource exhaustion
- Pod anti-affinity spreads pods across nodes
