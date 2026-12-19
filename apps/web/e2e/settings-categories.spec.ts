import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import {
  clearFocus,
  clearPlans,
  clearQuests,
  clearReviews,
  createQuest,
  enter,
  shift,
  sql,
  today as apiToday,
} from './support/aether';

interface Catalog {
  categories: Array<{ id: number; name: string; archived: boolean }>;
  reasons: Array<{ id: number; name: string }>;
}

async function catalog(request: APIRequestContext): Promise<Catalog> {
  return (await (await request.get('/api/catalog')).json()) as Catalog;
}

async function categoryId(request: APIRequestContext, name: string): Promise<number> {
  const found = (await catalog(request)).categories.find((c) => c.name === name);
  expect(found).toBeDefined();
  return found!.id;
}

async function xpToday(request: APIRequestContext): Promise<number> {
  const body = (await (await request.get('/api/player/progress')).json()) as { xpToday: number };
  return body.xpToday;
}

/** Primeiro dia da semana (conforme o início da semana do jogador) que contém `day`. */
async function weekOf(request: APIRequestContext, day: string): Promise<string> {
  const player = (await (await request.get('/api/player')).json()) as { weekStart: number };
  const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
  return shift(day, -((dow - player.weekStart + 7) % 7));
}

const dialog = (page: Page) => page.getByRole('dialog');

async function openTab(page: Page, tab: 'Categorias' | 'Metas' | 'Outros') {
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Configurações' })).toBeVisible();
  await dialog(page).getByRole('button', { name: tab, exact: true }).click();
}

test.beforeEach(async ({ request }) => {
  await clearQuests(request);
  await clearPlans();
  await clearFocus();
  await clearReviews();
  await sql('delete from weekly_goals');
  await request.patch('/api/player', { data: { onboarded: true } });
});

test.afterEach(async ({ request }) => {
  await clearFocus();
  await clearQuests(request);
  await clearReviews();
  await sql('delete from weekly_goals');
});

test('criar uma categoria a põe nas opções da quest; o mesmo nome ativo é recusado', async ({
  page,
}) => {
  await enter(page);
  await openTab(page, 'Categorias');
  await expect(dialog(page).getByRole('button', { name: /^AWS/ })).toBeVisible();

  await dialog(page).getByRole('button', { name: '+ Categoria' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Categoria' })).toBeVisible();
  await dialog(page).getByLabel('Nome').fill('Música');
  await dialog(page).getByLabel('Ícone').selectOption({ label: 'Estrela' });
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog(page).getByRole('button', { name: /^Música/ })).toBeVisible();

  await dialog(page).getByRole('button', { name: '+ Categoria' }).click();
  await dialog(page).getByLabel('Nome').fill('Música');
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog(page).getByText('Já existe uma categoria com esse nome.')).toBeVisible();

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Nova quest' }).click();
  await expect(
    dialog(page).getByLabel('Categoria').getByRole('option', { name: 'Música' }),
  ).toHaveCount(1);
});

test('arquivar a categoria a tira das novas quests, mas a quest antiga continua mostrando o nome', async ({
  page,
  request,
}) => {
  const created = await request.post('/api/categories', {
    data: { name: 'Pintura', color: '#aa3366', icon: 'heart' },
  });
  expect(created.ok()).toBe(true);
  const { id } = (await created.json()) as { id: number };
  const day = await apiToday(request);
  const quest = await request.post('/api/quests', {
    data: { title: 'Quadro a óleo', date: day, categoryId: id },
  });
  expect(quest.ok()).toBe(true);

  await enter(page);
  await openTab(page, 'Categorias');
  await dialog(page)
    .getByRole('button', { name: /^Pintura/ })
    .click();
  await expect(dialog(page).getByText('Sem tempo.')).toBeHidden();
  await dialog(page).getByRole('button', { name: 'Arquivar' }).click();
  await expect(dialog(page).getByRole('button', { name: /^Pintura/ })).toContainText('Arquivada');

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Nova quest' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Nova quest' })).toBeVisible();
  await expect(
    dialog(page).getByLabel('Categoria').getByRole('option', { name: 'Pintura' }),
  ).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^Quadro a óleo/ }).click();
  await expect(dialog(page).getByText('Pintura', { exact: true })).toBeVisible();

  // A API também recusa uma quest nova na categoria arquivada.
  const refused = await request.post('/api/quests', {
    data: { title: 'Outro quadro', date: day, categoryId: id },
  });
  expect(refused.status()).toBe(422);
});

test('tipo arquivado some do editor de quest e o padrão passa a ser um tipo ativo', async ({
  page,
  request,
}) => {
  const types = (await (await request.get('/api/catalog')).json()) as {
    types: Array<{ id: number; name: string }>;
  };
  const ids = ['Outros', 'Prática'].map((n) => types.types.find((t) => t.name === n)!.id);
  try {
    for (const id of ids)
      expect((await request.post(`/api/activity-types/${id}/archive`)).ok()).toBe(true);
    await enter(page);
    await page.getByRole('button', { name: 'Nova quest' }).click();
    const box = dialog(page);
    await expect(box.getByRole('heading', { name: 'Nova quest' })).toBeVisible();
    const type = box.getByLabel('Tipo de atividade');
    await expect(type.getByRole('option', { name: 'Outros' })).toHaveCount(0);
    await expect(type.getByRole('option', { name: 'Prática' })).toHaveCount(0);
    await expect(type.getByRole('option', { name: 'Projeto' })).toHaveCount(1);
    await box.getByLabel('Título').fill('Quest com tipo ativo');
    await box.getByRole('button', { name: 'Salvar quest' }).click();
    await expect(box).toBeHidden();
    await expect(page.getByRole('button', { name: /^Quest com tipo ativo/ })).toBeVisible();
  } finally {
    for (const id of ids) await request.post(`/api/activity-types/${id}/unarchive`);
  }
});

test('renomear o motivo Cansaço muda o nome no encerramento do dia', async ({ page, request }) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Estudar inglês', date: day });
  const reason = (await catalog(request)).reasons.find((r) => r.name === 'Cansaço');
  expect(reason).toBeDefined();
  try {
    await enter(page);
    await openTab(page, 'Outros');
    await expect(dialog(page).getByRole('button', { name: 'Estudo teórico' })).toBeVisible();
    await dialog(page).getByText('Motivos de impedimento').click();
    await dialog(page).getByRole('button', { name: 'Cansaço', exact: true }).click();
    await dialog(page).getByLabel('Nome').fill('Exaustão');
    await dialog(page).getByRole('button', { name: 'Salvar' }).click();
    // Volta para a aba Outros (as dobras reabrem como na V8).
    await expect(dialog(page).getByRole('button', { name: 'Estudo teórico' })).toBeVisible();
    await dialog(page).getByText('Motivos de impedimento').click();
    await expect(dialog(page).getByRole('button', { name: 'Exaustão', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Encerrar dia', exact: true }).click();
    await dialog(page).getByRole('button', { name: 'Continuar' }).click();
    await expect(dialog(page).getByRole('heading', { name: 'Pendências' })).toBeVisible();
    const options = dialog(page).getByLabel('Motivo').getByRole('option');
    await expect(options.filter({ hasText: 'Exaustão' })).toHaveCount(1);
    await expect(options.filter({ hasText: 'Cansaço' })).toHaveCount(0);
  } finally {
    await request.patch(`/api/impediment-reasons/${reason!.id}`, { data: { name: 'Cansaço' } });
  }
});

test('um motivo arquivado some do encerramento e a API recusa reagendar com ele', async ({
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Ler o capítulo', date: day });
  const created = await request.post('/api/impediment-reasons', {
    data: { name: 'Greve de ônibus' },
  });
  const { id } = (await created.json()) as { id: number };
  expect((await request.post(`/api/impediment-reasons/${id}/archive`)).ok()).toBe(true);

  const moved = await request.post(`/api/quests/${quest.id}/move`, {
    data: { date: shift(day, 1), reasonId: id },
  });
  expect(moved.status()).toBe(422);
  expect(((await moved.json()) as { code: string }).code).toBe('QUEST_REASON_ARCHIVED');

  const review = await request.put(`/api/days/${day}/review`, {
    data: { items: [{ questId: quest.id, action: 'tomorrow', reasonId: id }] },
  });
  expect(review.status()).toBe(422);
});

test('meta de 1h para AWS: foco de 1h mostra 100% e rende +50 XP uma vez só', async ({
  page,
  request,
}) => {
  const aws = await categoryId(request, 'AWS');
  const day = await apiToday(request);
  const quest = await request.post('/api/quests', {
    data: { title: 'Praticar S3', date: day, categoryId: aws },
  });
  const { id: questId } = (await quest.json()) as { id: number };

  await enter(page);
  await openTab(page, 'Metas');
  await expect(dialog(page).getByText('Nenhuma meta cadastrada.')).toBeVisible();
  await dialog(page).getByRole('button', { name: '+ Meta semanal' }).click();
  await dialog(page).getByLabel('Categoria').selectOption({ label: 'AWS' });
  await dialog(page).getByLabel('Horas desejadas').fill('1');
  await dialog(page).getByRole('button', { name: 'Salvar meta' }).click();
  await expect(dialog(page).getByRole('button', { name: /^AWS · 1h/ })).toContainText('Ativa');

  // A mesma categoria não aceita outra meta no mesmo período.
  await dialog(page).getByRole('button', { name: '+ Meta semanal' }).click();
  await dialog(page).getByLabel('Categoria').selectOption({ label: 'AWS' });
  await dialog(page).getByRole('button', { name: 'Salvar meta' }).click();
  await expect(
    dialog(page).getByText('Já existe uma meta nesse período. Edite a meta existente.'),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  const before = await xpToday(request);
  const saved = await request.post('/api/focus/sessions', {
    data: { questId, day, minutes: 60, start: '09:00' },
  });
  expect(saved.ok()).toBe(true);
  expect(await xpToday(request)).toBe(before + 50);

  // Mais tempo na semana não paga de novo.
  const more = await request.post('/api/focus/sessions', {
    data: { questId, day, minutes: 30, start: '11:00' },
  });
  expect(more.ok()).toBe(true);
  expect(await xpToday(request)).toBe(before + 50);

  await openTab(page, 'Metas');
  await dialog(page)
    .getByRole('button', { name: /^AWS · 1h/ })
    .click();
  await expect(dialog(page).getByRole('heading', { name: 'Meta semanal' })).toBeVisible();
  await expect(dialog(page).getByText('150%')).toBeVisible();
  await expect(dialog(page).getByText('1h 30min / 1h')).toBeVisible();
  await expect(dialog(page).getByText('Semanas atingidas')).toBeVisible();
});

test('editar a meta para 2h preserva a semana passada com 1h e o histórico mostra as duas versões', async ({
  page,
  request,
}) => {
  const aws = await categoryId(request, 'AWS');
  const day = await apiToday(request);
  const week = await weekOf(request, day);
  const lastWeekDay = shift(week, -3);
  await sql(
    'insert into weekly_goals ("categoryId", minutes, "startWeek", repeat, "updatedAt") values ($1, 60, $2, true, now())',
    [aws, shift(week, -14)],
  );
  const quest = await request.post('/api/quests', {
    data: { title: 'Laboratório de IAM', date: day, categoryId: aws },
  });
  const { id: questId } = (await quest.json()) as { id: number };
  expect(
    (
      await request.post('/api/focus/sessions', {
        data: { questId, day: lastWeekDay, minutes: 60, start: '09:00' },
      })
    ).ok(),
  ).toBe(true);

  await enter(page);
  await openTab(page, 'Metas');
  await dialog(page)
    .getByRole('button', { name: /^AWS · 1h/ })
    .click();
  await expect(dialog(page).getByText('Semanas atingidas')).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Alterar meta' }).click();
  await dialog(page).getByLabel('Horas desejadas').fill('2');
  await dialog(page).getByRole('button', { name: 'Salvar meta' }).click();

  await expect(dialog(page).getByRole('button', { name: /^AWS · 2h/ })).toContainText('Ativa');
  await dialog(page)
    .getByRole('button', { name: /^AWS · 1h/ })
    .click();
  // A semana passada continua avaliada com 1h (100%), mesmo com a meta nova de 2h.
  await expect(dialog(page).getByText('1h / 1h')).toBeVisible();
  await expect(dialog(page).getByText(/· 100%$/)).toBeVisible();
  await dialog(page)
    .getByText(/Versões da meta · 2/)
    .click();
  await expect(dialog(page).getByText('1h · esta', { exact: true })).toBeVisible();
  await expect(dialog(page).getByText('2h', { exact: true })).toBeVisible();
});

test('mudar o início da semana realinha as metas; desativar grava o fim', async ({
  page,
  request,
}) => {
  const aws = await categoryId(request, 'AWS');
  const day = await apiToday(request);
  const week = await weekOf(request, day);
  const created = await request.post('/api/goals', {
    data: { categoryId: aws, minutes: 90, week: day, repeat: true },
  });
  expect(created.ok()).toBe(true);
  const goal = (await created.json()) as { id: number; startWeek: string };
  expect(goal.startWeek).toBe(week);

  const player = (await (await request.get('/api/player')).json()) as { weekStart: number };
  const other = player.weekStart === 1 ? 0 : 1;
  try {
    expect((await request.patch('/api/player', { data: { weekStart: other } })).ok()).toBe(true);
    const list = (await (await request.get('/api/goals')).json()) as Array<{ startWeek: string }>;
    const realigned = await weekOf(request, day);
    expect(list[0].startWeek).toBe(realigned);
  } finally {
    await request.patch('/api/player', { data: { weekStart: player.weekStart } });
  }

  await enter(page);
  await openTab(page, 'Metas');
  await dialog(page)
    .getByRole('button', { name: /^AWS · 1.5h/ })
    .click();
  await dialog(page).getByRole('button', { name: 'Desativar' }).click();
  // Uma meta desativada na semana em que começou nunca valeu: sai da lista.
  await expect(dialog(page).getByText('Nenhuma meta cadastrada.')).toBeVisible();
  expect(((await (await request.get('/api/goals')).json()) as unknown[]).length).toBe(0);
});
