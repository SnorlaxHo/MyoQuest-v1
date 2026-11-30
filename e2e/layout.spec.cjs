const { test, expect } = require('@playwright/test');

const viewports = [
  { width: 1180, height: 820 },
  { width: 1024, height: 768 }
];

const games = [
  {
    name: 'Robo Lift',
    forward: 'Bend arm',
    backward: 'Extend arm'
  },
  {
    name: 'Frog Leap',
    forward: 'Crouch frog',
    backward: 'Stand up'
  }
];

for (const viewport of viewports) {
  for (const game of games) {

    test(`${game.name} layout ${viewport.width}x${viewport.height}`,
      async ({ page }, testInfo) => {

      test.setTimeout(120000);

      const errors = [];
      page.on('pageerror', e => errors.push(e.message));

      await page.setViewportSize(viewport);

      const button = name =>
        page.getByRole('button', { name, exact: true });

      const tab = name =>
        page.getByRole('tab', { name, exact: true });

      async function checkLayout(stage) {
        const metrics = await page.evaluate(() => ({
          viewport: window.innerWidth,
          document: document.documentElement.scrollWidth,
          body: document.body.scrollWidth
        }));

        console.log(stage, JSON.stringify(metrics));

        expect(metrics.document)
          .toBeLessThanOrEqual(metrics.viewport + 2);

        expect(metrics.body)
          .toBeLessThanOrEqual(metrics.viewport + 2);

        await page.screenshot({
          path: testInfo.outputPath(stage + '.png'),
          fullPage: true
        });

        console.log('[PASS] ' + stage);
      }

      async function checkButton(name) {
        const target = button(name);

        await expect(target).toBeVisible();
        await target.scrollIntoViewIfNeeded();
        await expect(target).toBeInViewport({
          ratio: 0.95
        });
      }

      // 1. Arcade
      await page.goto('/');

      await checkButton('Prepare ' + game.name);
      await checkLayout('01-arcade');

      // 2. Preparation
      await button('Prepare ' + game.name).click();

      await expect(button('Capture starting position'))
        .toBeInViewport({ratio:0.95});

      await expect(page.getByTestId('preparation-dashboard'))
        .toBeInViewport({ratio:0.99});

      await checkButton('Capture starting position');
      await checkLayout('02-preparation');

      await button('Capture starting position').click();
      await button('Capture movement').click();
      await button('Enter world').click();

      // 3. Game and signal monitor
      await expect(button(game.forward)).toBeEnabled();

      await expect(button('Pause'))
        .toBeInViewport({ratio:0.95});

      await expect(button(game.forward))
        .toBeInViewport({ratio:0.95});

      await expect(page.getByTestId('game-dashboard'))
        .toBeInViewport({ratio:0.99});

      await checkButton('Pause');
      await checkButton(game.forward);
      await checkLayout('03-game');

      await expect(button('Collapse signal monitor'))
        .toBeInViewport({ratio:0.95});

      await expect(page.getByTestId('signal-monitor'))
        .toBeInViewport({ratio:0.99});

      await button('Collapse signal monitor').click();
      await button('Expand signal monitor').click();

      await expect(page.getByTestId('signal-monitor'))
        .toBeInViewport({ratio:0.99});

      await expect(page.locator('body'))
        .toContainText('EMG 0–1 a.u.');

      await checkButton(game.forward);
      await checkLayout('04-monitor');

      // 4. Complete six repetitions
      for (let rep = 1; rep <= 6; rep++) {
        await expect(button(game.forward)).toBeEnabled();
        await button(game.forward).click();

        await page.waitForTimeout(1500);

        await button(game.backward).click();

        if (rep < 6) {
          await expect(page.locator('body'))
            .toContainText(rep + ' / 6');
        } else {
          await expect(button('Play again')).toBeVisible();
        }
      }

      // 5. Results
      await checkLayout('05-results');

      await checkButton('Inspect repetition 6');
      await button('Inspect repetition 6').click();
      await checkLayout('06-rep-detail');

      await checkButton('Export CSV');
      await checkButton('Export PDF');
      await checkLayout('07-export-buttons');

      // 6. Progress
      await tab('Progress').click();

      await expect(page.getByRole('heading', {
        name: 'Your progress.',
        exact: true
      })).toBeVisible();

      await button(game.name).click();
      await button('Simulation').click();

      await checkButton('Increase weekly goal');
      await checkLayout('08-progress');

      expect(errors).toEqual([]);

      console.log('[PASS] LAYOUT COMPLETE: ' +
        game.name + ' ' +
        viewport.width + 'x' + viewport.height);
    });
  }
}
