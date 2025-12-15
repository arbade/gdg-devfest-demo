#!/bin/bash

# Restaurant Reservation Platform - Development Startup Script
# This script sets up and starts all services for development

set -e

export NODE_ENV=${NODE_ENV:-development}
ROOT_DIR="$(pwd)"
LOG_DIR="${ROOT_DIR}/logs"
# Frontend API endpoints
export NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL:-http://localhost:3001}
export NEXT_PUBLIC_AUTH_URL=${NEXT_PUBLIC_AUTH_URL:-http://localhost:3001/auth}
export NEXT_PUBLIC_RESERVATION_API_URL=${NEXT_PUBLIC_RESERVATION_API_URL:-http://localhost:3005}
export NEXT_PUBLIC_AVAILABILITY_API_URL=${NEXT_PUBLIC_AVAILABILITY_API_URL:-http://localhost:3005}

echo "🚀 Starting Restaurant Reservation Platform Development Environment"
echo "====================================================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
print_status "Checking prerequisites..."

if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed. Please install Node.js >= 20.0.0"
    exit 1
fi

if ! command -v pnpm &> /dev/null; then
    print_error "pnpm is not installed. Please install pnpm >= 8.14.0"
    exit 1
fi

if ! command -v docker &> /dev/null; then
    print_error "Docker is not installed. Please install Docker"
    exit 1
fi

NODE_VERSION=$(node --version | cut -d'.' -f1 | cut -d'v' -f2)
if [ "$NODE_VERSION" -lt 20 ]; then
    print_error "Node.js version is too old. Please upgrade to Node.js >= 20.0.0"
    exit 1
fi

print_success "Prerequisites check passed"

# Check if Docker services are running
print_status "Checking Docker services..."
if ! docker compose ps | grep -q "running"; then
    print_warning "Docker services not running. Starting infrastructure services..."
    docker compose up -d
    print_status "Waiting for services to be healthy..."
    sleep 10
fi

# Verify Docker services are healthy
if docker compose ps | grep -q "healthy"; then
    print_success "Docker services are running"
else
    print_warning "Some Docker services may not be healthy. Continuing anyway..."
fi

# Create environment files if they don't exist
print_status "Setting up environment files..."

mkdir -p "$LOG_DIR"

if [ ! -f ".env" ]; then
    cp .env.example .env
    print_success "Created .env"
fi

if [ ! -f "apps/web/.env.local" ]; then
    cp apps/web/.env.example apps/web/.env.local
    print_success "Created apps/web/.env.local"
fi

if [ ! -f "apps/services/auth/.env" ]; then
    cp apps/services/auth/.env.example apps/services/auth/.env
    print_success "Created apps/services/auth/.env"
fi

if [ ! -f "packages/db-schema/.env" ]; then
    cp packages/db-schema/.env.example packages/db-schema/.env
    print_success "Created packages/db-schema/.env"
fi

# Setup database
print_status "Setting up database..."
if pnpm --filter @repo/db-schema db:push >/dev/null 2>&1; then
    print_success "Database schema synchronized"
else
    print_warning "Database setup failed, but continuing..."
fi

# Seed database
if pnpm --filter @repo/db-schema db:seed >/dev/null 2>&1; then
    print_success "Database seeded with test data"
else
    print_warning "Database seeding failed, but continuing..."
fi

# Start services in background
print_status "Starting services..."

# Start auth service
print_status "Starting auth service..."
NODE_ENV=development bash -c "set -a; source \"${ROOT_DIR}/apps/services/auth/.env\"; set +a; cd apps/services/auth && pnpm dev > \"${LOG_DIR}/auth-service.log\" 2>&1" &
AUTH_PID=$!
echo $AUTH_PID > .auth.pid

# Start reservation service
print_status "Starting reservation service..."
NODE_ENV=development TS_NODE_TRANSPILE_ONLY=1 TS_NODE_IGNORE_DIAGNOSTICS=\"*\" bash -c "set -a; source \"${ROOT_DIR}/apps/services/reservation/.env\"; set +a; cd apps/services/reservation && node -r ts-node/register/transpile-only -r tsconfig-paths/register src/main.ts > \"${LOG_DIR}/reservation-service.log\" 2>&1" &
RESERVATION_PID=$!
echo $RESERVATION_PID > .reservation.pid

# Wait for services to start
print_status "Waiting for services to start..."
sleep 5

# Check if services are running
if curl -s http://localhost:3001/health >/dev/null 2>&1; then
    print_success "Auth service is running on http://localhost:3001"
else
    print_warning "Auth service may not be ready yet"
fi

if curl -s http://localhost:3005/api/health >/dev/null 2>&1; then
    print_success "Reservation service is running on http://localhost:3005"
else
    print_warning "Reservation service may not be ready yet"
fi

# Start web app
print_status "Starting web application..."
PORT=3000 NODE_ENV=development bash -c "cd apps/web && pnpm dev > \"${LOG_DIR}/web-app.log\" 2>&1" &
WEB_PID=$!
echo $WEB_PID > .web.pid

# Wait for web app
sleep 3

if curl -s http://localhost:3000 >/dev/null 2>&1; then
    print_success "Web application is running on http://localhost:3000"
else
    print_warning "Web application may not be ready yet"
fi

# Save PIDs for cleanup
echo "$AUTH_PID $RESERVATION_PID $WEB_PID" > .service-pids

print_success "Development environment started successfully!"
echo ""
echo "🌐 Services:"
echo "   Web App:       http://localhost:3000"
echo "   Auth Service:  http://localhost:3001"
echo "   Reservation:   http://localhost:3005"
echo "   pgAdmin:       http://localhost:5050"
echo "   Redis UI:      http://localhost:8081"
echo "   Kafka UI:      http://localhost:8082"
echo ""
echo "📝 Test Accounts:"
echo "   User:  test@example.com"
echo "   Admin: admin@example.com"
echo "   Password: password123"
echo ""
echo "🔧 Logs are available in ./logs/ directory"
echo "🛑 To stop all services, run: ./stop-dev.sh"
echo ""
print_status "Happy coding! 🚀"
