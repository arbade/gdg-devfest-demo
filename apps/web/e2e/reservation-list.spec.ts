import { test, expect } from '@playwright/test';

test.describe('Reservation List E2E', () => {
  test('should display reservation list with filtering and sorting', async ({ page }) => {
    // Navigate to dashboard reservations page
    await page.goto('/dashboard/reservations');

    // Wait for the page to load
    await page.waitForSelector('[data-testid="reservations-table"]');

    // Verify table headers are present
    await expect(page.locator('th').filter({ hasText: 'Time' })).toBeVisible();
    await expect(page.locator('th').filter({ hasText: 'Guest' })).toBeVisible();
    await expect(page.locator('th').filter({ hasText: 'Party' })).toBeVisible();
    await expect(page.locator('th').filter({ hasText: 'Table' })).toBeVisible();
    await expect(page.locator('th').filter({ hasText: 'Status' })).toBeVisible();
    await expect(page.locator('th').filter({ hasText: 'Contact' })).toBeVisible();

    // Test sorting functionality
    const timeHeader = page.locator('th').filter({ hasText: 'Time' });
    await timeHeader.click();
    // Verify sort indicator appears
    await expect(timeHeader.locator('[data-testid="sort-asc"]')).toBeVisible();

    // Test filtering
    await page.fill('[data-testid="search-input"]', 'John');
    await page.click('[data-testid="apply-filters"]');

    // Verify filtered results
    await expect(page.locator('[data-testid="reservation-row"]').first()).toContainText('John');
  });

  test('should handle real-time updates', async ({ page }) => {
    await page.goto('/dashboard/reservations');

    // Verify WebSocket connection indicator
    await expect(page.locator('[data-testid="connection-status"]')).toContainText('Live');

    // Wait for any real-time updates (this would need backend simulation in real E2E)
    // For now, just verify the connection status updates
    await expect(page.locator('[data-testid="connection-status"]')).toBeVisible();
  });

  test('should handle pagination', async ({ page }) => {
    await page.goto('/dashboard/reservations');

    // Check for pagination controls
    const nextButton = page.locator('[data-testid="pagination-next"]');
    if (await nextButton.isVisible()) {
      await nextButton.click();
      // Verify page changed
      await expect(page.locator('[data-testid="current-page"]')).toContainText('2');
    }
  });
});
