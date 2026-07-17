import { test, expect } from '@playwright/test';

test.describe('Vendors', () => {
  test('should open Add Vendor modal', async ({ page }) => {
    // Navigate to vendors page
    await page.goto('/vendors');
    
    // Check if redirect to login happens. If we are logged in, we stay on /vendors
    if (page.url().includes('login')) {
      test.skip(true, 'Test requires authentication. Please configure global setup.');
    }

    // Wait for the New Vendor button
    const newVendorBtn = page.getByRole('button', { name: /new vendor/i }).or(page.locator('button').filter({ hasText: 'New Vendor' }));
    await expect(newVendorBtn).toBeVisible({ timeout: 10000 });
    
    // Click the button
    await newVendorBtn.click();
    
    // Expect the modal to appear
    await expect(page.getByRole('heading', { name: 'Add New Vendor' }).or(page.locator('h2').filter({ hasText: 'New Vendor' }))).toBeVisible();
  });
});
