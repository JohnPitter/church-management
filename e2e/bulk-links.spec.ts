import { expect, login, test, users } from './support/fixtures';
import { getDoc, listDocs, setDoc } from './support/emulator';

test('Vinculação em lote preserva vínculos existentes e cancela seleção desatualizada', async ({ page }) => {
  const now = new Date();
  await setDoc('institutionalPrograms/p', { name: 'Inclusão' });
  await setDoc('projects/a', { name: 'Cultura', startDate: now, endDate: now, createdAt: now, updatedAt: now,
    description: 'Arte', status: 'active', category: 'Artes', objectives: [], responsible: 'Equipe' });
  for (const id of ['a', 'b']) {
    await setDoc('atividadesONG/' + id, { nome: 'Aula ' + id });
    await setDoc('ong_transactions/' + id, { date: now, type: 'income', amount: 20, status: 'approved', category: { id: 'c' }, description: 'Receita ' + id });
  }
  await setDoc('atividadesONG/fixa', { nome: 'Vinculada', programId: 'p' });
  await login(page, await users.admin());
  await page.goto('/admin/projects');
  await page.getByText('Vinculação em lote de registros antigos').click();
  for (const [kind, destination, count] of [['projects','program:p',1], ['activities','project:a',2], ['finance','program:p',2]] as const) {
    await page.getByRole('combobox', { name: 'Origem do lote' }).selectOption(kind);
    async function prepare() {
      await page.getByText('Carregar sem vínculo').click();
      await page.getByRole('combobox', { name: 'Destino do lote' }).selectOption(destination);
      await page.getByText('Selecionar até 200 da busca').click();
      await page.getByLabel('Justificativa do lote').fill('Revisado pela equipe');
      await page.getByText('Revisar lote (' + count + ')').click();
    }
    await prepare();
    if (kind === 'activities') {
      await setDoc('atividadesONG/b', { nome: 'Aula alterada' });
      await page.getByText('Confirmar vinculação').click();
      await expect(page.getByText(/Seleção desatualizada/)).toBeVisible();
      expect((await getDoc('atividadesONG/a'))?.projectId).toBeUndefined();
      await prepare();
    }
    await page.getByText('Confirmar vinculação').click();
    await expect(page.getByText(count + ' vínculo(s) aplicado(s).', { exact: false })).toBeVisible();
  }
  expect((await getDoc('projects/a'))?.programId).toBe('p');
  expect((await getDoc('atividadesONG/fixa'))?.programId).toBe('p');
  expect((await getDoc('atividadesONG/b'))?.projectId).toBe('a');
  expect(await listDocs('projectFinanceHistory')).toHaveLength(2);
  expect(await listDocs('bulkLinkHistory')).toHaveLength(3);
});
