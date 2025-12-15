local jwt_decoder = require "kong.plugins.jwt.jwt_parser"
local responses = require "kong.tools.responses"

local AdminRBACHandler = {}

AdminRBACHandler.VERSION = "1.0.0"
AdminRBACHandler.PRIORITY = 950

function AdminRBACHandler:access(conf)
  -- Get the JWT token from Authorization header
  local auth_header = kong.request.get_header("Authorization")
  if not auth_header then
    return responses.send_HTTP_FORBIDDEN("Missing authorization header")
  end

  -- Extract token from "Bearer <token>" format
  local token = auth_header:match("^Bearer%s+(.+)$")
  if not token then
    return responses.send_HTTP_FORBIDDEN("Invalid authorization header format")
  end

  -- Decode and verify JWT
  local jwt, err = jwt_decoder:new(token)
  if err then
    kong.log.err("JWT decode error: ", err)
    return responses.send_HTTP_FORBIDDEN("Invalid JWT token")
  end

  -- Check if token is valid
  if not jwt or not jwt.valid then
    return responses.send_HTTP_FORBIDDEN("Invalid JWT token")
  end

  -- Extract role claim
  local role = jwt.claims.role
  if not role then
    return responses.send_HTTP_FORBIDDEN("Missing role claim in JWT")
  end

  -- Check if user has admin role
  if role ~= "admin" and role ~= "super_admin" then
    kong.log.warn("Access denied for user with role: ", role, " on path: ", kong.request.get_path())
    return responses.send_HTTP_FORBIDDEN("Access denied: admin role required")
  end

  -- Add role info to headers for downstream services
  kong.service.request.set_header("X-User-Role", role)
  kong.service.request.set_header("X-User-ID", jwt.claims.sub)

  -- Log successful admin access
  kong.log.info("Admin access granted for user: ", jwt.claims.sub, " role: ", role, " path: ", kong.request.get_path())
end

return AdminRBACHandler
