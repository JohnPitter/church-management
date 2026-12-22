import { expect, login, test, users } from './support/fixtures';

test('A leitura do dia apresenta o mesmo conteúdo na home e nos dois painéis', async ({ page }) => {
  await page.route('**/getDailyReading', route => route.fulfill({ json: { result: {
    date: '2026-12-15', reference: 'Efésios 4:29', version: 'NTLH', text: 'Uma leitura de teste.',
    chapter: 'Efésios 4', chapterUrl: 'https://www.bible.com/pt/bible/211/EPH.4.NTLH',
    passageUrl: 'https://www.bible.com/pt/bible/211/EPH.4.29.NTLH',
    images: [], video: null, prayer: ['Oração de teste.'],
    devotional: { title: 'Reflexão do dia', paragraphs: ['Primeiro parágrafo.', 'Segundo parágrafo.'] }
  } } }));
  let fail = true;
  await page.route('**/getBibleChapter', route => {
    if (route.request().postDataJSON().data.url !== 'https://www.bible.com/pt/bible/211/EPH.4.NTLH') return route.abort();
    if (fail) {
      fail = false;
      return route.abort();
    }
    return route.fulfill({ json: { result: [{ number: '29', text: 'Uma leitura de teste.' }] } });
  });
  await login(page, await users.admin());
  for (const path of ['/', '/painel', '/admin']) {
    await page.goto(path);
    const card = page.locator('.daily-reading');
    await expect(card.locator('blockquote')).toHaveText('Uma leitura de teste.');
    await expect(card.locator('cite')).toHaveText('Efésios 4:29 · NTLH');
    const read = card.getByRole('button', { name: 'Ler contexto completo' });
    await read.click();
    const dialog = page.getByRole('dialog', { name: 'Efésios 4 · NTLH' });
    if (path === '/') await dialog.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(dialog.locator('[aria-current]')).toContainText('Uma leitura de teste.');
    await page.keyboard.press('Escape');
    await expect(read).toBeFocused();
    expect(new URL(page.url()).pathname).toBe(path);
    expect(page.context().pages()).toHaveLength(1);
    await expect(card.locator('.reading-media')).toHaveCount(0);
    await card.getByRole('button', { name: 'Devocional' }).click();
    await expect(page.getByRole('dialog')).toContainText('Segundo parágrafo.');
    await page.keyboard.press('Escape');
    await card.getByRole('button', { name: 'Oração' }).click();
    await expect(page.getByRole('dialog')).toContainText('Oração de teste.');
    await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  }
  await expect(page.getByRole('button', { name: 'Versículo do Líder' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Escolher leitura' })).toHaveCount(0);
  await expect(page.locator('.daily-reading')).toHaveCount(1);
});

test('Leitura real em português carrega a galeria e reproduz o vídeo no navegador', async ({ page }) => {
  test.skip(!process.env.CHECK_BIBLE_COM, 'Requer acesso ao Bible.com');
  test.setTimeout(90000);
  await page.goto('/');
  const card = page.locator('.daily-reading');
  await expect(card).toBeVisible({ timeout: 16000 });
  await card.scrollIntoViewIfNeeded();
  const images = card.locator('.reading-media img');
  await expect.poll(() => images.evaluateAll(list => list.filter(el => (el as HTMLImageElement).naturalWidth > 0).length)).toBe(2);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 920 });
    await card.scrollIntoViewIfNeeded();
    expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
    if (process.env.VERSE_PREVIEW) await card.screenshot({ path: process.env.VERSE_PREVIEW + '/leitura-' + width + '.png' });
  }
  await card.getByRole('button', { name: /Ver imagens/ }).click();
  const large = page.locator('.reading-full-image');
  const url = await large.getAttribute('src');
  await page.getByRole('button', { name: 'Próxima imagem' }).click();
  await expect(large).not.toHaveAttribute('src', url!);
  await expect.poll(() => large.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await card.getByRole('button', { name: /Reproduzir vídeo/ }).click();
  await expect.poll(() => page.evaluate(() => document.querySelector<HTMLVideoElement>('video.reading-player')?.currentTime ?? 0),
    { timeout: 20000 }).toBeGreaterThan(.2);
  if (process.env.VERSE_PREVIEW) {
    await page.getByRole('dialog').screenshot({ path: process.env.VERSE_PREVIEW + '/video-320.png' });
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('video.reading-player')).toHaveCount(0);
});
