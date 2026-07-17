import { test, expect } from '@playwright/test';

test.describe('Price Lists', () => {
  test('should open New Price List modal', async ({ page }) => {
    // Navigate to tools/price lists page
    await page.goto('/utility-hub');
    
    if (page.url().includes('login')) {
      test.skip(true, 'Test requires authentication. Please configure global setup.');
    }

    // Usually you navigate to the specific tool or price lists page directly
    // Assuming /utility/price-lists is a valid route
    await page.goto('/utility/price-lists');

    // Wait for the New Price List button
    const newPriceListBtn = page.getByRole('button', { name: /new price list/i }).or(page.locator('button').filter({ hasText: 'New Price List' }));
    await expect(newPriceListBtn).toBeVisible({ timeout: 10000 });
    
    // Click the button
    await newPriceListBtn.click();
    
    // Expect the modal to appear
    await expect(page.locator('h2').filter({ hasText: 'Create Price List' })).toBeVisible();
  });
});
