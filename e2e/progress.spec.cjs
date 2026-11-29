const { test, expect } = require('@playwright/test');

test('Health progress dashboard opens successfully', async ({
  page
}, testInfo) => {

  const errors = [];

  page.on('pageerror', error => {
    errors.push(error.message);
  });

  await page.goto('/');

  await expect(
    page.getByRole('tablist')
  ).toBeVisible();

  await expect(
    page.getByRole('tab', { name: 'Arcade', exact: true })
  ).toHaveAttribute('aria-selected', 'true');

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

  await expect(
    page.getByRole('tab', { name: 'Progress', exact: true })
  ).toHaveAttribute('aria-selected', 'true');

  await expect(
    page.getByRole('tab', { name: 'Arcade', exact: true })
  ).toHaveAttribute('aria-selected', 'false');

  await expect(
    page.getByRole('heading', { name: 'Your progress.', exact: true })
  ).toBeVisible();

  await expect(
    page.getByText('Pose simulated · EMG simulated', { exact: true })
  ).toBeVisible();

  console.log('[PASS] Navigation accessibility');
  console.log('[PASS] Default progress mode matches app mode');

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
