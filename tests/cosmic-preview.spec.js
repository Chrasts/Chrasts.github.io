const { test, expect } = require('@playwright/test');

test('dedicated Cosmic preview injects the experimental renderer without changing production Home', async ({ page }) => {
  await page.goto('/cosmic-preview/#atlas');
  await expect(page.locator('#preview-status')).toBeHidden({timeout: 15000});
  const embedded = page.frameLocator('#preview-portfolio');
  await expect(embedded.locator('body')).toHaveAttribute('data-cosmic', 'on');
  await expect(embedded.locator('#cosmic-stage')).toBeVisible();
  expect(await embedded.locator('.cosmic-object').count()).toBeGreaterThan(30);

  await embedded.locator('.cosmic-section-nav a[href="#work"]').click();
  await expect(embedded.locator('.cosmic-object--project')).toHaveCount(10);
  await expect(embedded.locator('.cosmic-scene-title')).toContainText('Work');
  await expect(page).toHaveURL(/#work$/);
});
