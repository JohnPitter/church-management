import { expect, login, test, users } from './support/fixtures';
import { setDoc } from './support/emulator';

test('artigo em destaque com capa quebrada abre em telas pequenas e largas', async ({ page }) => {
  await page.route('**/capa-ausente.webp', route => route.fulfill({ status: 404 }));
  const now = new Date();
  await setDoc('blogPosts/redesign', {
    title: 'Uma reflexão para a comunidade',
    content: '<p>Texto completo da reflexão.</p>',
    excerpt: 'Uma leitura breve para hoje.',
    categories: ['Geral'],
    tags: ['fé'],
    author: { id: 'seed', name: 'Equipe editorial', role: 'admin' },
    status: 'published',
    visibility: 'public',
    featuredImage: 'https://example.test/capa-ausente.webp',
    publishedAt: now, updatedAt: now, createdAt: now, isHighlighted: true
  });
  await login(page, await users.admin());
  await page.goto('/blog');
  const card = page.getByRole('article');
  await expect(card.getByRole('heading', { name: 'Uma reflexão para a comunidade' })).toBeVisible();
  await expect(card.locator('.post-cover-placeholder')).toBeVisible();
  await card.getByRole('button', { name: 'Ler mais' }).click();
  await expect(card.getByText('Texto completo da reflexão.')).toBeVisible();
  await card.getByRole('button', { name: 'Ler menos' }).click();
  for (const width of [320, 390, 768, 1440, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.goto('/blog?post=redesign');
  await expect(card.getByText('Texto completo da reflexão.')).toBeVisible();
});

