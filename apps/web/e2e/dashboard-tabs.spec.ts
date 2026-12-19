import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import {
  controlClock,
  enter,
  resetDb,
  settleProgress,
  setServerClock,
  sql,
} from './support/aether';

// Sexta-feira 18/12/2026, meio-dia em Brasília: a semana atual (segunda a domingo) é 14/12 a 20/12.
const FRIDAY = Date.parse('2026-12-18T15:00:00Z');
const TODAY = '2026-12-18';
const TOMORROW = '2026-12-19';

const dialog = (page: Page) => page.getByRole('dialog');
/** Painel (`section.box`) pelo título. */
const panel = (page: Page, title: string) =>
  page.locator('section.box').filter({ has: page.getByRole('heading', { name: title }) });

async function catalog(request: APIRequestContext) {
  return (await (await request.get('/api/catalog')).json()) as {
    categories: Array<{ id: number; name: string }>;
    types: Array<{ id: number; name: string }>;
    reasons: Array<{ id: number; name: string }>;
  };
}
const idOf = (list: Array<{ id: number; name: string }>, name: string) =>
  list.find((i) => i.name === name)!.id;

async function quest(request: APIRequestContext, body: Record<string, unknown>) {
  const response = await request.post('/api/quests', { data: body });
  expect(response.ok()).toBe(true);
  return (await response.json()) as { id: number; title: string };
}

/** Sessão de cronômetro às `utc` (HH:MM em UTC; Brasília = UTC−3) do dia, copiando categoria e tipo da quest. */
async function timer(
  questId: number | null,
  day: string,
  utc: string,
  seconds: number,
  { interrupted = false, pauses = 0 }: { interrupted?: boolean; pauses?: number } = {},
) {
  await sql(
    `insert into focus_sessions ("questId", day, "startedAt", "endedAt", "plannedSec", "effectiveSec",
       "pausedSec", pauses, manual, interrupted, note, "categoryId", "typeId", "createdAt", "updatedAt")
     select $1::int, $2::text, ($2::text || 'T' || $3::text || ':00Z')::timestamptz,
       ($2::text || 'T' || $3::text || ':00Z')::timestamptz + make_interval(secs => $4::int), 0, $4::int, 0,
       $5::int, false, $6::boolean, '', q."categoryId", q."typeId", now(), now()
     from (select 1) one left join quests q on q.id = $1::int`,
    [questId, day, utc, seconds, pauses, interrupted],
  );
}

async function open(page: Page, path: string) {
  await settleProgress(page.request);
  await controlClock(page, FRIDAY);
  await enter(page, path);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
}

const EXECUTION = '/dashboard?aba=execucao';
const DIAGNOSIS = '/dashboard?aba=diagnostico';

test.beforeEach(async () => {
  await resetDb();
});

test.describe('Execução', () => {
  test('30 min estimados com 1h de foco: Desvios de estimativa mostra +30min e o gráfico, os totais', async ({
    page,
  }) => {
    const { categories } = await catalog(page.request);
    const q = await quest(page.request, {
      title: 'Avaliar o retriever',
      date: TODAY,
      estimateMin: 30,
      categoryId: idOf(categories, 'Engenharia de IA'),
    });
    await timer(q.id, TODAY, '13:00', 3600);
    await page.request.post(`/api/quests/${q.id}/complete`);
    await open(page, EXECUTION);

    const chart = panel(page, 'Planejado × realizado');
    await expect(chart.getByText('Previsto · realizado')).toBeVisible();
    await expect(chart.locator('.line', { hasText: 'Previsto · realizado' })).toContainText(
      '30min · 1h',
    );
    await expect(chart.locator('.line', { hasText: 'Diferença total' })).toContainText('30min');
    await expect(chart.locator('.line', { hasText: 'Sem estimativa' })).toContainText('0');
    // Uma barra por dia da semana até hoje (período de até 7 dias).
    await expect(chart.locator('.chart .col')).toHaveCount(5);
    await chart.getByText('Desvios de estimativa').click();
    await expect(chart.getByRole('button', { name: /Avaliar o retriever/ })).toContainText(
      '+30min',
    );
    await chart.getByText('Diferença por categoria').click();
    await expect(chart.locator('.line', { hasText: 'Engenharia de IA' })).toContainText('30min');
  });

  test('concluir em menos tempo que o previsto mostra o aviso de que não é falha', async ({
    page,
  }) => {
    const q = await quest(page.request, { title: 'Rápida', date: TODAY, estimateMin: 60 });
    await timer(q.id, TODAY, '13:00', 600);
    await page.request.post(`/api/quests/${q.id}/complete`);
    await open(page, EXECUTION);
    const chart = panel(page, 'Planejado × realizado');
    await expect(chart.locator('.line', { hasText: 'Diferença total' })).toContainText('−50min');
    await expect(
      chart.getByText('Concluir em menos tempo que o previsto não é falha.'),
    ).toBeVisible();
    await chart.getByText('Desvios de estimativa').click();
    await expect(chart.getByText('Sem estimativas excedidas.')).toBeVisible();
  });

  test('clicar numa barra diária abre o dia; no mês, a barra semanal abre a lista de dias', async ({
    page,
  }) => {
    const q = await quest(page.request, { title: 'Estudar', date: TODAY });
    await timer(q.id, '2026-12-16', '13:00', 1800);
    await open(page, EXECUTION);
    await page.locator('.chart .col').nth(2).click();
    await expect(dialog(page).getByRole('heading', { name: 'Qua · 16/12/2026' })).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Fechar' }).click();

    await page.getByRole('button', { name: 'Semana atual' }).click();
    await dialog(page).getByLabel('Período').selectOption({ label: 'Mês atual' });
    await dialog(page).getByRole('button', { name: 'Aplicar' }).click();
    // 01/12 a 18/12 cobre três semanas.
    await expect(page.locator('.chart .col')).toHaveCount(3);
    await page.locator('.chart .col').nth(2).click();
    await expect(dialog(page).getByRole('heading', { name: 'Semana · 14/12' })).toBeVisible();
    await dialog(page)
      .getByRole('button', { name: /^16\/12/ })
      .click();
    await expect(dialog(page).getByRole('heading', { name: 'Qua · 16/12/2026' })).toBeVisible();
  });

  test('Conclusão: planejadas, concluídas, pendentes, canceladas, prioridades e taxa por categoria', async ({
    page,
  }) => {
    const { categories } = await catalog(page.request);
    const ai = idOf(categories, 'Engenharia de IA');
    const aws = idOf(categories, 'AWS');
    const done = await quest(page.request, {
      title: 'Feita',
      date: TODAY,
      priority: true,
      categoryId: ai,
    });
    await quest(page.request, { title: 'Pendente', date: TODAY, categoryId: aws });
    const cancelled = await quest(page.request, {
      title: 'Cancelada',
      date: TODAY,
      categoryId: aws,
    });
    await page.request.post(`/api/quests/${done.id}/complete`);
    await page.request.post(`/api/quests/${cancelled.id}/cancel`);
    await open(page, EXECUTION);

    const completion = panel(page, 'Conclusão');
    const line = (label: string) => completion.locator('.line', { hasText: label });
    await expect(line('Planejadas · concluídas')).toContainText('3 · 1');
    await expect(line('Pendentes · canceladas')).toContainText('1 · 1');
    await expect(line('Reagendadas')).toContainText('0');
    await expect(line('Prioridades')).toContainText('1 / 1');
    await expect(line('Conclusão geral')).toContainText('33%');
    await completion.getByText('Por categoria').click();
    await expect(line('Engenharia de IA')).toContainText('100%');
    await expect(line('AWS')).toContainText('0%');
    await completion.getByText('Ver quests').click();
    await expect(completion.getByRole('button', { name: /Cancelada/ })).toContainText('Cancelada');
  });

  test('Entregas: concluídas contra o período anterior, tempo e a lista por categoria com data e referência', async ({
    page,
  }) => {
    const { categories } = await catalog(page.request);
    const ai = idOf(categories, 'Engenharia de IA');
    const q = await quest(page.request, {
      title: 'Publicar artigo',
      date: TODAY,
      delivery: true,
      reference: 'https://exemplo.dev/artigo',
      categoryId: ai,
    });
    await timer(q.id, TODAY, '13:00', 1800);
    await page.request.post(`/api/quests/${q.id}/complete`);
    await open(page, EXECUTION);

    const deliveries = panel(page, 'Entregas');
    await expect(
      deliveries.locator('.line', { hasText: 'Concluídas · período anterior' }),
    ).toContainText('1 · 0');
    await expect(deliveries.locator('.line', { hasText: 'Tempo em entregas' })).toContainText(
      '30min',
    );
    await deliveries.getByText('Engenharia de IA · 1').click();
    await expect(deliveries.getByRole('button', { name: /Publicar artigo/ })).toContainText(
      '18/12 https://exemplo.dev/artigo',
    );
  });

  test('Concentração: a sessão das 10h soma na faixa 09h–12h; o registro manual fica à parte', async ({
    page,
  }) => {
    const q = await quest(page.request, { title: 'Estudar', date: TODAY });
    // 10h em Brasília; interrompida e com 2 pausas.
    await timer(q.id, TODAY, '13:00', 1800, { interrupted: true, pauses: 2 });
    await timer(q.id, '2026-12-17', '10:00', 1200);
    const manual = await page.request.post('/api/focus/sessions', {
      data: { questId: q.id, day: '2026-12-16', minutes: 20 },
    });
    expect(manual.ok()).toBe(true);
    await open(page, EXECUTION);

    const focus = panel(page, 'Concentração');
    const line = (label: string) => focus.locator('.line', { hasText: label });
    await expect(line('Sessões · média')).toContainText('2 · 25min');
    await expect(line('Interrompidas · pausas')).toContainText('1 · 2');
    await expect(line('Tempo manual')).toContainText('20min');
    await expect(line('Foco médio por dia')).toContainText('14min');
    await expect(line('09h – 12h')).toContainText('1 · 30min');
    // 10:00 UTC = 07:00 em Brasília: faixa 06h–09h.
    await expect(line('06h – 09h')).toContainText('1 · 20min');
    await expect(line('12h – 15h')).toContainText('0 · 0min');
    await expect(focus.getByText(/não é necessariamente o de maior capacidade/)).toBeVisible();

    await focus.getByText('Sessões e registros manuais').click();
    await expect(focus.getByRole('button', { name: /Manual/ })).toContainText('20min');
    await expect(focus.getByRole('button', { name: /Interrompida/ })).toContainText('30min');
  });

  test('Tipos de atividade: distribuição com comparação e filtro de categoria', async ({
    page,
  }) => {
    const { categories, types } = await catalog(page.request);
    const ai = idOf(categories, 'Engenharia de IA');
    const aws = idOf(categories, 'AWS');
    const practice = await quest(page.request, {
      title: 'Treinar prompts',
      date: TODAY,
      categoryId: ai,
      typeId: idOf(types, 'Prática'),
    });
    const theory = await quest(page.request, {
      title: 'Ler sobre S3',
      date: TODAY,
      categoryId: aws,
      typeId: idOf(types, 'Estudo teórico'),
    });
    await timer(practice.id, TODAY, '13:00', 3600);
    await timer(theory.id, TODAY, '15:00', 1200);
    await timer(practice.id, '2026-12-10', '13:00', 600);
    await open(page, EXECUTION);

    const kinds = panel(page, 'Tipos de atividade');
    await expect(kinds.getByRole('button', { name: /Prática/ })).toContainText('1h · 75%');
    await expect(kinds.getByRole('button', { name: /Estudo teórico/ })).toContainText(
      '20min · 25%',
    );
    await kinds.getByRole('button', { name: /Prática/ }).click();
    await expect(dialog(page).getByRole('heading', { name: 'Prática' })).toBeVisible();
    await expect(dialog(page).locator('.line', { hasText: 'Tempo anterior' })).toContainText(
      '10min',
    );
    await expect(dialog(page).getByRole('button', { name: /Treinar prompts/ })).toContainText('1h');
    await dialog(page).getByRole('button', { name: 'Fechar' }).click();

    await page.goto(`${EXECUTION}&cat=${aws}`);
    await expect(kinds.getByRole('button', { name: /Estudo teórico/ })).toContainText('100%');
    await expect(kinds.getByRole('button', { name: /Prática/ })).toBeHidden();
  });

  test('sem registros no período, a aba mostra a mensagem de vazio como as outras', async ({
    page,
  }) => {
    await open(page, EXECUTION);
    await expect(page.getByText('Sem registros neste período.')).toBeVisible();
  });
});

test.describe('Diagnóstico', () => {
  async function tiredQuests(request: APIRequestContext) {
    const { reasons } = await catalog(request);
    const tired = idOf(reasons, 'Cansaço');
    const first = await quest(request, { title: 'Escrever relatório', date: TODAY });
    const second = await quest(request, { title: 'Revisar anotações', date: TODAY });
    for (const q of [first, second]) {
      const moved = await request.post(`/api/quests/${q.id}/move`, {
        data: { date: TOMORROW, reasonId: tired, note: 'sem energia' },
      });
      expect(moved.ok()).toBe(true);
    }
    return { first, second };
  }

  test('duas pendências enviadas para amanhã com "Cansaço": Impedimentos agrupa as duas e Padrões mostra 2 ocorrências', async ({
    page,
  }) => {
    await tiredQuests(page.request);
    await open(page, DIAGNOSIS);

    const obstacles = panel(page, 'Impedimentos');
    await expect(obstacles.getByText('Sem motivo informado · 0')).toBeVisible();
    await obstacles.getByText('Cansaço · 2 (100%)').click();
    await expect(
      obstacles.locator('.line', { hasText: 'Anterior · semanas afetadas' }),
    ).toContainText('0 · 1');
    await expect(obstacles.getByRole('button', { name: /Escrever relatório/ })).toContainText(
      '18/12 · sem energia',
    );
    await expect(obstacles.getByRole('button', { name: /Revisar anotações/ })).toBeVisible();

    const patterns = panel(page, 'Padrões recorrentes');
    await expect(patterns.getByRole('button', { name: /Cansaço · 2 ocorrências/ })).toBeVisible();
    await expect(patterns.getByText('Sugestão')).toBeVisible();
    await expect(
      patterns.getByText('Revise os impedimentos antes de planejar a próxima semana.'),
    ).toBeVisible();

    await obstacles.getByRole('button', { name: /Escrever relatório/ }).click();
    await expect(dialog(page)).toContainText('Escrever relatório');
  });

  test('uma pendência mantida sem motivo entra em "Sem motivo informado"', async ({ page }) => {
    const kept = await quest(page.request, { title: 'Mantida sem motivo', date: TODAY });
    const saved = await page.request.put(`/api/days/${TODAY}/review`, {
      data: { rating: 3, items: [{ questId: kept.id, action: 'keep', reasonId: null }] },
    });
    expect(saved.ok()).toBe(true);
    await open(page, DIAGNOSIS);

    const obstacles = panel(page, 'Impedimentos');
    await expect(obstacles.getByText('Sem motivo informado · 1 (100%)')).toBeVisible();
    await expect(obstacles.getByText('Sem motivo informado · 0')).toBeHidden();
    await obstacles.getByText('Sem motivo informado · 1 (100%)').click();
    await expect(obstacles.getByRole('button', { name: /Mantida sem motivo/ })).toBeVisible();
  });

  test('uma quest adiada três vezes aparece em Tarefas adiadas, abre os detalhes e vira padrão com sugestão', async ({
    page,
  }) => {
    // Adiada na segunda, na terça e na quarta (o relógio anda para cada adiamento).
    const monday = Date.parse('2026-12-15T15:00:00Z');
    await setServerClock(page.request, monday);
    const q = await quest(page.request, {
      title: 'Publicar artigo',
      date: '2026-12-15',
      priority: true,
    });
    for (const [at, to] of [
      [monday, '2026-12-16'],
      [monday + 86_400_000, '2026-12-17'],
      [monday + 2 * 86_400_000, '2026-12-18'],
    ] as const) {
      await setServerClock(page.request, at);
      const moved = await page.request.post(`/api/quests/${q.id}/move`, { data: { date: to } });
      expect(moved.ok()).toBe(true);
    }
    await open(page, DIAGNOSIS);

    const deferred = panel(page, 'Tarefas adiadas');
    await expect(deferred.getByRole('button', { name: /Publicar artigo/ })).toContainText(
      '★ 3 vezes · desde 15/12',
    );
    const patterns = panel(page, 'Padrões recorrentes');
    await expect(
      patterns.getByRole('button', { name: '1 quest adiada três vezes ou mais' }),
    ).toBeVisible();
    await expect(
      patterns.getByText('Divida “Publicar artigo” em uma primeira etapa de 15 minutos.'),
    ).toBeVisible();

    await patterns.getByRole('button', { name: '1 quest adiada três vezes ou mais' }).click();
    await expect(dialog(page).getByRole('heading', { name: 'Evidências' })).toBeVisible();
    await expect(dialog(page).getByRole('button', { name: /Publicar artigo/ })).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Fechar' }).click();

    await deferred.getByRole('button', { name: /Publicar artigo/ }).click();
    await expect(dialog(page)).toContainText('Publicar artigo');
  });

  test('Erros de estimativa: 30 min estimados com 1h de foco mostram +30min; feito em menos tempo não aparece', async ({
    page,
  }) => {
    const over = await quest(page.request, { title: 'Estourou', date: TODAY, estimateMin: 30 });
    const fast = await quest(page.request, { title: 'Rápida', date: TODAY, estimateMin: 60 });
    await timer(over.id, TODAY, '13:00', 3600);
    await timer(fast.id, TODAY, '15:00', 600);
    await open(page, DIAGNOSIS);

    const errors = panel(page, 'Erros de estimativa');
    await expect(errors.getByRole('button', { name: /Estourou/ })).toContainText('+30min');
    await expect(errors.getByRole('button', { name: /Rápida/ })).toBeHidden();
    await errors.getByText('Diferença por categoria').click();
    await expect(errors.locator('.line', { hasText: 'Não categorizado' })).toContainText('−20min');
  });

  test('sem reflexões, o histórico mostra o estado vazio', async ({ page }) => {
    await quest(page.request, { title: 'Algo planejado', date: TODAY });
    await open(page, DIAGNOSIS);
    await expect(panel(page, 'Reflexões').getByText('Nenhuma reflexão no período.')).toBeVisible();
    await expect(
      panel(page, 'Impedimentos').getByText('Sem impedimentos registrados.'),
    ).toBeVisible();
    await expect(
      panel(page, 'Tarefas adiadas').getByText('Sem quests neste recorte.'),
    ).toBeVisible();
  });

  test('o histórico de reflexões mostra a avaliação e só o que foi respondido, do dia mais recente', async ({
    page,
  }) => {
    await quest(page.request, { title: 'Algo planejado', date: TODAY });
    for (const [day, body] of [
      ['2026-12-16', { rating: 4, wentWell: 'Manhã focada', items: [] }],
      [
        TODAY,
        { rating: null, hindered: 'Reuniões demais', changeTomorrow: 'Acordar cedo', items: [] },
      ],
    ] as const) {
      const saved = await page.request.put(`/api/days/${day}/review`, { data: body });
      expect(saved.ok()).toBe(true);
    }
    await open(page, DIAGNOSIS);

    const reflections = panel(page, 'Reflexões');
    const folds = reflections.locator('details > summary');
    await expect(folds).toHaveText(['18/12/2026 · —/5', '16/12/2026 · 4/5']);
    await folds.nth(0).click();
    await expect(reflections.getByText('Dificuldade · Reuniões demais')).toBeVisible();
    await expect(reflections.getByText('Amanhã · Acordar cedo')).toBeVisible();
    await expect(reflections.getByText(/^Funcionou/)).toBeHidden();
    await folds.nth(1).click();
    await expect(reflections.getByText('Funcionou · Manhã focada')).toBeVisible();
    await expect(reflections.getByText('Dificuldade')).toHaveCount(1);
  });
});

test.describe('Cabeçalho e metas (sugestões da etapa 9)', () => {
  test('período personalizado inválido na URL: o erro vem com o cabeçalho e dá para trocar o período', async ({
    page,
  }) => {
    await open(page, '/dashboard?periodo=personalizado&de=2026-12-18&ate=2026-12-10');
    await expect(
      page.getByText('Informe datas válidas, com o início antes do fim e terminando até hoje.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Filtros' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Execução' })).toBeVisible();

    await page.getByRole('button', { name: 'Personalizado' }).click();
    await dialog(page).getByLabel('Período').selectOption({ label: 'Semana atual' });
    await dialog(page).getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByText('14/12 – 18/12 · Comparação com 07/12 – 11/12')).toBeVisible();
  });

  test('Criar meta abre o editor já na semana do período', async ({ page }) => {
    await open(page, '/dashboard');
    await page.getByRole('button', { name: 'Criar meta' }).click();
    await expect(dialog(page).getByRole('heading', { name: 'Meta semanal' })).toBeVisible();
    await expect(dialog(page).getByLabel('Semana de início')).toHaveValue('2026-12-14');
  });
});
