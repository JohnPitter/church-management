import { expect, login, test, users } from './support/fixtures';

test('O versículo continua legível se uma miniatura quebrar ou se a consulta falhar', async ({ page }) => {
  await page.route('**/getDailyReading', route => route.abort());
  await login(page, await users.admin());
  await page.route('**/getVerseVideos', route => route.fulfill({ json: { result: [{
    title: 'Vídeo de teste', publisher: 'Equipe', duration: 60,
    url: 'https://www.bible.com/pt/videos/1-teste', thumbnail: 'https://example.test/thumbnail.jpg'
  }] } }));
  const image = page.waitForRequest('https://example.test/thumbnail.jpg');
  await page.route('https://example.test/thumbnail.jpg', route => route.abort());
  await page.goto('/painel');
  await image;
  await expect(page.locator('.verse-videos')).toHaveCount(0);
  await expect(page.locator('.dashboard-verse blockquote')).toBeVisible();
  await page.route('**/getVerseVideos', route => route.abort());
  await page.goto('/admin');
  await expect(page.getByRole('button', { name: 'Ler contexto completo' })).toBeVisible();
  await expect(page.locator('.verse-videos')).toHaveCount(0);
});

test('Bible.com fornece as capas reais dos painéis e da página inicial', async ({ page }) => {
  test.skip(!process.env.CHECK_BIBLE_COM, 'Depende do catálogo externo ao vivo');
  test.setTimeout(100000);
  await login(page, await users.admin());
  await page.route('**/getDailyReading', route => route.abort());
  await page.clock.setFixedTime(new Date('2026-01-11T15:00:00Z'));
  await page.goto('/admin');
  await page.setViewportSize({ width: 320, height: 650 });
  await page.getByRole('button', { name: 'Ler contexto completo' }).click();
  const dialog = page.getByRole('dialog', { name: 'Romanos 5 · NTLH' });
  await expect(dialog.locator('sup')).toHaveCount(21, { timeout: 18000 });
  await expect(dialog.locator('[aria-current] sup')).toHaveText('8');
  await expect(dialog.locator('[aria-current]')).toBeInViewport();
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  if (process.env.VERSE_PREVIEW) await dialog.screenshot({ path: process.env.VERSE_PREVIEW + '/capitulo-320.png' });
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(dialog).toHaveCount(0);
  const media = page.getByRole('group', { name: 'Vídeos para Romanos 5:8' });
  const video = media.getByRole('link');
  await expect(video).toHaveAttribute('href', /bible\.com\/pt\/videos\/\d+-/, { timeout: 18000 });
  await expect(video.locator('.verse-video-time')).toHaveText(/^\d+:[0-5]\d$/);
  await expect(video).toContainText('BibleProject');
  for (const width of [1440, 768, 360, 320]) {
    await page.setViewportSize({ width, height: 950 });
    const card = page.locator('.dashboard-verse');
    await media.scrollIntoViewIfNeeded();
    await expect.poll(() => media.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
    if (process.env.VERSE_PREVIEW) await card.screenshot({ path: process.env.VERSE_PREVIEW + '/romanos-' + width + '.png' });
  }

  await page.clock.setFixedTime(new Date('2026-12-15T15:00:00Z'));
  const response = page.waitForResponse(r => r.url().endsWith('/getVerseVideos') && r.request().method() === 'POST');
  await page.goto('/painel');
  expect(await (await response).json()).toEqual({ result: [] });
  await expect(page.locator('.dashboard-verse cite')).toContainText('Salmos 10:1');
  await expect(page.locator('.verse-videos')).toHaveCount(0);

  for (const [route, date] of [['/painel', '2026-01-01'], ['/', '2026-01-31']]) {
    await page.clock.setFixedTime(new Date(date + 'T15:00:00Z'));
    await page.goto(route);
    const group = page.getByRole('group', { name: 'Vídeos para João 3:16' });
    await expect(group).toBeVisible({ timeout: 18000 });
    const first = await group.getByRole('link').getAttribute('href');
    await group.getByRole('button', { name: 'Próximo vídeo' }).click();
    await expect(group.getByRole('link')).not.toHaveAttribute('href', first!);
    await group.getByRole('button', { name: 'Vídeo anterior' }).click();
    await expect(group.getByRole('link')).toHaveAttribute('href', first!);
    expect(await group.evaluate(el => el.getBoundingClientRect().right <= innerWidth)).toBe(true);
  }
});
