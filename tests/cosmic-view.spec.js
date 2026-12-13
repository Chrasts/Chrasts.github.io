const { test, expect } = require('@playwright/test');

test.describe('Optional Cosmic View v0.1', () => {
  test('uses canonical routes and preserves permanent mode preference', async ({ page }) => {
    await page.goto('/#atlas');
    await expect(page.locator('.cosmic-global-toggle')).toBeVisible();
    await page.locator('.cosmic-global-toggle').click();
    await expect(page.locator('body')).toHaveAttribute('data-cosmic', 'on');
    await expect(page.locator('#cosmic-stage')).toBeVisible();
    const atlas = await page.evaluate(() => window.ProfileCosmicView.snapshot());
    expect(atlas.scene).toBe('atlas');
    expect(atlas.objectCount).toBeGreaterThan(30);

    await page.locator('.cosmic-section-nav a[href="#experience"]').click();
    await expect(page).toHaveURL(/#experience$/);
    await expect(page.locator('.cosmic-object--comet')).toHaveCount(3);
    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-cosmic', 'on');
    await expect(page.locator('#cosmic-stage')).toBeVisible();
    await page.locator('.cosmic-global-toggle').click();
    await expect(page.locator('body')).toHaveAttribute('data-cosmic', 'off');
    await expect(page.locator('#cosmic-stage')).toBeHidden();
  });

  test('opens the same canonical Work project in the standard renderer', async ({ page }) => {
    await page.goto('/#work');
    await page.locator('.cosmic-global-toggle').click();
    await expect(page.locator('.cosmic-object--project')).toHaveCount(10);
    await page.locator('.cosmic-object[data-cosmic-id="project-insolvency"]').click();
    await expect(page).toHaveURL(/#work\/project\/insolvency$/);
    await expect(page.locator('.cosmic-detail')).toContainText('Insolvency Analysis');
    await page.locator('.cosmic-detail button', { hasText:'Inspect in standard view' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-cosmic', 'off');
    await expect(page.locator('body')).toHaveAttribute('data-graph-route','work/project/insolvency');
  });

  test('education trails use existing dated entities', async ({ page }) => {
    await page.goto('/#education');
    await page.locator('.cosmic-global-toggle').click();
    await expect(page.locator('.cosmic-object--comet')).toHaveCount(7);
    await page.locator('.cosmic-object[data-cosmic-id="charles-university"]').click();
    await expect(page.locator('.cosmic-detail')).toContainText('2022-09');
    await expect(page.locator('.cosmic-detail')).toContainText('2026-09');
  });
});
