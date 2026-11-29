const { test, expect } = require('@playwright/test');

test('Health progress dashboard opens successfully', async ({
  page
}, testInfo) => {

  const errors = [];

  page.on('pageerror', error => {
    errors.push(error.message);
  });

  await page.goto('/');

  await page.getByRole('tab', {
    name: 'Progress',
    exact: true
  }).click();

  await expect(
    page.getByRole('heading', {
      name: 'Choose your world.',
      exact: true
    })
  ).toBeHidden();

  await expect(
    page.getByRole('heading', { level: 1 })
  ).toBeVisible();

  console.log('\n=== PROGRESS DASHBOARD ===\n');
  console.log(await page.locator('body').innerText());

  console.log('\n=== ACCESSIBILITY SNAPSHOT ===\n');
  console.log(await page.locator('body').ariaSnapshot());

  await page.screenshot({
    path: testInfo.outputPath('progress-empty.png'),
    fullPage: true
  });

  expect(errors).toEqual([]);

  console.log('[PASS] Progress dashboard loaded');
});
