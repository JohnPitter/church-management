import { Workbook } from 'exceljs';
import { readFile } from 'node:fs/promises';
import { expect, login, test, users } from './support/fixtures';
import { listDocs, setDoc } from './support/emulator';

test('Registra movimentações, consolida programa e anexa comprovante mensal', async ({ page }) => {
  const now = new Date();
  await setDoc('institutionalPrograms/programa', { name: 'Programa Social' });
  await setDoc('projects/oficina', { name: 'Oficina', programId: 'programa', description: 'Atividade', objectives: [],
    responsible: 'Equipe', startDate: now, endDate: new Date(now.getTime() + 86400000),
    createdAt: now, updatedAt: now, createdBy: 'admin', status: 'active', category: 'Artes', requiresApproval: false });
  await setDoc('ong_categories/receita', { name: 'Apoio', type: 'income', isActive: true });
  await setDoc('ong_categories/despesa', { name: 'Material', type: 'expense', isActive: true });
  await setDoc('projectExecution/oficina', { values: { totalCents: 16000 } });
  await setDoc('ong_transactions/antiga', { status: 'approved', date: new Date('2027-02-03T12:00:00Z'),
    type: 'expense', amount: 20, category: { id: 'despesa', name: 'Material' }, description: 'Compra anterior' });
  await login(page, await users.admin());
  await page.goto('/admin/projects');
  await page.getByRole('button', { name: 'Gestor Financeiro' }).click();
  const dialog = page.getByRole('dialog', { name: 'Gestor Financeiro' });
  await dialog.getByRole('combobox', { name: 'Programa', exact: true }).selectOption('programa');
  await dialog.getByLabel('Data', { exact: true }).fill('2027-02-01');
  await dialog.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('receita');
  await dialog.getByLabel('Valor (R$)').fill('100.00');
  await dialog.getByLabel('Descrição', { exact: true }).fill('Doação');
  await dialog.getByRole('button', { name: 'Registrar lançamento' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Lançamento registrado.');
  await dialog.getByLabel('Ambiente').selectOption('project');
  await dialog.getByRole('combobox', { name: 'Projeto', exact: true }).selectOption('oficina');
  await dialog.getByLabel('Data', { exact: true }).fill('2027-02-02');
  await dialog.getByRole('combobox', { name: 'Tipo', exact: true }).selectOption('expense');
  await dialog.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('despesa');
  await dialog.getByLabel('Valor (R$)').fill('30.01');
  await dialog.getByLabel('Descrição', { exact: true }).fill('Material oficina');
  await dialog.getByRole('button', { name: 'Registrar lançamento' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Lançamento registrado.');
  await dialog.getByLabel('Ambiente').selectOption('program');
  await dialog.getByRole('combobox', { name: 'Programa', exact: true }).selectOption('programa');
  await expect(dialog.locator('dl')).toContainText('R$ 100,00');
  await expect(dialog.locator('dl')).toContainText('R$ 30,01');
  await expect(dialog.locator('dl')).toContainText('R$ 69,99');
  await expect(dialog.getByRole('heading', { name: '02/2027' })).toBeVisible();
  const transaction = dialog.getByRole('listitem').filter({ hasText: 'Material oficina' });
  await transaction.getByRole('button', { name: 'Comprovantes (0)' }).click();
  const evidence = transaction.getByRole('region', { name: 'Comprovantes do lançamento' });
  const content = Buffer.from('%PDF-1.4\ncomprovante\n%%EOF');
  await evidence.getByLabel('Selecionar comprovante').setInputFiles({ name: 'nota.pdf', mimeType: 'application/pdf', buffer: content });
  await evidence.getByRole('button', { name: 'Anexar' }).click();
  await expect(evidence.getByRole('status')).toHaveText('Arquivo anexado.');
  const downloadPromise = page.waitForEvent('download');
  await evidence.getByRole('button', { name: 'Baixar nota.pdf' }).click();
  const download = await downloadPromise;
  const downloadedPath = await download.path();
  expect(downloadedPath).not.toBeNull();
  expect(await readFile(downloadedPath!)).toEqual(content);
  await dialog.getByLabel('De', { exact: true }).fill('2027-02-02');
  await expect(dialog.locator('dl')).toContainText('-R$ 30,01');
  await expect(dialog).toContainText('129,99');
  await dialog.getByText('Vincular lançamento antigo').click();
  await dialog.getByText(/Compra anterior/).click();
  await dialog.getByLabel('Motivo do vínculo').fill('Projeto identificado');
  await dialog.getByText('Confirmar vínculo').click();
  await expect(dialog.locator('dl')).toContainText('-R$ 50,01');
  const old = dialog.getByRole('listitem').filter({ hasText: 'Compra anterior' });
  await old.getByText('Corrigir', { exact: true }).click();
  await old.getByLabel('Motivo da correção').fill('Valor da nota');
  await old.getByLabel('Valor (R$)').fill('24.20');
  await old.getByText('Salvar correção').click();
  await expect(dialog.locator('dl')).toContainText('-R$ 54,21');
  for (const format of ['PDF', 'Excel']) {
    const pending = page.waitForEvent('download');
    await dialog.getByText('Exportar ' + format).click();
    const file = await pending;
    const bytes = await readFile((await file.path())!);
    if (format === 'PDF') expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    else {
      const book = new Workbook();
      await book.xlsx.load(bytes);
      const rows = JSON.stringify(book.worksheets[0].getSheetValues());
      expect(rows).toContain('Compra anterior');
      expect(rows).toContain('-54.21');
      expect(rows).not.toContain('Doação');
    }
  }
  await old.getByText('Estornar').click();
  await old.getByLabel('Motivo do estorno').fill('Nota cancelada');
  await old.getByText('Confirmar estorno').click();
  await expect(dialog.locator('dl')).toContainText('-R$ 30,01');
  await dialog.getByText('Histórico de alterações deste vínculo').click();
  await expect(dialog.getByText('Estorno · Nota cancelada')).toBeVisible();
  await expect(dialog.getByText('Correção · Valor da nota')).toBeVisible();
  expect(await listDocs('ong_transactions')).toHaveLength(3);
  expect(await listDocs('projectFinanceHistory')).toHaveLength(3);
});
