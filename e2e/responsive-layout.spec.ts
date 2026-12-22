import { expect, login, test, users } from './support/fixtures';
import { setDoc } from './support/emulator';

const widths = [320, 390, 768, 1024, 1440, 1920];

test('a home cabe em celulares, tablets e desktops com os três temas', async ({ page }) => {
  const icons = { apple: 'sunrise', canva: 'sparkles', enterprise: 'church' } as const;
  for (const layoutStyle of ['apple', 'canva', 'enterprise'] as const) {
    await setDoc('homeSettings/config', { layoutStyle });
    await page.goto('/');
    await expect(page.locator('.home-hero-' + layoutStyle)).toBeVisible();
    const themeIcon = page.locator('.home-church .lucide-' + icons[layoutStyle]);
    await expect(themeIcon).toBeVisible();
    await expect(themeIcon).toHaveCSS('fill', 'none');
    await expect(themeIcon).toHaveCSS('stroke-width', '1.8px');
    for (const width of widths) {
      await page.setViewportSize({ width, height: 850 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), layoutStyle + ' em ' + width).toBeLessThanOrEqual(width);
    }
  }
});

test('o painel, os cadastros, o financeiro e os indicadores cabem em telas estreitas', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 850 });
  await login(page, await users.admin());
  const menu = page.getByRole('button', { name: 'Abrir menu principal' });
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('navigation').getByRole('link', { name: 'Indicadores' }).click();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');

  for (const path of ['/indicadores', '/admin', '/admin/members', '/admin/assistidos', '/admin/ong/volunteers',
    '/admin/financial', '/admin/ong/financial', '/admin/permissions', '/admin/pedagogia', '/profile',
    '/admin/home-settings', '/admin/ong/reports', '/admin/assistencias', '/notifications', '/events']) {
    await page.goto(path);
    await expect(page.locator('.workspace-body h1').first()).toBeVisible();
    if (path === '/admin/ong/financial') await page.getByRole('combobox').first().selectOption('custom');
    for (const width of widths) {
      await page.setViewportSize({ width, height: 850 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth);
      expect.soft(overflow, path + ' em ' + width).toBeLessThanOrEqual(width);
    }
  }
});


test('as páginas institucionais têm cabeçalho e navegação responsivos', async ({ page }) => {
  for (const [path, title] of [
    ['/about', 'Sobre Nós'], ['/contact', 'Fale Conosco'], ['/donate', 'Fazer Doação'], ['/privacidade', 'Política de Privacidade']
  ]) {
    await page.goto(path);
    const header = page.locator('.institutional-header');
    await expect(header.getByRole('heading', { name: title })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Página inicial' })).toHaveAttribute('href', '/');
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), path + ' em ' + width).toBeLessThanOrEqual(width);
    }
  }
});

test('a Palavra do Dia, as boas-vindas e os serviços usam o novo visual nos três temas', async ({ page }) => {
  await login(page, await users.admin());
  for (const theme of ['canva', 'apple', 'enterprise'] as const) {
    await setDoc('homeSettings/config', {
      layoutStyle: theme,
      sections: { hero: true, verseOfDay: true, welcomeBanner: true, features: true }
    });
    await page.goto('/');
    const community = page.locator('.home-community-' + theme);
    await expect(community.locator('blockquote')).toBeVisible();
    await expect(community.getByRole('heading', { name: /Olá,/ })).toBeVisible();
    await expect(community.locator('.home-resource-card .lucide').first()).toBeVisible();
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), theme + ' em ' + width).toBeLessThanOrEqual(width);
    }
  }
  await page.getByRole('button', { name: 'Acessar Painel' }).click();
  await expect(page).toHaveURL(/\/admin$/);
});

test('eventos, contato e redes sociais seguem o novo visual nos três temas', async ({ page }) => {
  for (const theme of ['canva', 'apple', 'enterprise'] as const) {
    await setDoc('homeSettings/config', {
      layoutStyle: theme,
      sections: { events: true, contact: true, socialMedia: true, statistics: theme === 'enterprise', testimonials: theme === 'enterprise' }
    });
    await page.goto('/');
    const closing = page.locator('.home-closing.home-community-' + theme);
    await expect(closing.getByRole('link', { name: 'Ver Calendário Completo' })).toHaveAttribute('href', '/events');
    await expect(closing.getByRole('link', { name: 'Enviar Mensagem' })).toHaveAttribute('href', '/contact');
    await expect(closing.locator('.home-social-card').filter({ hasText: 'Instagram' }).locator('svg')).toBeVisible();
    await expect(closing.locator('.home-social-card')).toHaveCount(4);
    for (const width of [320, 768, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), theme + ' em ' + width).toBeLessThanOrEqual(width);
    }
  }
  await expect(page.getByText('Valores ilustrativos')).toBeVisible();
  await expect(page.getByText('Depoimentos ilustrativos')).toBeVisible();
});
