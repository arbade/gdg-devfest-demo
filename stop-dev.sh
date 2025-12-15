#!/bin/bash

# Restaurant Reservation Platform - Development Stop Script
# This script stops all running services

set -e

echo "🛑 Stopping Restaurant Reservation Platform Development Environment"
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

# Stop background processes
if [ -f ".service-pids" ]; then
    print_status "Stopping application services..."
    PIDS=$(cat .service-pids)
    for pid in $PIDS; do
        if kill -0 $pid 2>/dev/null; then
            kill $pid 2>/dev/null || true
            print_status "Stopped process $pid"
        fi
    done
    rm .service-pids
    print_success "Application services stopped"
else
    print_warning "No service PIDs file found"
fi

# Remove individual PID files
if [ -f ".auth.pid" ]; then rm .auth.pid; fi
if [ -f ".reservation.pid" ]; then rm .reservation.pid; fi
if [ -f ".web.pid" ]; then rm .web.pid; fi

# Stop Docker services
print_status "Stopping Docker services..."
docker compose down

print_success "All services stopped successfully!"
print_status "Development environment cleaned up"
