import { expect, login, test, users } from './support/fixtures';
import { setDoc } from './support/emulator';

test('Admin concede e revoga acesso individual a um programa do Instituto Transformar', async ({ page, browser }) => {
  const partner = await users.member();
  await setDoc('institutionalPrograms/p1', { name: 'Programa financiado' });
  await setDoc('institutionalPrograms/p2', { name: 'Outro financiamento' });
  await setDoc('atividadesONG/a', { nome: 'Oficina', descricao: 'Objetivo interno', dataInicio: new Date('2020-01-01'), dataFim: new Date('2030-01-01'), programId: 'p1', status: 'concluida',
    relatorio: { resultados: 'Interno privado', desafios: 'Desafio interno', proximosPassos: 'Passo interno', beneficiariosAtendidos: 5 } });
  await setDoc('classAttendanceRolls/r', { organization: 'ong', classGroup: 'Oficina', sessionDate: new Date(),
    students: Array.from({ length: 5 }, (_, i) => ({ name: 'Estudante ' + i, present: i > 1 })) });
  for (let i = 1; i <= 3; i++) {
    await setDoc('classAttendanceRolls/missing' + i, { organization: 'ong', classGroup: 'Música',
      sessionDate: new Date('2026-01-0' + i), students: [{ name: 'Aluno privado', present: false }] });
  }
  for (let i = 0; i < 5; i++) {
    await setDoc('developmentEvaluations/e' + i, { organization: 'ong', attendanceRollId: 'r',
      studentId: 's' + i, answers: { participation: 'A', relationships: 'B' } });
  }
  await setDoc('atividadesONG/b', { programId: 'p2', status: 'concluida' });
  await setDoc('projects/project', { name: 'Projeto', programId: 'p1', startDate: new Date(), endDate: new Date(),
    createdAt: new Date(), updatedAt: new Date(), status: 'active', category: 'Artes', objectives: [], description: 'Teste', responsible: 'Equipe' });
  await setDoc('projectRegistrations/r', { projectId: 'project', status: 'approved', registrationDate: new Date('2026-02-10') });
  for (let i = 0; i < 10; i++) {
    await setDoc('assistidos/f' + i, { nome: 'Nome restrito', qualBeneficio: i < 5 ? 'Bolsa Família' : '' });
    await setDoc('projectEnrollments/m' + i, { projectId: 'project', status: 'active', familyId: 'f' + i,
      personId: 'responsavel', periods: [{ startedAt: new Date('2026-02-11') }], activities: [{ id: 'auto' }] });
  }
  await setDoc('atividadesONG/auto', { projectId: 'project', status: 'concluida', nome: 'Mostra cultural', tipo: 'cultura', descricao: 'Apresentação das turmas', relatorio: {
    resumoParceiros: 'Mostra aberta', resultados: 'Conteúdo restrito', interesse: 4, envolvimento: 3, avaliacaoColetiva: 'Trabalho cooperativo' } });
  await login(page, await users.admin());
  await page.goto('/admin/projects');
  await page.getByText('Relatórios de atividades para parceiros', { exact: true }).click();
  await page.getByText('Carregar atividades concluídas').click();
  await page.getByRole('combobox', { name: 'Atividade vinculada' }).selectOption('a');
  await page.getByLabel('Resultados para parceiros').fill('Realizamos uma exposição');
  await expect(page.getByLabel('Objetivos e descrição para parceiros')).toHaveValue('Objetivo interno');
  await page.getByLabel('Objetivos e descrição para parceiros').fill('Aproximar a comunidade');
  await expect(page.getByLabel('Desafios para parceiros')).toHaveValue('Desafio interno');
  await page.getByLabel('Desafios para parceiros').fill('Ampliar o espaço');
  await expect(page.getByLabel('Próximos passos para parceiros')).toHaveValue('Passo interno');
  await page.getByLabel('Próximos passos para parceiros').fill('Abrir nova turma');
  await expect(page.getByText(/três faltas consecutivas/)).toBeVisible();
  await expect(page.getByText(/Baixa frequência/)).toBeVisible();
  await expect(page.getByRole('listbox', { name: 'Chamadas da ONG' })).toHaveValues(['r']);
  await page.getByText('Gerar síntese das avaliações').click();
  await expect(page.getByLabel('Síntese psicossocial coletiva')).toHaveValue(/100%/);
  await page.getByLabel('Síntese psicossocial coletiva').fill('Melhora da interação');
  await page.getByRole('listbox', { name: 'Chamadas da ONG' }).selectOption('r');
  await page.getByLabel('Revisei o conteúdo', { exact: false }).check();
  await page.getByLabel(/Incluir automaticamente/).check();
  await page.getByText('Publicar relatório', { exact: true }).click();
  await expect(page.getByText('Relatório publicado.')).toBeVisible();
  await page.getByText('Acesso de parceiros', { exact: true }).click();
  await page.getByLabel('E-mail do parceiro').fill(partner.email);
  await page.getByRole('combobox', { name: 'Financiamento' }).selectOption('program:p1');
  await page.getByRole('button', { name: 'Conceder acesso' }).click();
  await expect(page.getByText('Acesso concedido.')).toBeVisible();
  await page.getByText('Consultar vínculos concedidos').click();
  await expect(page.getByRole('button', { name: 'Programa · Programa financiado' })).toBeVisible();
  await setDoc('classAttendanceRolls/later', { organization: 'ong', classGroup: 'Oficina', sessionDate: new Date(),
    students: Array.from({ length: 5 }, (_, i) => ({ name: 'Estudante ' + i, present: true })) });
  const second = await browser.newPage({ viewport: page.viewportSize(), baseURL: new URL(page.url()).origin });
  try {
    await login(second, partner);
    await expect(second).toHaveURL(/\/indicadores$/);
    await expect(second.getByText('Atividades concluídas', { exact: true }).locator('..').locator('dd')).toHaveText('2');
    await expect(second.getByText('Mostra aberta')).toBeVisible();
    await expect(second.getByText('Trabalho cooperativo')).toBeVisible();
    await expect(second.getByText(/Presenças individuais · 10/)).toBeVisible();
    await expect(second.getByText(/^Bolsa Família · 5/)).toBeVisible();
    await expect(second.getByText(/^Famílias beneficiárias · 5/)).toBeVisible();
    await expect(second.getByRole('heading', { name: 'Atividade', exact: true })).toBeVisible();
    await expect(second.getByText('Aproximar a comunidade')).toBeVisible();
    await expect(second.getByText(/Mostra cultural|Apresentação das turmas/)).toHaveCount(0);
    await expect(second.getByText('O detalhamento desta atividade aguarda revisão da equipe.')).toBeVisible();
    await expect(second.getByText('Ampliar o espaço')).toBeVisible();
    await expect(second.getByText('Abrir nova turma')).toBeVisible();
    await expect(second.getByText(/Objetivo interno|Desafio interno|Passo interno/)).toHaveCount(0);
    await expect(second.getByText('Participantes com três faltas consecutivas · 0 de 5')).toBeVisible();
    await expect(second.getByText(/Interesse da turma .*80/)).toBeVisible();
    await expect(second.getByText(/Permanência 100%/)).toBeVisible();
    await expect(second.getByText('Conteúdo restrito')).toHaveCount(0);
    await expect(second.getByRole('combobox', { name: 'Financiamento' }).locator('option')).toHaveText(['Programa · Programa financiado']);
    await expect(second.getByText('Realizamos uma exposição')).toBeVisible();
    await expect(second.getByText(/Aluno privado/)).toHaveCount(0);
    await expect(second.getByText('Interno privado')).toHaveCount(0);
    await expect(second.getByText('Melhora da interação')).toBeVisible();
    await expect(second.getByText('Frequência nas chamadas (%) · 80')).toBeVisible();
    await expect(second.getByText('Engajamento · participação (%) · 100')).toBeVisible();
    for (const format of ['PDF', 'Excel']) {
      const pending = second.waitForEvent('download');
      await second.getByText('Exportar ' + format).click();
      expect(await (await pending).failure()).toBeNull();
    }
    await page.getByRole('button', { name: 'Revogar acesso' }).click();
    await expect(page.getByText('Acesso revogado.')).toBeVisible();
    await second.getByRole('button', { name: 'Atualizar vínculos' }).click();
    await expect(second.getByText('Nenhum financiamento autorizado.')).toBeVisible();
  } finally { await second.close(); }
});
