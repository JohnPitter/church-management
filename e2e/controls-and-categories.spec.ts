import type { Locator } from '@playwright/test';
import { expect, login, test, users } from './support/fixtures';
import { setDoc } from './support/emulator';

async function checkContrast(action: Locator) {
  await expect(action).toBeVisible();
  await expect.poll(() => action.evaluate(el => {
    const style = getComputedStyle(el);
    const luminance = (rgb: string) => {
      const [r, g, b, alpha = 1] = rgb.match(/[\d.]+/g)!.map(Number);
      if (alpha !== 1) return NaN;
      const linear = [r, g, b].map(n => n / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
      return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2] + .05;
    };
    const fg = luminance(style.color);
    const bg = luminance(style.backgroundColor);
    return Math.max(fg / bg, bg / fg);
  })).toBeGreaterThanOrEqual(4.5);
}

test('Ações primárias mantêm contraste e seções da home funcionam pelo teclado', async ({ page }) => {
  await page.goto('/redefinir-senha');
  await checkContrast(page.getByRole('link', { name: 'Solicitar novo link' }));
  await login(page, await users.admin());
  await page.goto('/admin/home-settings');
  const toggle = page.getByRole('switch', { name: 'Estatísticas' });
  await expect(toggle).toBeEnabled();
  const previous = await toggle.getAttribute('aria-checked');
  await toggle.press('Space');
  await expect(toggle).toHaveAttribute('aria-checked', String(previous !== 'true'));
  await expect(page.getByText('Alterações não salvas')).toBeVisible();
  const save = page.getByRole('button', { name: 'Salvar Configurações' });
  for (const [width, colorScheme] of [[320, 'light'], [768, 'dark'], [1440, 'light']] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    await checkContrast(save);
    await save.hover();
    await checkContrast(save);
    expect(await save.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
  }
  await save.click();
  await expect(page.getByText('Configurações salvas com sucesso!')).toBeVisible();
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-checked', String(previous !== 'true'));
  await expect(page.getByText('Alterações não salvas')).toHaveCount(0);
});

test('Devocionais converte ícones antigos, avança a lista e filtra só publicações da categoria', async ({ page }) => {
  const categories = [
    { id: 'alegria', name: 'Alegria', icon: '😊' },
    { id: 'coragem', name: 'Coragem', icon: '💪🏾' },
    { id: 'gratidao', name: 'Gratidão', icon: '🙌' },
    { id: 'outra', name: 'Outra', icon: '🪷' }
  ];
  for (const item of categories) {
    await setDoc('devotionalCategories/' + item.id, { ...item, isActive: true, color: '#10665e' });
  }
  const now = new Date();
  await Promise.all(Array.from({ length: 14 }, (_, index) => setDoc('devotionals/item' + index, {
    title: 'Leitura ' + index, content: 'Meditação', isPublished: index !== 13,
    author: 'Equipe', readingTime: 2, bibleReference: 'João 8:32', createdAt: now, updatedAt: now,
    category: categories[index >= 12 ? 1 : 0], tags: [], likes: [], bookmarks: [],
    publishDate: new Date(now.getTime() - (index + 1) * 86400000)
  })));
  await login(page, await users.admin());
  await page.setViewportSize({ width: 360, height: 840 });
  await page.goto('/devotionals');
  const group = page.getByRole('group', { name: 'Categorias de devocionais' });
  for (const item of categories) {
    const button = group.getByRole('button', { name: item.name });
    await expect(button.locator('svg.interface-icon')).toBeVisible();
    await expect(button).toHaveText(item.name);
  }
  const cards = page.locator('article.resource-card');
  await expect(cards).toHaveCount(12);
  await page.getByRole('button', { name: 'Carregar Mais' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Leitura 12');
  const courage = group.getByRole('button', { name: 'Coragem' });
  await courage.click();
  await expect(courage).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Mostrando 1 a 1 de 1 devocional')).toBeVisible();
  await expect(cards).toHaveCount(1);
  await expect(cards.locator('.post-category .lucide-biceps-flexed')).toBeVisible();
  await group.getByRole('button', { name: 'Gratidão' }).click();
  await expect(page.getByText('Nenhum devocional encontrado')).toBeVisible();
  await group.getByRole('button', { name: 'Todos' }).click();
  await expect(cards).toHaveCount(12);
  await page.goto('/admin/devotionals');
  await expect(page.getByTitle('Visualizar').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
