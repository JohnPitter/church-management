import { expect, login, test, users } from './support/fixtures';
import { setDoc } from './support/emulator';

test('Calcula, salva e reabre o valor de execução do projeto', async ({ page }) => {
  const now = new Date();
  await setDoc('projects/execucao', {
    name: 'Oficina Transformar', description: 'Oficinas', objectives: [], responsible: 'Equipe',
    startDate: now, endDate: new Date(now.getTime() + 86400000), createdAt: now, updatedAt: now,
    createdBy: 'admin', status: 'planning', category: 'Artes', requiresApproval: false
  });
  await login(page, await users.admin());
  await page.goto('/admin/projects');
  await page.getByRole('button', { name: 'Valor de execução' }).click();
  const dialog = page.getByRole('dialog', { name: 'Valor de execução' });
  await dialog.getByLabel('Valor solicitado').fill('100.00');
  await dialog.getByLabel('Contrapartida institucional').fill('0.01');
  await dialog.getByLabel('Recursos Humanos').fill('50');
  await dialog.getByLabel('Material de Consumo e Pedagógico').fill('50');
  await expect(dialog).toContainText('100,01');
  await expect(dialog).toContainText('100.00%');
  await dialog.getByRole('button', { name: 'Salvar valor de execução' }).click();
  await expect(dialog.getByRole('status')).toContainText('salvo');
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Valor de execução' }).click();
  await expect(dialog.getByLabel('Valor solicitado')).toHaveValue('100.00');
  await expect(dialog.getByLabel('Contrapartida institucional')).toHaveValue('0.01');
  await expect(dialog.getByLabel('Recursos Humanos')).toHaveValue('50.00');
});
