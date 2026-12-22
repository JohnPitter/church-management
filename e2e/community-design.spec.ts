import { expect, login, test, users } from './support/fixtures';
import { setDoc } from './support/emulator';

test('Liderança exibe cartões compactos, avatar e contatos com ícones de traço', async ({ page }) => {
  await page.route('**/foto-indisponivel.webp', route => route.fulfill({ status: 404 }));
  await setDoc('leaders/maria-teste', {
    nome: 'Maria da Silva', cargoPersonalizado: 'Coordenação', ministerio: 'Acolhimento',
    email: 'contato@example.test', telefone: '81999999999', foto: 'https://example.test/foto-indisponivel.webp',
    status: 'ativo', ordem: 1
  });
  await login(page, await users.admin());
  await page.goto('/leadership');
  const card = page.getByRole('article').filter({ hasText: 'Maria da Silva' });
  await expect(card.getByRole('heading', { name: 'Maria da Silva' })).toBeVisible();
  await expect(card.locator('.person-avatar')).toHaveText('MS');
  await expect(card.getByRole('link', { name: 'Contato' }).locator('.lucide-mail')).toBeVisible();
  await expect(card.getByRole('link', { name: 'Telefone' }).locator('.lucide-phone')).toBeVisible();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('Pedidos de Oração tem estado vazio e ações acessíveis no novo visual', async ({ page }) => {
  await login(page, await users.admin());
  await page.setViewportSize({ width: 320, height: 850 });
  await page.goto('/prayer-requests');
  await expect(page.locator('.empty-state .lucide-hand-heart')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Seja o primeiro a enviar um pedido' })).toHaveAttribute('href', '/prayer');

  await setDoc('prayerRequests/community-design', {
    name: 'Pessoa de teste', request: 'Pedido de oração da comunidade', status: 'approved',
    isAnonymous: false, isUrgent: false, prayedBy: [], createdAt: new Date(), updatedAt: new Date()
  });
  await page.reload();
  const card = page.getByRole('article').filter({ hasText: 'Pedido de oração da comunidade' });
  const pray = card.getByRole('button', { name: 'Orar' });
  await expect(pray.locator('.lucide-heart')).toBeVisible();
  await pray.click();
  await expect(card.getByRole('button', { name: 'Orei' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

