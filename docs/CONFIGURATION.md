# Environment Configuration Guide

This document describes all environment variables used across the Restaurant Reservation Platform.

## Quick Start

1. Copy `.env.example` to `.env` in the root directory
2. Copy service-specific `.env.example` files as needed
3. Update values for your environment
4. Never commit `.env` files (they're in `.gitignore`)

## Configuration Hierarchy

```
Root Level (.env)
├── Global settings (NODE_ENV, LOG_LEVEL)
├── Infrastructure (DATABASE_URL, REDIS_URL, KAFKA_BROKERS)
└── Docker Compose settings

Service Level
├── apps/services/auth/.env
│   └── JWT, CORS, service-specific settings
└── apps/web/.env.local
    └── NEXT_PUBLIC_* variables

Package Level (for local development)
├── packages/db-schema/.env
│   └── DATABASE_URL for Prisma CLI
└── packages/redis-client/.env
    └── REDIS_URL for testing
```

## Global Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | No | `development` | Environment: `development`, `staging`, `production`, `test` |
| `LOG_LEVEL` | No | `info` | Log level: `debug`, `info`, `warn`, `error` |

## Database Configuration

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | **Yes** | - | PostgreSQL connection string |
| `POSTGRES_USER` | Docker | `postgres` | PostgreSQL username (Docker Compose) |
| `POSTGRES_PASSWORD` | Docker | `postgres` | PostgreSQL password (Docker Compose) |
| `POSTGRES_DB` | Docker | `restaurant_dev` | Database name (Docker Compose) |

**Format:** `postgresql://USER:PASSWORD@HOST:PORT/DATABASE`

**Example:**
```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/restaurant_dev"
```

> **Note:** Port 5433 is used to avoid conflicts with local PostgreSQL installations.

## Redis Configuration

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `REDIS_URL` | **Yes** | - | Redis connection string |
| `REDIS_KEY_PREFIX` | **Yes** | `dev:` | Key namespace prefix |

**Format:** `redis://[username:password@]host:port[/database]`

**Example:**
```bash
REDIS_URL=redis://localhost:6379
REDIS_KEY_PREFIX=dev:
```

**Key Prefix Convention:**
- `dev:` - Development environment
- `staging:` - Staging environment
- `prod:` - Production environment

## JWT Configuration (Auth Service)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `JWT_SECRET` | **Yes** | - | JWT signing secret (min 32 chars) |
| `JWT_EXPIRY` | No | `15m` | Access token expiration |
| `JWT_REFRESH_EXPIRY` | No | `7d` | Refresh token expiration |

**Security Requirements:**
- `JWT_SECRET` must be at least 32 characters
- Use a cryptographically secure random string
- **Never** use default values in production

**Generate a secure secret:**
```bash
openssl rand -base64 48
```

## Server Configuration

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | Service-dependent | HTTP port |
| `CORS_ORIGINS` | No | `http://localhost:3000` | Allowed CORS origins (comma-separated) |

**Default Ports:**
- Auth Service: `3001`
- Web App: `3000`

**CORS Example:**
```bash
CORS_ORIGINS=http://localhost:3000,https://app.example.com
```

## Kafka Configuration

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `KAFKA_BROKERS` | No | `localhost:9092` | Kafka broker addresses |
| `KAFKA_BROKERS_DOCKER` | Docker | `kafka:29092` | Internal Docker broker address |
| `KAFKA_CLIENT_ID` | No | Service name | Kafka client identifier |

## Web App Configuration (Next.js)

All Next.js environment variables must be prefixed with `NEXT_PUBLIC_` to be available in the browser.

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NEXT_PUBLIC_APP_NAME` | No | `Restaurant Reservation` | Application name |
| `NEXT_PUBLIC_APP_VERSION` | No | `0.1.0` | Application version |
| `NEXT_PUBLIC_API_URL` | **Yes** | - | Backend API URL |
| `NEXT_PUBLIC_AUTH_URL` | No | - | Auth endpoint URL |
| `NEXT_PUBLIC_ENABLE_ANALYTICS` | No | `false` | Enable analytics |
| `NEXT_PUBLIC_ENABLE_DEBUG_MODE` | No | `false` | Enable debug mode |

## Docker Compose Services

| Service | Internal Port | External Port | URL |
|---------|---------------|---------------|-----|
| PostgreSQL | 5432 | 5433 | `localhost:5433` |
| pgAdmin | 80 | 5050 | `http://localhost:5050` |
| Redis | 6379 | 6379 | `localhost:6379` |
| Redis Commander | 8081 | 8081 | `http://localhost:8081` |
| Zookeeper | 2181 | 2181 | - |
| Kafka | 29092 | 9092 | `localhost:9092` |
| Kafka UI | 8080 | 8082 | `http://localhost:8082` |

## Environment Validation

The `@repo/common` package provides Zod-based environment validation:

```typescript
import {
  requireEnv,
  authServiceEnvSchema,
  webAppEnvSchema
} from '@repo/common';

// Validate auth service environment
const env = requireEnv(authServiceEnvSchema, process.env, 'Auth Service');

// Access validated config
console.log(env.PORT);
console.log(env.JWT_SECRET);
```

### Available Schemas

- `baseEnvSchema` - NODE_ENV, LOG_LEVEL
- `databaseEnvSchema` - DATABASE_URL
- `redisEnvSchema` - REDIS_URL, REDIS_KEY_PREFIX
- `jwtEnvSchema` - JWT_SECRET, JWT_EXPIRY, JWT_REFRESH_EXPIRY
- `serverEnvSchema` - PORT, CORS_ORIGINS
- `kafkaEnvSchema` - KAFKA_BROKERS, KAFKA_CLIENT_ID
- `authServiceEnvSchema` - Complete auth service config
- `webAppEnvSchema` - Next.js app config

## Security Best Practices

### Secrets Management

1. **Never commit secrets** - All `.env` files are in `.gitignore`
2. **Use strong secrets** - Minimum 32 characters for JWT_SECRET
3. **Rotate secrets regularly** - Especially in production
4. **Use different secrets per environment** - Dev, staging, prod should differ

### Production Checklist

- [ ] `NODE_ENV=production`
- [ ] Strong, unique `JWT_SECRET` (32+ chars)
- [ ] Secure database credentials
- [ ] Restricted `CORS_ORIGINS` (no wildcards)
- [ ] TLS/SSL enabled for all connections
- [ ] Secrets stored in secure vault (e.g., AWS Secrets Manager)

## Troubleshooting

### Common Errors

**"DATABASE_URL must be a PostgreSQL connection string"**
- Check that DATABASE_URL starts with `postgresql://` or `postgres://`
- Verify the format: `postgresql://user:password@host:port/database`

**"JWT_SECRET must be at least 32 characters"**
- Generate a longer secret: `openssl rand -base64 48`

**"REDIS_KEY_PREFIX must be lowercase letters followed by colon"**
- Use format like `dev:`, `staging:`, `prod:`

**Service won't start - missing environment variables**
- Copy `.env.example` to `.env`
- Check all required variables are set
- Verify no typos in variable names

### Debugging Tips

1. Check environment is loaded:
   ```bash
   node -e "console.log(process.env.DATABASE_URL)"
   ```

2. Verify with validation:
   ```typescript
   import { validateEnv, databaseEnvSchema } from '@repo/common';
   const result = validateEnv(databaseEnvSchema);
   console.log(result);
   ```

3. Docker Compose environment:
   ```bash
   docker-compose config
   ```

## Related Documentation

- [Development Guide](./DEVELOPMENT.md)
- [Architecture Overview](./architecture.md)
- [NestJS Configuration](https://docs.nestjs.com/techniques/configuration)
- [Next.js Environment Variables](https://nextjs.org/docs/app/building-your-application/configuring/environment-variables)
