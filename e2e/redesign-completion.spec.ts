import { expect, login, test, users } from './support/fixtures';
import { setDoc } from './support/emulator';

test('as seções redesenhadas ficam acessíveis no celular sem rolagem lateral', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await login(page, await users.admin());
  const sections = [
    ['/profile', 'Seções do perfil'],
    ['/admin/permissions', 'Seções de permissões'],
    ['/admin/devotionals', 'Seções de devocionais'],
    ['/admin/ong/settings', 'Seções das configurações da ONG'],
    ['/admin/ong/reports', 'Seções dos relatórios da ONG'],
    ['/admin/assistencias', 'Seções de assistência'],
    ['/admin/secretaria-assistencia', 'Seções da secretaria'],
    ['/professional/help-requests', 'Seções de pedidos de ajuda'],
    ['/admin/settings', 'Seções das configurações do sistema'],
    ['/admin/reports', 'Categorias de relatórios']
  ];
  for (const [route, name] of sections) {
    await page.goto(route);
    const tabs = page.getByRole(/secretaria|Seções de assistência/.test(name) ? 'tablist' : 'navigation', { name, exact: true });
    await expect(tabs).toBeVisible();
    expect(await tabs.evaluate(element => element.scrollWidth - element.clientWidth), route).toBeLessThanOrEqual(1);
  }
  await page.goto('/profile');
  await expect(page.locator('.profile-overview .person-avatar')).toBeVisible();
  const preferences = page.getByRole('button', { name: 'Preferências', exact: true });
  await preferences.click();
  await expect(preferences).toHaveAttribute('aria-pressed', 'true');
});

test('Projetos abre detalhes no diálogo compartilhado e fecha com Escape', async ({ page }) => {
  const now = new Date();
  await setDoc('projects/redesign', {
    name: 'Projeto de teste', description: 'Projeto fictício para verificação visual.', objectives: ['Acolher famílias'],
    startDate: new Date(now.getTime() - 86400000), endDate: new Date(now.getTime() + 86400000), responsible: 'Equipe de teste',
    status: 'active', category: 'Social', requiresApproval: false, createdAt: now, updatedAt: now, createdBy: 'audit'
  });
  await login(page, await users.admin());
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto('/projects');
  await page.getByRole('button', { name: 'Ver detalhes' }).click();
  const dialog = page.getByRole('dialog', { name: 'Projeto de teste' });
  await expect(dialog.getByText('Projeto fictício para verificação visual.')).toBeVisible();
  await expect(dialog.getByLabel('Fechar', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('as superfícies de Transmissões, Devocionais e acesso profissional usam o padrão novo', async ({ page }) => {
  const now = new Date();
  await setDoc('liveStreams/redesign', {
    title: 'Transmissão de teste', description: 'Transmissão fictícia.', streamUrl: 'https://example.test/video',
    status: 'scheduled', isLive: false, category: 'culto', viewCount: 0,
    scheduledDate: new Date(now.getTime() + 86400000), createdAt: now, updatedAt: now, createdBy: 'audit'
  });
  await setDoc('devotionals/redesign', {
    title: 'Devocional de teste', content: 'Leitura fictícia.', author: 'Equipe de teste', bibleReference: 'João 8:32',
    bibleVerse: 'Texto de teste', reflection: 'Reflexão de teste', prayer: 'Oração de teste', readingTime: 3,
    publishDate: now, isPublished: true, likes: [], bookmarks: [], viewCount: 0, tags: [],
    category: { id: 'geral', name: 'Geral', icon: 'bookOpen', color: '#10665e' }, createdAt: now, updatedAt: now, createdBy: 'audit'
  });
  await login(page, await users.admin());
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto('/live');
  await expect(page.getByRole('heading', { name: 'Transmissões', exact: true })).toBeVisible();
  await expect(page.locator('.transmission-placeholder .lucide-calendar-days')).toBeVisible();
  await page.goto('/devotionals');
  await page.locator('.devotional-feature').getByRole('button', { name: 'Ler Devocional' }).click();
  await expect(page.locator('.devotional-reading').getByText('Reflexão de teste')).toBeVisible();
  for (const route of ['/professional', '/professional/assistencias', '/professional/sessoes']) {
    await page.goto(route);
    await expect(page.locator('.screen-content .empty-state').getByRole('heading', { name: 'Acesso Restrito' })).toBeVisible();
  }
  await page.goto('/admin/home-settings');
  await expect(page.locator('.home-settings-preview .modern-icon svg')).toBeVisible();
});
