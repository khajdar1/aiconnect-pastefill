// The recorded run, which is what a reviewer with no AI account sees: each sample plays, says it is a recording, asks
// no AI, and needs no connection.

import { expect, test } from '@playwright/test';
import { SAMPLES } from '../src/demo/samples.ts';

for (const { tab, expected } of SAMPLES) {
  test(`the recorded run of “${tab}” plays and says what it is`, async ({ page }) => {
    const outside: string[] = [];
    page.on('request', (request) => {
      if (!request.url().startsWith('http://127.0.0.1') && !request.url().startsWith('data:')) {
        outside.push(request.url());
      }
    });
    await page.goto('/');
    await page.getByRole('button', { name: tab }).click();
    await page.getByRole('button', { name: 'Play a recorded run' }).click();
    await expect(page.getByText('No AI is being asked now.')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Playing the recording…' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: /fields filled/ })).toBeVisible({ timeout: 10_000 });
    const form = await page.evaluate(() => (
      Object.fromEntries(new FormData(document.querySelector('form')!)) as Record<string, string>
    ));
    const { reason, ...exact } = expected;
    expect(form).toMatchObject({ ...exact, iban: '', reason: expect.stringContaining(reason) });
    expect(outside).toEqual([]);
  });
}

test('the filled form, the result and the word that it is a recording are on the screen together', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Play a recorded run' }).click();
  await expect(page.locator('.outcome[data-phase=done]')).toBeAttached({ timeout: 10_000 });
  await expect(page.getByLabel('Full name', { exact: true })).toBeInViewport();
  await expect(page.getByText('Recorded run.').filter({ visible: true }).last()).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('12 fields filled.').filter({ visible: true }).last()).toBeInViewport({ ratio: 1 });
});

test('a changed text offers no recording', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Play a recorded run' })).toBeVisible();
  await page.getByLabel('Text to fill the form from').fill('Something else');
  await expect(page.getByRole('button', { name: 'Play a recorded run' })).toHaveCount(0);
});

test('on a desktop screen the whole claim stands beside the email after a fill', async ({ page, isMobile }) => {
  test.skip(isMobile, 'On a phone the claim is below the email.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Connect your AI' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Fill the form with my AI' })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Play a recorded run' }).click();
  await expect(page.locator('.outcome[data-phase=done]')).toBeAttached({ timeout: 10_000 });
  await expect(page.getByLabel('From', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'Send claim' })).toBeInViewport({ ratio: 1 });
});
