import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('should login successfully with valid credentials', async ({ page }) => {
    // Navigate to the app root, which should redirect to /login if not authenticated
    await page.goto('/');

    // Wait for the login page to load (checking for the email input)
    await expect(page.locator('input[type="email"]')).toBeVisible();

    // Fill in the credentials
    await page.locator('input[type="email"]').fill('admin@master.com');
    await page.locator('input[type="password"]').fill('password');

    // Click the submit button
    await page.locator('button[type="submit"]').click();

    // After login, we should be redirected to the dashboard and see the sidebar
    // Wait for a sidebar item or a dashboard element to appear
    await expect(page.locator('nav').filter({ hasText: 'Dashboard' })).toBeVisible({ timeout: 10000 });
    
    // Verify the URL is /dashboard (or similar, depends on the default route)
    await expect(page).toHaveURL(/.*\/dashboard.*/);
  });
});
