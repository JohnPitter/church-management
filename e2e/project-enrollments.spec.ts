import { expect, login, test, users } from './support/fixtures';
import { listDocs, setDoc } from './support/emulator';

test('Pesquisa responsável, matricula familiar, desliga e mantém o histórico', async ({ page }) => {
  const now = new Date();
  await setDoc('projects/oficina', { name: 'Oficina Social', description: 'Atividades', objectives: [],
    responsible: 'Equipe', startDate: now, endDate: new Date(now.getTime() + 86400000),
    createdAt: now, updatedAt: now, createdBy: 'admin', status: 'active', category: 'Artes', requiresApproval: false });
  await setDoc('atividadesONG/artes', { status: 'concluida', projectId: 'oficina', nome: 'Pintura em tecido' });
  await setDoc('assistidos/familia', { nome: 'João Silva', situacaoFamiliar: 'casado', rendaFamiliar: 2500,
    tipoMoradia: 'alugada', quantidadeComodos: 3, possuiCadUnico: true, qualBeneficio: 'Bolsa Família',
    familiares: [{ nome: 'Ana Silva', parentesco: 'filho' }] });
  await setDoc('assistidos/muitos', { nome: 'Família Grande', familiares: Array.from({ length: 51 }, (_, i) => ({ id: 'x' + i, nome: 'Teste ' + i })) });
  await login(page, await users.admin());
  await page.goto('/admin/projects');
  await page.getByRole('button', { name: 'Inscrições', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Matrículas de assistidos' });
  await panel.getByLabel('Buscar Assistido').fill('Teste');
  await panel.getByRole('button', { name: 'Buscar', exact: true }).click();
  await panel.getByText('Próxima').click();
  await expect(panel.getByText(/Teste 50/)).toBeVisible();
  await panel.getByText('Anterior').click();
  await expect(panel.getByText(/Teste 0/)).toBeVisible();
  await panel.getByLabel('Buscar Assistido').fill('Joao');
  await panel.getByRole('button', { name: 'Buscar', exact: true }).click();
  await panel.getByRole('button', { name: 'Corrigir identificações' }).click();
  await panel.getByRole('button', { name: 'Ana Silva — família João Silva' }).click();
  await expect(panel).toContainText('Bolsa Família');
  await expect(panel).toContainText('2.500,00');
  await panel.getByRole('button', { name: 'Matricular participante' }).click();
  await expect(panel.getByRole('status')).toHaveText('Matrícula realizada.');
  await expect(page.getByRole('row').filter({ hasText: 'Oficina Social' }).locator('[data-label="Participações ativas"]')).toContainText('1');
  expect(await listDocs('projectEnrollments')).toHaveLength(1);
  const attendance = panel.getByRole('checkbox', { name: 'Pintura em tecido' });
  await attendance.click();
  await expect(attendance).toBeChecked();
  await expect(panel).toContainText('Participou de Pintura em tecido');
  await panel.getByRole('button', { name: 'Desligar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
  await expect(panel.getByRole('status')).toHaveText('Participante desligado.');
  await expect(page.getByRole('row').filter({ hasText: 'Oficina Social' }).locator('[data-label="Participações ativas"]')).toContainText('0');
  await panel.getByRole('button', { name: 'Matricular participante' }).click();
  await expect(panel.getByRole('status')).toHaveText('Matrícula realizada.');
  await expect(panel).toContainText('Oficina Social — Ativa (2 períodos)');
  await expect(attendance).toBeChecked();
  await panel.getByRole('combobox', { name: 'Tipo de documento' }).selectOption('CPF');
  await panel.getByLabel('Impedir exclusão até').fill('2035-01-01');
  await panel.getByLabel('Selecionar documento').setInputFiles({
    name: 'ficha.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 ficha')
  });
  await panel.getByRole('button', { name: 'Anexar' }).click();
  await expect(panel.getByText('Baixar ficha.pdf')).toBeVisible();
  await panel.getByRole('combobox', { name: 'Atualizar documento' }).selectOption({ label: 'ficha.pdf' });
  await panel.getByLabel('Selecionar documento').setInputFiles({
    name: 'revisada.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 segunda')
  });
  await panel.getByRole('button', { name: 'Anexar' }).click();
  await expect(panel.getByText('Baixar revisada.pdf')).toBeVisible();
  await expect(panel).toContainText('versão anterior');
  await expect(panel).toContainText('CPF · Guarda até 2035-01-01');
  const remove = async (file: string) => {
    page.once('dialog', async dialog => {
      page.once('dialog', confirmation => confirmation.accept());
      await dialog.accept('Teste de guarda');
    });
    await panel.getByText('Excluir ' + file).click();
  };
  await remove('ficha.pdf');
  await expect(panel.getByText('Prazo de guarda em vigor')).toBeVisible();
  await remove('revisada.pdf');
  await expect(panel.getByText('Documento excluído.')).toBeVisible();
  await expect(panel.getByText('Baixar revisada.pdf')).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Inscrições', exact: true }).click();
  await expect(panel).toContainText('Ana Silva');
  await expect(panel).toContainText('Desligamento:');
});

test('Membro solicita participação pelo fluxo validado no servidor', async ({ page }) => {
  const now = new Date();
  await setDoc('projects/aberto', { name: 'Projeto Aberto', description: 'Participação', objectives: [],
    responsible: 'Equipe', startDate: now, endDate: new Date(now.getTime() + 86400000),
    createdAt: now, updatedAt: now, createdBy: 'admin', status: 'active', category: 'Artes', requiresApproval: true });
  const member = await users.member();
  await login(page, member);
  await page.goto('/projects');
  await page.getByRole('button', { name: 'Solicitar Participação' }).click();
  await expect(page.getByText('Inscrito', { exact: false })).toBeVisible();
  await expect.poll(async () => (await listDocs('projectRegistrations'))[0]).toMatchObject({
    projectId: 'aberto', userId: member.uid, status: 'pending'
  });
});
