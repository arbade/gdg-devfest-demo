# 🚀 Quick Development Setup

## Prerequisites
- **Node.js** >= 20.0.0
- **pnpm** >= 8.14.0
- **Docker** & Docker Compose

## One-Command Setup

```bash
# Start everything
./start-dev.sh

# Stop everything
./stop-dev.sh
```

## Manual Setup (if scripts don't work)

### 1. Start Infrastructure
```bash
# Start databases and message queues
docker compose up -d

# Wait for services to be healthy
docker compose ps
```

### 2. Setup Environment
```bash
# Copy environment files
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
cp apps/services/auth/.env.example apps/services/auth/.env
cp packages/db-schema/.env.example packages/db-schema/.env
```

### 3. Setup Database
```bash
# Create database schema
pnpm --filter @repo/db-schema db:push

# Seed with test data
pnpm --filter @repo/db-schema db:seed
```

### 4. Start Services
```bash
# Terminal 1: Auth Service
pnpm --filter @repo/auth-service dev

# Terminal 2: Reservation Service
pnpm --filter @repo/reservation-service dev

# Terminal 3: Web App
pnpm --filter @repo/web dev
```

## Access Points

| Service | URL | Description |
|---------|-----|-------------|
| **Web App** | http://localhost:3000 | Main application |
| **Auth Service** | http://localhost:3001 | Authentication API |
| **Reservation Service** | http://localhost:3002 | Reservation management |
| **pgAdmin** | http://localhost:5050 | Database admin (admin@admin.com / admin) |
| **Redis Commander** | http://localhost:8081 | Redis management |
| **Kafka UI** | http://localhost:8082 | Message queue monitoring |

## Test Accounts

| Email | Password | Role |
|-------|----------|------|
| test@example.com | password123 | Regular user |
| admin@example.com | password123 | Admin user |

## Troubleshooting

### Common Issues

**1. Services won't start**
- Check if Docker services are running: `docker compose ps`
- Verify environment files exist
- Check logs in `./logs/` directory

**2. Database connection issues**
- Ensure PostgreSQL is healthy: `docker compose ps postgres`
- Verify DATABASE_URL in environment files
- Try: `pnpm --filter @repo/db-schema db:push`

**3. Web app CSS issues**
- Clear Next.js cache: `rm -rf apps/web/.next`
- Restart web app

**4. Port conflicts**
- Check what's using ports: `lsof -i :3000`
- Change ports in environment files if needed

### Logs
- Application logs: `./logs/` directory
- Docker logs: `docker compose logs [service-name]`
- Database logs: `docker compose logs postgres`

## Development Workflow

1. **Start environment**: `./start-dev.sh`
2. **Make changes** to code
3. **Test changes** in browser/API
4. **Stop environment**: `./stop-dev.sh`

## Need Help?

If you encounter issues:
1. Check the logs in `./logs/` directory
2. Verify all prerequisites are installed
3. Ensure Docker services are running
4. Try stopping and restarting: `./stop-dev.sh && ./start-dev.sh`
