const { test, expect } = require('@playwright/test');

for (const game of ['Robo Lift', 'Frog Leap']) {
  test(`${game} calibration and game entry`, async ({
    page
  }, testInfo) => {

    const errors = [];

    page.on('pageerror', error => {
      errors.push(error.message);
    });

    try {
      await page.goto('/');

      await page.getByRole('button', {
        name: `Prepare ${game}`,
        exact: true
      }).click();

      // 1. Capture starting position
      const rest = page.getByRole('button', {
        name: 'Capture starting position',
        exact: true
      });

      await expect(rest).toBeEnabled();
      await rest.click();

      // 2. Capture movement position
      const work = page.getByRole('button', {
        name: /^capture (?!starting position$)/i
      });

      await expect(work).toBeVisible({
        timeout: 15000
      });

      await expect(work).toBeEnabled();

      console.log(`\n=== ${game}: START POSITION CAPTURED ===`);
      console.log(await page.locator('body').ariaSnapshot());

      await work.click();

      // 3. Complete calibration
      const start = page.getByRole('button', {
        name: /^(start|play|begin|enter)\b/i
      });

      await expect(start).toBeVisible({
        timeout: 15000
      });

      await expect(start).toBeEnabled();

      console.log(`\n=== ${game}: CALIBRATION COMPLETE ===`);
      console.log(await page.locator('body').ariaSnapshot());

      await page.screenshot({
        path: testInfo.outputPath('calibration-ready.png'),
        fullPage: true
      });

      // 4. Enter game
      await start.click();

      await expect(
        page.getByRole('button', {
          name: 'Pause',
          exact: true
        })
      ).toBeVisible();

      console.log(`\n=== ${game}: GAME SCREEN ===`);
      console.log(await page.locator('body').innerText());
      console.log(await page.locator('body').ariaSnapshot());

      await page.screenshot({
        path: testInfo.outputPath('game-start.png'),
        fullPage: true
      });

      expect(errors).toEqual([]);

    } catch (error) {
      console.log('\n=== FAILURE SCREEN ===');
      console.log(await page.locator('body').ariaSnapshot());
      throw error;
    }
  });
}
