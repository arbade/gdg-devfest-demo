# API Gateway (Kong)

This directory contains Kong API Gateway configuration for the Restaurant Reservation platform.

## Overview

Kong acts as the API Gateway providing:
- **Routing**: Path-based routing to microservices
- **Authentication**: JWT validation and custom admin RBAC
- **Rate Limiting**: Protection against abuse
- **CORS**: Cross-origin request handling
- **Request Transformation**: Adding headers for downstream services

## Configuration

### Main Configuration (`kong.yml`)
- Declarative configuration for all services and routes
- Plugin configurations for authentication, rate limiting, and CORS
- Consumer definitions for admin users

### Custom Plugins

#### Admin RBAC Plugin (`plugins/admin-rbac/`)
Custom Lua plugin that:
- Validates JWT tokens
- Checks for admin role claims (`admin` or `super_admin`)
- Returns 403 Forbidden for non-admin users
- Adds user context headers to requests

## Routes

### Public Routes (No Auth Required)
- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/admin/login` - Admin login
- `POST /api/v1/auth/register` - User registration
- `GET /api/v1/availability/*` - Availability queries

### Protected Routes (JWT Required)
- `GET /api/v1/auth/me` - Get current user profile
- `GET|POST /api/v1/restaurants` - Restaurant CRUD
- `GET|POST|PUT|DELETE /api/v1/reservations` - Reservation management

### Admin Routes (Admin Role Required)
- `GET|POST|PUT|DELETE /api/v1/admin/restaurants` - Restaurant management
- `GET|POST|PUT|DELETE /api/v1/admin/users` - User management
- `GET|PUT|DELETE /api/v1/admin/reservations` - Reservation oversight
- `GET|POST|PUT|DELETE /api/admin/*` - Admin portal API routes

## Security Features

- **JWT Validation**: RS256 signed tokens with role claims
- **Role-Based Access Control**: Custom plugin enforces admin permissions
- **Rate Limiting**: 5 requests/minute for auth endpoints, 3 for registration
- **Secure Headers**: HttpOnly, Secure, SameSite cookies
- **CORS**: Configured for frontend origins

## Development Setup

```bash
# Start Kong with configuration
docker run -d --name kong \
  -p 8000:8000 \
  -p 8443:8443 \
  -e KONG_DATABASE=off \
  -e KONG_DECLARATIVE_CONFIG=/kong/kong.yml \
  -v $(pwd)/kong.yml:/kong/kong.yml \
  -v $(pwd)/plugins:/kong/plugins \
  kong:latest

# Load custom plugins
docker exec kong kong config db_import /kong/kong.yml
```

## Testing Admin Access

```bash
# Login as admin
curl -X POST http://localhost:8000/api/v1/auth/admin/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"password"}'

# Access admin route (requires Authorization: Bearer <token>)
curl -X GET http://localhost:8000/api/v1/admin/restaurants \
  -H "Authorization: Bearer <admin-jwt-token>"
```

## Monitoring

Kong provides metrics on:
- Request/response counts
- Error rates
- Latency
- Plugin performance

Access Kong admin API at `http://localhost:8001` for monitoring and configuration.
