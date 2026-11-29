const { test, expect } = require('@playwright/test');

for (const game of ['Robo Lift', 'Frog Leap']) {
  test(`${game} preparation opens successfully`, async ({
    page
  }, testInfo) => {

    const errors = [];

    page.on('pageerror', error => {
      errors.push(error.message);
    });

    await page.goto('/');

    const button = page.getByRole('button', {
      name: `Prepare ${game}`,
      exact: true
    });

    await expect(button).toBeVisible();
    await button.click();

    await expect(button).toBeHidden();

    await expect(
      page.getByRole('heading', {
        name: game,
        exact: true
      })
    ).toBeVisible();

    console.log(`\n=== ${game} PREPARATION ===\n`);

    console.log(
      await page.locator('body').innerText()
    );

    console.log('\n=== ACCESSIBILITY SNAPSHOT ===\n');

    console.log(
      await page.locator('body').ariaSnapshot()
    );

    await page.screenshot({
      path: testInfo.outputPath('preparation.png'),
      fullPage: true
    });

    expect(errors).toEqual([]);
  });
}
