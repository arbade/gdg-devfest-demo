/**
 * Response DTO for logout endpoint
 *
 * NOTE: This DTO is intentionally empty because logout returns 204 No Content.
 * It exists for:
 * 1. Consistency with other endpoint DTO pairs (e.g., LoginDto/LoginResponseDto)
 * 2. Swagger documentation completeness
 * 3. Future extensibility if we add response body (e.g., for success message)
 *
 * Currently NOT used in controller - 204 responses have no body.
 * @see AuthController.logout() returns Promise<void>
 */
export class LogoutResponseDto {
  // Empty - 204 No Content has no response body
  // If we ever change to 200 OK with a message, add properties here
}
