import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import {
  controlClock,
  enter,
  resetDb,
  settleProgress,
  setServerClock,
  shift,
} from './support/aether';

// Sexta-feira 18/12/2026, meio-dia em Brasília: a semana atual (segunda a domingo) é 14/12 a 20/12.
const FRIDAY = Date.parse('2026-12-18T15:00:00Z');
const TODAY = '2026-12-18';

const dialog = (page: Page) => page.getByRole('dialog');
/** Cartão de um indicador da faixa (`.metrics`). */
const metric = (page: Page, name: string) =>
  page
    .locator('.metrics > div')
    .filter({ has: page.locator('small', { hasText: new RegExp(`^${name}$`) }) });

async function categoryId(request: APIRequestContext, name: string): Promise<number> {
  const catalog = (await (await request.get('/api/catalog')).json()) as {
    categories: Array<{ id: number; name: string }>;
  };
  return catalog.categories.find((c) => c.name === name)!.id;
}

async function quest(
  request: APIRequestContext,
  body: Record<string, unknown>,
): Promise<{ id: number; title: string }> {
  const response = await request.post('/api/quests', { data: body });
  expect(response.ok()).toBe(true);
  return (await response.json()) as { id: number; title: string };
}

/** Tempo registrado numa quest em `day` (minutos), pelo registro manual. */
async function track(request: APIRequestContext, questId: number, day: string, minutes: number) {
  const response = await request.post('/api/focus/sessions', { data: { questId, day, minutes } });
  expect(response.ok()).toBe(true);
}

async function open(page: Page, path = '/dashboard') {
  // Conquistas liberadas pelo cenário não devem abrir diálogos na frente do Dashboard.
  await settleProgress(page.request);
  await controlClock(page, FRIDAY);
  await enter(page, path);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
}

test.beforeEach(async () => {
  await resetDb();
});

test('sem registros no período: mensagem, Mudar período e Planejar hoje; metas vazias com Criar meta', async ({
  page,
}) => {
  await open(page);
  await expect(page.getByText('14/12 – 18/12 · Comparação com 07/12 – 11/12')).toBeVisible();
  await expect(page.getByText('Sem registros neste período.')).toBeVisible();
  await expect(page.getByText('Nenhuma meta neste recorte.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Criar meta' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Visão geral' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Execução' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Diagnóstico' })).toBeVisible();

  await page.getByRole('button', { name: 'Mudar período' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Período' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();

  await page.getByRole('button', { name: 'Planejar hoje' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('o filtro que não encontra nada mostra a mensagem e Limpar filtros volta ao normal', async ({
  page,
}) => {
  const ai = await categoryId(page.request, 'Engenharia de IA');
  const q = await quest(page.request, { title: 'Estudar embeddings', date: TODAY, categoryId: ai });
  await track(page.request, q.id, TODAY, 30);
  await open(page);
  await expect(page.getByText('Sem registros neste período.')).toBeHidden();

  await page.getByRole('button', { name: 'Filtros' }).click();
  await dialog(page).getByLabel('Categoria').selectOption({ label: 'AWS' });
  await dialog(page).getByRole('button', { name: 'Aplicar' }).click();

  await expect(page.getByText('Nenhum resultado para os filtros.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filtros · 1' })).toBeVisible();
  await expect(page).toHaveURL(/cat=/);
  await page.reload();
  await page.getByRole('button', { name: 'Acessar painel' }).click();
  await expect(page.getByText('Nenhum resultado para os filtros.')).toBeVisible();

  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(page.getByText('Nenhum resultado para os filtros.')).toBeHidden();
  await expect(metric(page, 'Foco')).toContainText('30min');
  await expect(page).not.toHaveURL(/cat=/);
});

test('a pílula dos filtros ativos limpa tudo; o filtro vale para os indicadores', async ({
  page,
}) => {
  const ai = await categoryId(page.request, 'Engenharia de IA');
  const aws = await categoryId(page.request, 'AWS');
  const a = await quest(page.request, { title: 'Estudar embeddings', date: TODAY, categoryId: ai });
  const b = await quest(page.request, {
    title: 'Resolver exercícios AWS',
    date: TODAY,
    categoryId: aws,
  });
  await track(page.request, a.id, TODAY, 60);
  await track(page.request, b.id, TODAY, 30);
  await open(page);
  await expect(metric(page, 'Foco')).toContainText('1h 30min');

  await page.getByRole('button', { name: 'Filtros' }).click();
  await dialog(page).getByLabel('Categoria').selectOption({ label: 'AWS' });
  await dialog(page).getByRole('button', { name: 'Aplicar' }).click();
  await expect(metric(page, 'Foco')).toContainText('30min');
  const pill = page.locator('button.pill');
  await expect(pill).toHaveText('AWS ×');

  await pill.click();
  await expect(metric(page, 'Foco')).toContainText('1h 30min');
  await expect(pill).toBeHidden();
});

test('2h de foco nesta semana e 1h na anterior: Foco mostra 2h, +100% e ant. 1h', async ({
  page,
}) => {
  const ai = await categoryId(page.request, 'Engenharia de IA');
  const q = await quest(page.request, { title: 'Estudar embeddings', date: TODAY, categoryId: ai });
  await track(page.request, q.id, '2026-12-17', 120);
  await track(page.request, q.id, '2026-12-10', 60);
  await open(page);
  const foco = metric(page, 'Foco');
  await expect(foco).toContainText('2h');
  await expect(foco).toContainText('+100% · ant. 1h');
});

test('uma quest adiada 3 vezes no período conta 1 em Adiadas e aparece nos insights com as evidências', async ({
  page,
}) => {
  const q = await quest(page.request, { title: 'Publicar artigo no LinkedIn', date: '2026-12-14' });
  for (const date of ['2026-12-15', '2026-12-16', TODAY]) {
    const moved = await page.request.post(`/api/quests/${q.id}/move`, { data: { date } });
    expect(moved.ok()).toBe(true);
  }
  await open(page);
  await expect(metric(page, 'Adiadas')).toContainText('1');
  await expect(metric(page, 'Adiadas')).toContainText('ant. 0');

  await page.getByRole('button', { name: '1 quest adiada três vezes ou mais' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Evidências' })).toBeVisible();
  await expect(dialog(page).getByText('Publicar artigo no LinkedIn').first()).toBeVisible();
  await expect(dialog(page).getByText('Pendente')).toBeVisible();
  await expect(
    dialog(page).getByText(
      'Divida “Publicar artigo no LinkedIn” em uma primeira etapa de 15 minutos.',
    ),
  ).toBeVisible();

  // Abre os detalhes da quest a partir da evidência.
  await dialog(page)
    .getByRole('button', { name: /Publicar artigo no LinkedIn/ })
    .click();
  await expect(dialog(page).getByRole('heading', { name: 'Detalhes da quest' })).toBeVisible();
});

test('a sugestão do primeiro ponto de atenção aparece nos insights', async ({ page }) => {
  const q = await quest(page.request, { title: 'Publicar artigo', date: '2026-12-14' });
  for (const date of ['2026-12-15', '2026-12-16', TODAY]) {
    await page.request.post(`/api/quests/${q.id}/move`, { data: { date } });
  }
  await open(page);
  await expect(page.getByRole('heading', { name: 'Pontos de atenção' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sugestão' })).toBeVisible();
  await expect(
    page.getByText('Divida “Publicar artigo” em uma primeira etapa de 15 minutos.'),
  ).toBeVisible();
});

test('sem dados suficientes para comparar, os insights avisam e não inventam conclusões', async ({
  page,
}) => {
  const q = await quest(page.request, { title: 'Estudar', date: TODAY });
  await page.request.post(`/api/quests/${q.id}/complete`);
  await settleProgress(page.request);
  await open(page);
  await expect(
    page.getByText('Ainda não há evidências suficientes para uma comparação.'),
  ).toBeVisible();
  await expect(metric(page, 'Conclusão')).toContainText('100%');
  // Sem prioridades no período, a taxa não existe: "—", nunca 0%.
  await expect(metric(page, 'Prioridades')).toContainText('—');
  await expect(metric(page, 'Prioridades')).not.toContainText('0%');
});

test('clicar num dia do calendário abre o detalhe daquele dia', async ({ page }) => {
  const ai = await categoryId(page.request, 'Engenharia de IA');
  const done = await quest(page.request, {
    title: 'Estudar embeddings',
    date: TODAY,
    categoryId: ai,
  });
  await quest(page.request, { title: 'Treino de força', date: TODAY });
  await track(page.request, done.id, '2026-12-17', 120);
  await page.request.post(`/api/quests/${done.id}/complete`);
  await settleProgress(page.request);
  await open(page);

  // Quinta: 2h de foco (faixa até 2h); sexta: sem foco.
  const thursday = page.getByRole('button', { name: '17/12 · 2h' });
  await expect(thursday).toHaveClass(/heat2/);
  // Sem prioridade concluída no dia e sem meta diária, nenhum dia é cumprido.
  await expect(page.getByText('0 dias cumpridos')).toBeVisible();

  await page.getByRole('button', { name: '18/12 · 0min' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Sex · 18/12/2026' })).toBeVisible();
  await expect(dialog(page).locator('.metrics')).toContainText('1/2');
  await expect(dialog(page).getByRole('button', { name: /Estudar embeddings/ })).toContainText(
    'Concluída',
  );
  await expect(dialog(page).getByRole('button', { name: /Treino de força/ })).toContainText(
    'Pendente',
  );
  await expect(dialog(page).getByText('XP do dia')).toBeVisible();
  await dialog(page).getByText('Reflexão').click();
  await expect(dialog(page).getByText('Sem revisão registrada.')).toBeVisible();

  await dialog(page).getByRole('button', { name: 'Abrir dia' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('o detalhe do dia mostra o foco por categoria e as sessões do dia', async ({ page }) => {
  const ai = await categoryId(page.request, 'Engenharia de IA');
  const q = await quest(page.request, { title: 'Estudar embeddings', date: TODAY, categoryId: ai });
  await track(page.request, q.id, '2026-12-17', 90);
  await open(page);
  await page.getByRole('button', { name: '17/12 · 1h 30min' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Qui · 17/12/2026' })).toBeVisible();
  await dialog(page).getByText('Foco e sessões').click();
  await expect(dialog(page).getByText('Engenharia de IA')).toBeVisible();
  await expect(
    dialog(page)
      .getByRole('button', { name: /Estudar embeddings/ })
      .last(),
  ).toContainText('1h 30min');
});

test('personalizado com 400 dias mostra a mensagem de limite; um intervalo válido muda a comparação', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Semana atual' }).click();
  await dialog(page).getByLabel('Período').selectOption({ label: 'Personalizado' });
  await dialog(page).getByLabel('De', { exact: true }).fill(shift(TODAY, -399));
  await dialog(page).getByLabel('Até').fill(TODAY);
  await dialog(page).getByRole('button', { name: 'Aplicar' }).click();
  await expect(dialog(page).getByRole('alert')).toHaveText(
    'O período personalizado vai de 1 a 366 dias.',
  );

  await dialog(page).getByLabel('De', { exact: true }).fill('2026-12-01');
  await dialog(page).getByRole('button', { name: 'Aplicar' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Personalizado' })).toBeVisible();
  await expect(page.getByText('01/12 – 18/12 · Comparação com 13/11 – 30/11')).toBeVisible();
});

test('a API recusa um personalizado com 400 dias, também fora da tela', async ({ page }) => {
  const response = await page.request.get(
    `/api/dashboard/overview?period=custom&start=${shift(TODAY, -399)}&end=${TODAY}`,
  );
  expect(response.status()).toBe(400);
  expect(((await response.json()) as { code: string }).code).toBe('DASHBOARD_PERIOD_LIMIT');
});

test('B6: em 31/03 o Mês atual compara 01/02 a 28/02', async ({ page }) => {
  await controlClock(page, Date.parse('2026-03-31T15:00:00Z'));
  await enter(page, '/dashboard?periodo=mes');
  await expect(page.getByText('01/03 – 31/03 · Comparação com 01/02 – 28/02')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mês atual' })).toBeVisible();
});

test('desmarcar "mesmos dias decorridos" compara com o mês anterior inteiro', async ({ page }) => {
  await open(page, '/dashboard?periodo=mes');
  await expect(page.getByText('01/12 – 18/12 · Comparação com 01/11 – 18/11')).toBeVisible();
  await page.getByRole('button', { name: 'Mês atual' }).click();
  await dialog(page).getByLabel('Comparar os mesmos dias decorridos').uncheck();
  await dialog(page).getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByText('01/12 – 18/12 · Comparação com 01/11 – 30/11')).toBeVisible();
});

test('tempo por categoria: participação e as quests que contribuíram; arquivada continua no histórico', async ({
  page,
}) => {
  const ai = await categoryId(page.request, 'Engenharia de IA');
  const aws = await categoryId(page.request, 'AWS');
  const a = await quest(page.request, { title: 'Estudar embeddings', date: TODAY, categoryId: ai });
  const b = await quest(page.request, {
    title: 'Resolver exercícios AWS',
    date: TODAY,
    categoryId: aws,
  });
  await track(page.request, a.id, TODAY, 90);
  await track(page.request, b.id, TODAY, 30);
  await page.request.post(`/api/categories/${aws}/archive`);
  await open(page);

  const panel = page.locator('section.box').filter({ hasText: 'Tempo por categoria' });
  await expect(panel.getByRole('button', { name: /Engenharia de IA/ })).toContainText(
    '1h 30min · 75%',
  );
  await expect(panel.getByRole('button', { name: /AWS/ })).toContainText('30min · 25%');

  await panel.getByRole('button', { name: /Engenharia de IA/ }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Engenharia de IA' })).toBeVisible();
  await expect(dialog(page).getByText('Tempo anterior')).toBeVisible();
  await expect(dialog(page).getByRole('button', { name: /Estudar embeddings/ })).toContainText(
    '1h 30min',
  );
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();

  // O filtro de categoria da V8 lista também as arquivadas.
  await page.getByRole('button', { name: 'Filtros' }).click();
  await expect(
    dialog(page).getByLabel('Categoria').locator('option', { hasText: 'AWS' }),
  ).toHaveCount(1);
});

test('metas semanais: barras com Faltam, Gerenciar abre as Configurações e a meta abre o histórico', async ({
  page,
}) => {
  const ai = await categoryId(page.request, 'Engenharia de IA');
  const q = await quest(page.request, { title: 'Estudar embeddings', date: TODAY, categoryId: ai });
  await track(page.request, q.id, TODAY, 330);
  const goal = await page.request.post('/api/goals', {
    data: { categoryId: ai, minutes: 600, week: '2026-12-14', repeat: true },
  });
  expect(goal.ok()).toBe(true);
  await open(page);

  const panel = page.locator('section.box').filter({ hasText: 'Metas semanais' });
  await expect(panel.getByText('Semana de 14/12 · totais da categoria')).toBeVisible();
  const bar = panel.getByRole('button', { name: /Engenharia de IA/ });
  await expect(bar).toContainText('55%');
  await expect(bar).toContainText('5h 30min / 10h · Faltam 4h 30min');

  await bar.click();
  await expect(dialog(page).getByRole('heading', { name: 'Engenharia de IA' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Voltar' }).click();
  await expect(dialog(page)).toBeHidden();

  await panel.getByRole('button', { name: 'Gerenciar' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Configurações' })).toBeVisible();
  await expect(dialog(page).getByRole('button', { name: /Engenharia de IA · 10h/ })).toBeVisible();
});

test('as abas Execução e Diagnóstico abrem pela URL e voltam para a Visão geral', async ({
  page,
}) => {
  // O relógio da API fica na sexta antes de concluir: a conclusão tem de cair na semana mostrada.
  await setServerClock(page.request, FRIDAY);
  const q = await quest(page.request, { title: 'Estudar', date: TODAY });
  await page.request.post(`/api/quests/${q.id}/complete`);
  await settleProgress(page.request);
  await open(page);
  await page.getByRole('button', { name: 'Execução' }).click();
  await expect(page).toHaveURL(/aba=execucao/);
  await expect(page.getByRole('heading', { name: 'Concentração' })).toBeVisible();
  await page.getByRole('button', { name: 'Diagnóstico' }).click();
  await expect(page).toHaveURL(/aba=diagnostico/);
  await expect(page.getByRole('heading', { name: 'Reflexões' })).toBeVisible();
  await page.getByRole('button', { name: 'Visão geral' }).click();
  await expect(metric(page, 'Concluídas')).toContainText('1');
});

test('a semana que começa no domingo muda o intervalo e as colunas do calendário', async ({
  page,
}) => {
  await page.request.patch('/api/player', { data: { weekStart: 0 } });
  const q = await quest(page.request, { title: 'Estudar', date: TODAY });
  await track(page.request, q.id, TODAY, 20);
  await open(page);
  await expect(page.getByText('13/12 – 18/12 · Comparação com 06/12 – 11/12')).toBeVisible();
  await expect(page.locator('.heat > small').first()).toHaveText('Dom');
});
