import { expect, test } from './support/fixtures';

test('a tela de espera tem animação e respeita o movimento reduzido', async ({ page }) => {
  let release = () => {};
  const pendingChunks = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/*.chunk.js', async route => {
    await pendingChunks;
    await route.continue();
  });

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  try {
    await page.goto('/', { waitUntil: 'commit' });
    const status = page.getByRole('status').filter({ hasText: 'Carregando' });
    await expect(status).toBeVisible();
    const spinner = status.locator('svg');
    await expect(spinner).toHaveCSS('animation-name', 'spin');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(spinner).toHaveCSS('animation-duration', '0s');
  } finally {
    release();
  }

  const hero = page.locator('.home-hero');
  await expect(hero).toBeVisible();
  await expect(hero).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(hero).toHaveCSS('animation-name', 'screen-appear');
});

