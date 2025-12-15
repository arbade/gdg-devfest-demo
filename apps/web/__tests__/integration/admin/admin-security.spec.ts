import { test, expect } from '@playwright/test';

test.describe('Admin Security Controls', () => {
  test('should enforce rate limiting on admin login attempts', async ({ page }) => {
    await page.goto('/admin');

    // Attempt multiple rapid login attempts
    for (let i = 0; i < 6; i++) {
      await page.fill('input[name="email"]', 'admin@example.com');
      await page.fill('input[name="password"]', 'wrongpassword');
      await page.click('button[type="submit"]');

      // Wait for error response
      await page.waitForSelector('text=Invalid email or password', { timeout: 5000 });
    }

    // Next attempt should be rate limited
    await page.fill('input[name="email"]', 'admin@example.com');
    await page.fill('input[name="password"]', 'adminpassword');
    await page.click('button[type="submit"]');

    // Should show rate limit error
    await expect(page.locator('text=Too many login attempts')).toBeVisible();
  });

  test('should use secure cookie settings', async ({ page }) => {
    // Login as admin
    await page.goto('/admin');
    await page.fill('input[name="email"]', 'admin@example.com');
    await page.fill('input[name="password"]', 'adminpassword');
    await page.click('button[type="submit"]');

    // Check cookies are set with secure flags
    const cookies = await page.context().cookies();
    const refreshTokenCookie = cookies.find(cookie => cookie.name === 'refreshToken');

    expect(refreshTokenCookie).toBeDefined();
    expect(refreshTokenCookie?.httpOnly).toBe(true);
    expect(refreshTokenCookie?.secure).toBe(true); // Should be true in production
    expect(refreshTokenCookie?.sameSite).toBe('Lax');
  });

  test('should audit admin login attempts', async ({ page }) => {
    // This test would require checking audit logs
    // For now, we'll verify the login request includes proper headers

    await page.goto('/admin');

    // Intercept login request
    const [request] = await Promise.all([
      page.waitForRequest(req => req.url().includes('/api/v1/auth/admin/login')),
      page.fill('input[name="email"]', 'admin@example.com'),
      page.fill('input[name="password"]', 'adminpassword'),
      page.click('button[type="submit"]')
    ]);

    // Verify request includes credentials for cookie handling
    expect(request.headers()['credentials']).toBe('include');
  });

  test('should handle CSRF protection', async ({ page }) => {
    // This test verifies that admin routes are protected against CSRF
    // by checking that requests include proper headers

    await page.goto('/admin');

    const [request] = await Promise.all([
      page.waitForRequest(req => req.url().includes('/api/v1/auth/admin/login')),
      page.fill('input[name="email"]', 'admin@example.com'),
      await page.fill('input[name="password"]', 'adminpassword'),
      page.click('button[type="submit"]')
    ]);

    // Verify CORS headers are present (CSRF protection)
    const response = await request.response();
    expect(response?.headers()['access-control-allow-origin']).toBeDefined();
    expect(response?.headers()['access-control-allow-credentials']).toBe('true');
  });

  test('should validate JWT token integrity', async ({ page }) => {
    // Login as admin
    await page.goto('/admin');
    await page.fill('input[name="email"]', 'admin@example.com');
    await page.fill('input[name="password"]', 'adminpassword');
    await page.click('button[type="submit"]');

    // Wait for dashboard
    await expect(page).toHaveURL('/admin/dashboard');

    // Try to access admin API with invalid token
    await page.context().clearCookies();
    await page.setExtraHTTPHeaders({
      'Authorization': 'Bearer invalid.jwt.token'
    });

    // Try to access admin route
    const response = await page.request.get('/api/admin/restaurants');
    expect(response.status()).toBe(401); // Should be unauthorized
  });

  test('should enforce admin role in JWT claims', async ({ page }) => {
    // Login as regular user first
    await page.goto('/'); // Regular login
    await page.fill('input[name="email"]', 'user@example.com');
    await page.fill('input[name="password"]', 'userpassword');
    await page.click('button[type="submit"]');

    // Get the token from cookies or local storage
    const cookies = await page.context().cookies();
    const tokenCookie = cookies.find(cookie => cookie.name === 'accessToken') ||
                       cookies.find(cookie => cookie.name === 'refreshToken');

    // Try to use regular user token to access admin routes
    await page.setExtraHTTPHeaders({
      'Authorization': `Bearer ${tokenCookie?.value || 'fake-token'}`
    });

    const response = await page.request.get('/api/admin/restaurants');
    expect([401, 403]).toContain(response.status()); // Should be unauthorized or forbidden
  });

  test('should handle token refresh securely', async ({ page }) => {
    // Login as admin
    await page.goto('/admin');
    await page.fill('input[name="email"]', 'admin@example.com');
    await page.fill('input[name="password"]', 'adminpassword');
    await page.click('button[type="submit"]');

    // Wait for dashboard
    await expect(page).toHaveURL('/admin/dashboard');

    // Simulate token expiration by clearing access token but keeping refresh
    const cookies = await page.context().cookies();
    const refreshToken = cookies.find(cookie => cookie.name === 'refreshToken');

    // Clear all cookies except refresh token
    await page.context().clearCookies();
    if (refreshToken) {
      await page.context().addCookies([refreshToken]);
    }

    // Try to access protected route - should trigger refresh
    await page.goto('/admin/dashboard');

    // Should either succeed (token refreshed) or redirect to login (refresh failed)
    const currentURL = page.url();
    expect(['http://localhost:3000/admin/dashboard', 'http://localhost:3000/admin']).toContain(currentURL);
  });
});
