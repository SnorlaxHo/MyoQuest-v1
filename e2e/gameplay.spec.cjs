const { test, expect } = require('@playwright/test');

const games = [
  {
    name: 'Robo Lift',
    forward: 'Bend arm',
    backward: 'Extend arm',
    angle: 'Elbow'
  },
  {
    name: 'Frog Leap',
    forward: 'Crouch frog',
    backward: 'Stand up',
    angle: 'Knee'
  }
];

for (const game of games) {
  test(`${game.name} completes six repetitions`, async ({
    page
  }, testInfo) => {

    test.setTimeout(150000);

    const errors = [];

    page.on('pageerror', error => {
      errors.push(error.message);
    });

    const button = name =>
      page.getByRole('button', {
        name,
        exact: true
      });

    try {
      await page.goto('/');

      // 1. Calibration
      await button(`Prepare ${game.name}`).click();
      await button('Capture starting position').click();
      await button('Capture movement').click();

      await expect(
        button('Enter world')
      ).toBeEnabled({ timeout: 15000 });

      await button('Enter world').click();

      await expect(button('Pause')).toBeVisible();

      // 2. Verify multimodal monitor is expanded by default
      await expect(button('Collapse signal monitor'))
        .toBeVisible({ timeout: 5000 });

      await expect(page.getByTestId('signal-monitor'))
        .toBeVisible({ timeout: 5000 });

      await expect(page.locator('body'))
        .toContainText('EMG 0–1 a.u.');

      await expect(page.locator('body'))
        .toContainText(`${game.angle} 0–180°`);

      await expect(page.locator('body'))
        .toContainText('Estimated phase');

      await page.screenshot({
        path: testInfo.outputPath('01-monitor.png'),
        fullPage: true
      });

      // 3. Perform six repetitions
      for (let rep = 1; rep <= 6; rep++) {

        await expect(button(game.forward))
          .toBeEnabled({ timeout: 10000 });

        await button(game.forward).click();

        // Allow simulated movement and peak hold.
        await page.waitForTimeout(1500);

        await expect(button(game.backward))
          .toBeEnabled();

        if (rep === 1) {
          await page.screenshot({
            path: testInfo.outputPath('02-active.png'),
            fullPage: true
          });
        }

        await button(game.backward).click();

        // Confirm scoring before starting next rep.
        if (rep < 6) {
          await expect(page.locator('body'))
            .toContainText(`${rep} / 6`, {
              timeout: 10000
            });

          await expect(page.locator('body'))
            .toContainText(`${rep * 100} pts`);
        } else {
          await expect(button('Play again'))
            .toBeVisible({ timeout: 15000 });
        }

        console.log(
          `[PASS] ${game.name}: repetition ${rep}/6`
        );
      }

      // 4. Verify completed session
      await expect(page.locator('body'))
        .toContainText(/6\s*\/\s*6/);

      await expect(page.locator('body'))
        .toContainText(/600/);

      console.log(`\n=== ${game.name} FINAL RESULTS ===`);
      console.log(await page.locator('body').innerText());

      console.log('\n=== ACCESSIBILITY SNAPSHOT ===');
      console.log(await page.locator('body').ariaSnapshot());

      await page.screenshot({
        path: testInfo.outputPath('03-results.png'),
        fullPage: true
      });


      // 5. Verify individual repetition analysis.
      for (let rep = 1; rep <= 6; rep++) {
        await button('Inspect repetition ' + rep).click();

        await expect(page.getByText(
          'Repetition ' + rep + ' phase breakdown',
          { exact: true }
        )).toBeVisible();

        await expect(page.locator('body'))
          .toContainText('Accepted samples');

        await expect(page.locator('body'))
          .toContainText('Excluded intervals');

        console.log('[PASS] ' + game.name +
          ': detailed analysis ' + rep + '/6');
      }

      await page.screenshot({
        path: testInfo.outputPath('04-rep-detail.png'),
        fullPage: true
      });

      await button('Session').click();

      await expect(page.getByText(
        'Session phase breakdown',
        { exact: true }
      )).toBeVisible();

      // 6. Verify session history.
      const history = page.getByRole('tab', {
        name: 'History',
        exact: true
      });

      const saved = button(
        'View ' + game.name + ' session'
      );

      await history.click();
      await expect(saved).toHaveCount(1);

      await expect(page.locator('body'))
        .toContainText('1 saved session');

      await saved.click();

      await expect(page.locator('body'))
        .toContainText('Inside your repetitions');

      await expect(button('Inspect repetition 6'))
        .toBeVisible();

      console.log('[PASS] Session stored in History');

      // 7. Verify persistence after browser reload.
      await page.reload();

      await history.click();
      await expect(saved).toHaveCount(1);
      await saved.click();

      await button('Inspect repetition 6').click();

      await expect(page.getByText(
        'Repetition 6 phase breakdown',
        { exact: true }
      )).toBeVisible();

      await expect(page.locator('body'))
        .toContainText('Simulated EMG');

      await page.screenshot({
        path: testInfo.outputPath('05-history-restored.png'),
        fullPage: true
      });

      console.log('[PASS] History restored after reload');
      console.log('[PASS] Nested analytics preserved');


      // 8. Verify health progress aggregation.
      const progress = page.getByRole('tab', {
        name: 'Progress',
        exact: true
      });

      const body = page.locator('body');

      await progress.click();

      await expect(page.getByRole('heading', {
        name: 'Your progress.',
        exact: true
      })).toBeVisible();

      await button(game.name).click();
      await button('Simulation').click();

      await expect.poll(() => body.innerText())
        .toMatch(/1\s+Sessions this week/);

      await expect.poll(() => body.innerText())
        .toMatch(/6\s+Valid reps this week/);

      await expect.poll(() => body.innerText())
        .toMatch(/6\s+Valid reps in saved history/);

      console.log('[PASS] Weekly session count: 1');
      console.log('[PASS] Weekly valid repetitions: 6');
      console.log('[PASS] Saved valid repetitions: 6');

      console.log('=== POPULATED PROGRESS ===');
      console.log(await body.ariaSnapshot());

      // 9. Verify weekly goal.
      const initialGoal = page.getByText(
        'Set goal · 1 session',
        { exact: true }
      );

      await expect(initialGoal).toBeVisible();

      await button('Increase weekly goal').click();

      await expect(initialGoal).toBeHidden();

      const goalState = await body.innerText();

      console.log('=== WEEKLY GOAL SET ===');
      console.log(await body.ariaSnapshot());

      await page.screenshot({
        path: testInfo.outputPath('06-progress-goal.png'),
        fullPage: true
      });

      // 10. Verify exercise and input mode isolation.
      const otherGame = game.name === 'Robo Lift'
        ? 'Frog Leap'
        : 'Robo Lift';

      await button(otherGame).click();

      await expect.poll(() => body.innerText())
        .toMatch(/0\s+Sessions this week/);

      await expect(initialGoal).toBeVisible();

      console.log('[PASS] Exercise history and goal isolation');

      await button(game.name).click();
      await button('Live MediaPipe').click();

      await expect.poll(() => body.innerText())
        .toMatch(/0\s+Valid reps this week/);

      await expect(initialGoal).toBeVisible();

      console.log('[PASS] Input mode history and goal isolation');

      await button('Simulation').click();

      await expect.poll(() => body.innerText())
        .toBe(goalState);

      // 11. Verify goal persistence.
      await page.reload();
      await progress.click();
      await button(game.name).click();
      await button('Simulation').click();

      await expect.poll(() => body.innerText())
        .toBe(goalState);

      console.log('[PASS] Weekly goal restored after reload');

      await page.screenshot({
        path: testInfo.outputPath('07-progress-restored.png'),
        fullPage: true
      });


      // 12. Verify actual report downloads.
      await expect(body)
        .toContainText('1 of 1 sessions');

      await button('View ' + game.name + ' session').click();

      await expect(button('Export CSV')).toBeVisible();
      await expect(button('Export PDF')).toBeVisible();

      const exportFs = require('node:fs');

      // CSV download
      const csvPending = page.waitForEvent('download', {
        timeout: 15000
      });

      await button('Export CSV').click();

      const csvDownload = await csvPending;
      const csvPath = testInfo.outputPath('session.csv');

      await csvDownload.saveAs(csvPath);

      expect(await csvDownload.failure()).toBeNull();
      expect(csvDownload.suggestedFilename())
        .toMatch(/\.csv$/i);

      const csvText = exportFs.readFileSync(csvPath, 'utf8');

      expect(csvText.trim().length).toBeGreaterThan(0);

      console.log('[PASS] CSV downloaded');
      console.log('CSV filename: ' +
        csvDownload.suggestedFilename());
      console.log('CSV bytes: ' +
        exportFs.statSync(csvPath).size);
      console.log('=== CSV CONTENT ===');
      console.log(csvText);

      // PDF download
      const pdfPending = page.waitForEvent('download', {
        timeout: 15000
      });

      await button('Export PDF').click();

      const pdfDownload = await pdfPending;
      const pdfPath = testInfo.outputPath('session.pdf');

      await pdfDownload.saveAs(pdfPath);

      expect(await pdfDownload.failure()).toBeNull();
      expect(pdfDownload.suggestedFilename())
        .toMatch(/\.pdf$/i);

      const pdfBytes = exportFs.readFileSync(pdfPath);

      expect(pdfBytes.subarray(0, 5).toString())
        .toBe('%PDF-');

      expect(pdfBytes.subarray(-1024).toString())
        .toContain('%%EOF');

      console.log('[PASS] PDF downloaded');
      console.log('[PASS] PDF file signature verified');
      console.log('PDF filename: ' +
        pdfDownload.suggestedFilename());
      console.log('PDF bytes: ' + pdfBytes.length);

      console.log('CSV saved: ' + csvPath);
      console.log('PDF saved: ' + pdfPath);

      expect(errors).toEqual([]);

    } catch (error) {
      console.log('\n=== FAILURE SCREEN ===');
      if (!page.isClosed()) {
        try {
          console.log(await page.locator('body').ariaSnapshot({
            timeout: 2000
          }));
        } catch {}
      }
      throw error;
    }
  });
}
