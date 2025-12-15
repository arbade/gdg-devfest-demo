import { test, expect } from '@playwright/test';

test.describe('Admin Authentication Flow', () => {
  test('should redirect non-admin users to admin login', async ({ page }) => {
    // Navigate to admin dashboard without authentication
    await page.goto('/admin/dashboard');

    // Should redirect to admin login page
    await expect(page).toHaveURL('/admin');
    await expect(page.locator('h1')).toContainText('Admin Portal');
  });

  test('should show admin login form', async ({ page }) => {
    await page.goto('/admin');

    // Check form elements are present
    await expect(page.locator('h1')).toContainText('Admin Portal');
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toContainText('Sign In as Admin');

    // Check security messaging
    await expect(page.locator('text=This portal is restricted to authorized administrators only')).toBeVisible();
  });

  test('should handle invalid admin credentials', async ({ page }) => {
    await page.goto('/admin');

    // Fill in invalid credentials
    await page.fill('input[name="email"]', 'invalid@admin.com');
    await page.fill('input[name="password"]', 'wrongpassword');

    // Submit form
    await page.click('button[type="submit"]');

    // Should show error message
    await expect(page.locator('text=Invalid email or password')).toBeVisible();
  });

  test('should handle non-admin user attempting admin login', async ({ page }) => {
    await page.goto('/admin');

    // Fill in regular user credentials
    await page.fill('input[name="email"]', 'user@example.com');
    await page.fill('input[name="password"]', 'userpassword');

    // Submit form
    await page.click('button[type="submit"]');

    // Should show access denied error
    await expect(page.locator('text=Access denied: admin role required')).toBeVisible();
  });

  test('should redirect to dashboard after successful admin login', async ({ page }) => {
    await page.goto('/admin');

    // Fill in valid admin credentials
    await page.fill('input[name="email"]', 'admin@example.com');
    await page.fill('input[name="password"]', 'adminpassword');

    // Submit form
    await page.click('button[type="submit"]');

    // Should redirect to admin dashboard
    await expect(page).toHaveURL('/admin/dashboard');
    await expect(page.locator('h1')).toContainText('Admin Dashboard');
  });

  test('should maintain admin session across page reloads', async ({ page }) => {
    // Login as admin
    await page.goto('/admin');
    await page.fill('input[name="email"]', 'admin@example.com');
    await page.fill('input[name="password"]', 'adminpassword');
    await page.click('button[type="submit"]');

    // Wait for redirect to dashboard
    await expect(page).toHaveURL('/admin/dashboard');

    // Reload page
    await page.reload();

    // Should still be on dashboard (session maintained)
    await expect(page).toHaveURL('/admin/dashboard');
    await expect(page.locator('h1')).toContainText('Admin Dashboard');
  });

  test('should handle session expiration', async ({ page }) => {
    // This test would require mocking token expiration
    // For now, we'll test the logout functionality

    // Login as admin
    await page.goto('/admin');
    await page.fill('input[name="email"]', 'admin@example.com');
    await page.fill('input[name="password"]', 'adminpassword');
    await page.click('button[type="submit"]');

    // Wait for dashboard
    await expect(page).toHaveURL('/admin/dashboard');

    // Simulate logout (this would be a logout button in real implementation)
    // For now, we'll test that accessing admin routes without auth redirects
    await page.context().clearCookies();
    await page.goto('/admin/dashboard');

    // Should redirect to login
    await expect(page).toHaveURL('/admin');
  });

  test('should be accessible with keyboard navigation', async ({ page }) => {
    await page.goto('/admin');

    // Tab through form elements
    await page.keyboard.press('Tab'); // Focus email input
    await expect(page.locator('input[name="email"]')).toBeFocused();

    await page.keyboard.press('Tab'); // Focus password input
    await expect(page.locator('input[name="password"]')).toBeFocused();

    await page.keyboard.press('Tab'); // Focus password toggle
    // Focus should be on the toggle button

    await page.keyboard.press('Tab'); // Focus submit button
    await expect(page.locator('button[type="submit"]')).toBeFocused();
  });

  test('should handle network errors gracefully', async ({ page }) => {
    // Mock network failure by blocking requests
    await page.route('**/api/v1/auth/admin/login', route => route.abort());

    await page.goto('/admin');

    await page.fill('input[name="email"]', 'admin@example.com');
    await page.fill('input[name="password"]', 'adminpassword');
    await page.click('button[type="submit"]');

    // Should show network error message
    await expect(page.locator('text=Unable to connect to the server')).toBeVisible();

    // Should show retry option
    await expect(page.locator('text=Try again')).toBeVisible();
  });

  test('should prevent access to admin routes for non-admin users', async ({ page }) => {
    // First login as regular user (assuming there's a regular login page)
    await page.goto('/'); // Regular login
    await page.fill('input[name="email"]', 'user@example.com');
    await page.fill('input[name="password"]', 'userpassword');
    await page.click('button[type="submit"]');

    // Try to access admin dashboard
    await page.goto('/admin/dashboard');

    // Should redirect to admin login
    await expect(page).toHaveURL('/admin');
  });
});
