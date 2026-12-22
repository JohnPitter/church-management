import { expect, login, test, users } from './support/fixtures';
import { getDoc, setDoc } from './support/emulator';

test('perfil personalizado acompanha somente os indicadores habilitados', async ({ page }) => {
  const partner = await users.member();
  await setDoc('customRoles/parceiros', {
    isActive: true,
    modules: [{ module: 'assistidos_reports', actions: ['view'] }]
  });
  const profilePath = 'users/' + partner.uid;
  await setDoc(profilePath, { ...await getDoc(profilePath), role: 'parceiros' });
  await setDoc('assistidos/amostra', {
    nome: 'Nome interno', familiares: [{ nome: 'Outro interno' }],
    atendimentos: [{ tipo: 'cesta_basica', valorDoacao: 25 }]
  });

  await login(page, partner);
  await page.getByRole('heading', { name: 'Indicadores', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Indicadores' })).toBeVisible();
  await expect(page.getByText('Total de assistidos', { exact: true })).toBeVisible();
  await expect(page.getByText('Total de assistidos', { exact: true }).locator('..').locator('.lucide-users')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Assistidos', exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'ONG', exact: true })).toHaveCount(0);
  await expect(page.getByText('Nome interno', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Total de assistidos', { exact: true }).locator('..').locator('dd')).toHaveText('1');

  await setDoc('assistidos/segundo', { nome: 'Outro nome interno', familiares: [], atendimentos: [] });
  await expect(page.getByText('Total de assistidos', { exact: true }).locator('..').locator('dd')).toHaveText('2');

  await page.goto('/admin/assistidos');
  await expect(page.getByRole('heading', { name: 'Acesso Negado' })).toBeVisible();

  await page.goto('/indicadores');
  await expect(page.getByText('Total de assistidos', { exact: true })).toBeVisible();
  await expect(page.getByText('Total de assistidos', { exact: true }).locator('..').locator('.lucide-users')).toBeVisible();
  await setDoc('customRoles/parceiros', { isActive: false });
  await expect(page.getByText('Seu perfil não tem acesso aos indicadores.')).toBeVisible();
});

test('secretário tem cadastro de voluntários sem tela financeira', async ({ page }) => {
  const secretary = await users.secretary();
  await login(page, secretary);
  await page.getByRole('link', { name: 'Cadastrar voluntário da ONG' }).click();
  await expect(page.getByRole('heading', { name: 'Cadastro de Voluntários' })).toBeVisible();
  await page.getByRole('button', { name: /Novo Voluntário/ }).click();
  await expect(page.getByRole('heading', { name: 'Novo Voluntário' })).toBeVisible();
  await expect(page.getByText('Pesquisar', { exact: true })).not.toBeVisible();

  await page.goto('/admin/ong/financial');
  await expect(page.getByRole('heading', { name: 'Acesso Negado' })).toBeVisible();
});


test('atalhos administrativos usam as grades do painel e exibem um só financeiro da ONG', async ({ page }) => {
  await login(page, await users.admin());
  const cards = page.getByRole('link');
  const indicators = cards.filter({ has: page.getByRole('heading', { name: 'Indicadores', exact: true }) });
  const registration = cards.filter({ has: page.getByRole('heading', { name: 'Cadastrar voluntário da ONG' }) });
  const ngoFinance = cards.filter({ has: page.getByRole('heading', { name: 'Financeiro', exact: true }) });

  await expect(indicators.locator('..')).toHaveClass(/\bgrid\b/);
  await expect(registration.locator('..')).toHaveClass(/\bgrid\b/);
  await expect(ngoFinance).toHaveCount(1);
  await expect(ngoFinance.locator('.lucide-landmark')).toBeVisible();
  await expect(registration.locator('.lucide-user-plus')).toBeVisible();
  await expect(ngoFinance).toHaveAttribute('href', '/admin/ong/financial');

  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 880 });
    const columns = await registration.locator('..').evaluate(node =>
      getComputedStyle(node).gridTemplateColumns.split(' ').length
    );
    expect(width === 1280 ? columns > 1 : columns === 1).toBe(true);
  }
});
