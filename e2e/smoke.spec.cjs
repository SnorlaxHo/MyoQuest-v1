const { test, expect } = require('@playwright/test');

test('MyoQuest v1 launches successfully', async ({ page }, testInfo) => {
  const errors = [];

  page.on('pageerror', error => {
    errors.push(error.message);
  });

  const response = await page.goto('/', {
    waitUntil: 'domcontentloaded'
  });

  expect(response?.ok()).toBeTruthy();

  await expect(page.locator('body')).toContainText(
    /MyoQuest/i,
    { timeout: 30000 }
  );

  await expect(page.locator('body')).toContainText(/Robo Lift/i);
  await expect(page.locator('body')).toContainText(/Frog Leap/i);

  console.log('\n=== PAGE CONTENT ===\n');
  console.log(await page.locator('body').innerText());

  console.log('\n=== ACCESSIBILITY SNAPSHOT ===\n');
  console.log(await page.locator('body').ariaSnapshot());

  await page.screenshot({
    path: testInfo.outputPath('01-home.png'),
    fullPage: true
  });

  expect(errors).toEqual([]);
});
