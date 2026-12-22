import { expect, login, test, users } from './support/fixtures';
import { getDoc, listDocs, setDoc } from './support/emulator';

test('Vincula atividade ao projeto e a encontra pelo programa', async ({ page }) => {
  const now = new Date();
  await setDoc('institutionalPrograms/programa', { name: 'Programa Transformar' });
  await setDoc('projects/oficina', { name: 'Projeto Oficina', programId: 'programa', startDate: now, endDate: now,
    createdAt: now, updatedAt: now, description: 'Projeto', objectives: [], status: 'active',
    category: 'Artes', responsible: 'Equipe', createdBy: 'admin', requiresApproval: false });
  await setDoc('classRosters/musica', { organization: 'ong', classGroup: 'Música', students: [], createdAt: now, updatedAt: now });
  await login(page, await users.admin());
  await page.goto('/admin/ong/activities');
  await page.getByRole('button', { name: '+ Nova Atividade' }).click();
  const modal = page.locator('.managed-dialog-surface').filter({ has: page.getByText('Nova Atividade', { exact: true }) });
  await modal.getByLabel('Programa ou projeto vinculado').selectOption('project:oficina');
  const textInputs = modal.locator('input[type="text"]');
  await textInputs.nth(0).fill('Atividade da oficina');
  await textInputs.nth(1).fill('Sede');
  await textInputs.nth(2).fill('Educador');
  await modal.locator('input[type="date"]').nth(0).fill('2027-03-01');
  await modal.locator('input[type="date"]').nth(1).fill('2027-03-02');
  await modal.locator('select').last().selectOption('em_andamento');
  await modal.getByLabel('Música').check();
  await modal.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByText('Atividade da oficina', { exact: true })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Atividade da oficina' })).toContainText('Projeto: Projeto Oficina');
  expect((await listDocs('atividadesONG'))[0]).toMatchObject({ projectId: 'oficina', programId: '', turmas: ['Música'] });
  await page.getByRole('button', { name: 'Relatório', exact: true }).click();
  await page.getByPlaceholder('Descreva os principais resultados alcançados...').fill('A oficina realizou atividades culturais.');
  await page.getByRole('button', { name: 'Salvar Relatório' }).click();
  await expect.poll(async () => (await listDocs('atividadesONG'))[0]?.relatorio).toMatchObject({
    resultados: 'A oficina realizou atividades culturais.'
  });
  await page.getByLabel('Filtrar por programa ou projeto').selectOption('program:programa');
  await expect(page.getByText('Atividade da oficina', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByLabel('Filtrar por programa ou projeto').selectOption('program:programa');
  await expect(page.getByText('Atividade da oficina', { exact: true })).toBeVisible();
  await page.getByRole('row').filter({ hasText: 'Atividade da oficina' }).getByRole('button', { name: 'Ver', exact: true }).click();
  await expect(page.getByText('A oficina realizou atividades culturais.')).toBeVisible();
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.goto('/admin/projects');
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByText('O projeto possui atividades vinculadas')).toBeVisible();
  expect(await getDoc('projects/oficina')).not.toBeNull();
});
