import { expect, login, test, users } from './support/fixtures';
import { setDoc } from './support/emulator';

test('Os dois painéis exibem a leitura diária responsiva com o botão de contexto', async ({ page }) => {
  await page.route('**/getDailyReading', route => route.abort());
  await login(page, await users.admin());
  for (const path of ['/painel', '/admin']) {
    const title = 'Versículo do Dia';
    await page.goto(path);
    const card = page.getByRole('region', { name: title });
    await expect(card.getByRole('heading', { name: title })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Ler contexto completo' })).toHaveAttribute('aria-haspopup', 'dialog');
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(card.locator('blockquote')).toBeVisible();
      expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
    }
  }
});

test('Ações de eventos ficam alinhadas acima de Compartilhar em cartões com conteúdos diferentes', async ({ page }) => {
  const common = {
    date: new Date('2027-03-01T12:00:00Z'), time: '09:00', location: 'Templo',
    category: { id: 'culto', name: 'Culto', color: '#10665e' }, isPublic: true, status: 'scheduled'
  };
  await setDoc('events/curto', { ...common, title: 'Encontro breve', description: '', requiresConfirmation: true });
  await setDoc('events/longo', { ...common, title: 'Encontro comunitário com programação estendida',
    description: 'Atividade aberta para toda a comunidade. '.repeat(8), maxParticipants: 60 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, await users.admin());
  await page.goto('/events');
  const footers = page.locator('.resource-card .resource-share');
  await expect(footers).toHaveCount(2);
  await expect(footers.first()).toBeVisible();
  const details = page.getByRole('button', { name: /Ver detalhes/ });
  const confirm = page.getByRole('button', { name: 'Confirmar Presença' });
  await expect(confirm).toBeVisible();
  await expect(details).toHaveCount(2);
  await expect.poll(async () => {
    const centers = await Promise.all([details.first(), details.last(), confirm].map(button =>
      button.evaluate(el => el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2)
    ));
    return Math.max(...centers) - Math.min(...centers);
  }).toBeLessThan(2);
  await expect.poll(async () => {
    const positions = await footers.evaluateAll(items => items.map(item => item.getBoundingClientRect().bottom));
    return Math.abs(positions[0] - positions[1]);
  }).toBeLessThan(2);
  await page.setViewportSize({ width: 320, height: 850 });
  const card = page.locator('.resource-card').filter({ has: confirm });
  const divider = await card.locator('.resource-share').evaluate(el => el.getBoundingClientRect().top);
  expect(await confirm.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(divider);
  expect(await card.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
});

test('Devocionais e Projetos mantêm as ações junto da divisória de compartilhamento', async ({ page }) => {
  const now = new Date();
  const dates = { createdAt: now, updatedAt: now };
  for (const id of ['curto', 'longo']) {
    const content = 'Encontro da comunidade. '.repeat(id === 'curto' ? 1 : 10);
    await setDoc('projects/' + id, {
      ...dates, name: id, description: content, objectives: [content], responsible: 'Equipe',
      startDate: now, endDate: new Date(now.getTime() + 86400000), createdBy: 'audit',
      status: 'active', category: 'Social', requiresApproval: true
    });
    await setDoc('devotionals/' + id, {
      ...dates, title: id, content, author: 'Equipe', bibleReference: 'João 8:32', readingTime: 3,
      publishDate: new Date(now.getTime() - 86400000), isPublished: true, likes: [], bookmarks: [], tags: [],
      category: { id: 'geral', name: 'Geral', icon: 'bookOpen', color: '#10665e' }
    });
  }
  await login(page, await users.admin());
  for (const route of ['/devotionals', '/projects']) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(route);
    const actions = page.locator('.resource-card .resource-actions');
    await expect(actions).toHaveCount(2);
    await expect.poll(async () => {
      const positions = await actions.evaluateAll(rows => rows.map(row => row.getBoundingClientRect().bottom));
      return Math.abs(positions[0] - positions[1]);
    }).toBeLessThan(2);
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const shares = page.locator('.resource-actions + .resource-share');
      await expect(shares).toHaveCount(2);
      const gaps = await shares.evaluateAll(rows => rows.map(row =>
        row.getBoundingClientRect().top - row.previousElementSibling!.getBoundingClientRect().bottom
      ));
      expect(gaps.every(gap => gap > 0 && gap <= 17)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
});

test('Fórum abre categorias, tópicos e respostas no novo visual', async ({ page }) => {
  const category = { id: 'estudo', slug: 'estudo-biblico', name: 'Estudo Bíblico', description: 'Leituras em grupo',
    color: '#10665e', icon: '📖', isActive: true, displayOrder: 1, topicCount: 1, replyCount: 1 };
  const dates = { createdAt: new Date(), updatedAt: new Date() };
  await setDoc('forumCategories/estudo', { ...category, ...dates });
  await setDoc('forumTopics/leitura', { ...dates, category, categoryId: category.id, authorName: 'Equipe',
    title: 'Leitura da semana', content: 'Reflexão sobre o encontro.', status: 'published', tags: ['leitura'],
    likes: [], isPinned: true, viewCount: 8, replyCount: 1 });
  await setDoc('forumReplies/resposta', { ...dates, topicId: 'leitura', authorName: 'Participante',
    content: 'Minha contribuição.', likes: [], status: 'published' });
  await page.setViewportSize({ width: 390, height: 850 });
  await login(page, await users.admin());
  await page.goto('/forum/estudo-biblico');
  await expect(page.locator('.forum-category-banner')).toContainText('Estudo Bíblico');
  await expect(page.locator('.forum-post').first()).toContainText('Leitura da semana');
  await page.getByRole('link', { name: 'Ver Tópico' }).click();
  await expect(page.locator('.forum-reply')).toContainText('Minha contribuição.');
  await expect(page.getByRole('textbox', { name: 'Sua Resposta' })).toBeVisible();
  await page.getByRole('link', { name: 'Categorias' }).click();
  await expect(page.locator('.forum-category .lucide-book-open')).toBeVisible();
});

test('Assistidos adapta a lista ao celular e Membros mantém os ícones das abas', async ({ page }) => {
  await setDoc('assistidos/redesign', {
    nome: 'Pessoa com nome suficientemente longo para validar a tabela', status: 'ativo',
    telefone: '(81) 99999-9999', dataNascimento: new Date('1980-04-01'), endereco: { cidade: 'Recife' },
    necessidades: ['alimentacao', 'moradia'], familiares: [], atendimentos: []
  });
  await login(page, await users.admin());
  await page.goto('/admin/assistidos');
  const region = page.getByRole('region', { name: 'Lista de assistidos' });
  const row = region.getByRole('row').filter({ hasText: /Pessoa com nome/ });
  await expect(row.getByText(/Pessoa com nome/)).toBeVisible();
  await expect(region.getByRole('columnheader', { name: 'Necessidades' })).toBeVisible();
  await expect(page.getByRole('search', { name: 'Filtros de assistidos' })).toBeVisible();

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(row).toHaveCSS('display', 'grid');
    await expect(page.locator('.record-metrics .screen-metrics')).toHaveCSS('grid-template-columns', /^\S+ \S+$/);
    await expect(row.getByRole('button', { name: 'Atender' })).toBeVisible();
    await expect(row.getByText('(81) 99999-9999')).toBeVisible();
    expect(await region.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.goto('/admin/members');
  const tabs = page.getByRole('navigation', { name: 'Seções de membros' });
  const birthdays = tabs.getByRole('button', { name: /Aniversários/ });
  await expect(birthdays.locator('.lucide-cake')).toBeVisible();
  await birthdays.click();
  await expect(birthdays).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: /Aniversários deste Mês/ })).toBeVisible();
});


test('as ações dos pedidos de oração usam ícones de traço com nomes acessíveis', async ({ page }) => {
  const record = { name: 'Pedido de teste', request: 'Uma mensagem para a equipe.', createdAt: new Date() };
  await setDoc('prayerRequests/pendente', { ...record, status: 'pending' });
  await setDoc('prayerRequests/aprovado', { ...record, status: 'approved' });
  await login(page, await users.admin());
  await page.goto('/admin/prayer-requests');
  const table = page.getByRole('region', { name: 'Pedidos de oração' });
  await expect(table.getByRole('button', { name: 'Aprovar' }).locator('.lucide-check')).toBeVisible();
  await expect(table.getByRole('button', { name: 'Rejeitar' }).locator('.lucide-x')).toBeVisible();
  await expect(table.getByRole('button', { name: 'Marcar como respondido' }).locator('.lucide-hand-heart')).toBeVisible();
  await expect(table.getByRole('button', { name: 'Excluir' }).locator('.lucide-trash-2')).toHaveCount(2);
});
