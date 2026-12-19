import {
  INITIAL_ACTIVITY_TYPES,
  INITIAL_CATEGORIES,
  INITIAL_REASONS,
  todayIn,
} from '@aether/domain';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export interface QuestBody {
  title: string;
  date?: string | null;
  priority?: boolean;
  delivery?: boolean;
  estimateMin?: number;
  recurrence?: { frequency: 'daily' | 'workdays' | 'weekly' | 'days'; weekdays?: number[] };
}

/** Soma dias a um `YYYY-MM-DD` sem depender do fuso da máquina. */
export function shift(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** `dd/mm`, como a tela mostra. */
export function short(day: string): string {
  return day.slice(5).split('-').reverse().join('/');
}

export async function today(request: APIRequestContext): Promise<string> {
  const response = await request.get('/api/player');
  return ((await response.json()) as { today: string }).today;
}

/** Cria uma quest pela API (para montar o cenário sem passar pela tela). */
export async function createQuest(
  request: APIRequestContext,
  body: QuestBody,
): Promise<{ id: number; title: string }> {
  const response = await request.post('/api/quests', { data: body });
  expect(response.ok()).toBe(true);
  return (await response.json()) as { id: number; title: string };
}

export async function completeQuest(request: APIRequestContext, id: number): Promise<void> {
  expect((await request.post(`/api/quests/${id}/complete`)).ok()).toBe(true);
}

/** Remove as quests dos dias usados nos testes e das pendências sem data. */
export async function clearQuests(request: APIRequestContext): Promise<void> {
  await clearSeries();
  const base = await today(request);
  const queries = [-2, -1, 0, 1, 2].map((n) => `day=${shift(base, n)}`).concat('undated=true');
  for (const query of queries) {
    const list = (await (await request.get(`/api/quests?${query}`)).json()) as Array<{
      id: number;
    }>;
    for (const quest of list) await request.delete(`/api/quests/${quest.id}`);
  }
}

/** Títulos dos diálogos da fila de eventos de progresso (conquista, segredo e promoção de Rank). */
export const PROGRESS_DIALOGS = /^(Conquista desbloqueada|Alerta do sistema|Promoção de Rank)$/;

/**
 * Abre o app e fecha as boas-vindas ("Acessar painel").
 *
 * Desde a etapa 7, concluir quests e registrar tempo libera conquistas, e os diálogos delas entram
 * sozinhos na tela. Nos testes que não tratam disso, eles são fechados com "Continuar" antes de
 * cada ação (`progressDialogs: 'dismiss'`, o padrão). Os testes de conquistas usam `'keep'`.
 */
export async function enter(
  page: Page,
  path = '/',
  { progressDialogs = 'dismiss' }: { progressDialogs?: 'dismiss' | 'keep' } = {},
): Promise<void> {
  if (progressDialogs === 'dismiss') {
    const dialog = page.getByRole('dialog', { name: PROGRESS_DIALOGS });
    await page.addLocatorHandler(dialog, async () => {
      await dialog.getByRole('button', { name: 'Continuar' }).click();
    });
  }
  await page.goto(path);
  await page.getByRole('button', { name: 'Acessar painel' }).click();
  await expect(page.getByRole('dialog', { name: 'Aviso' })).toBeHidden();
}

/** Apaga os planos fixados dos dias (o plano persiste mesmo sem quests e muda a faixa de prioridades). */
export async function clearPlans(): Promise<void> {
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('delete from day_plans');
  } finally {
    await client.end();
  }
}

/** Roda um comando SQL no banco de teste (cenários que a API não permite, como voltar o relógio). */
export async function sql(
  query: string,
  values: unknown[] = [],
): Promise<Array<Record<string, unknown>>> {
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(query, values)).rows;
  } finally {
    await client.end();
  }
}

/** Apaga as séries e todas as suas ocorrências (inclusive de dias fora da janela de `clearQuests`). */
export async function clearSeries(): Promise<void> {
  await sql('delete from quests where "seriesId" is not null');
  await sql('delete from series');
}

/** Apaga a sessão de foco em curso, as sessões registradas e o ciclo (cada teste começa limpo). */
export async function clearFocus(): Promise<void> {
  await sql('delete from active_runs');
  await sql('delete from focus_sessions');
  await sql('update players set "focusCycle" = 0, "focusMode" = 0, "focusMin" = 25');
}

/** Relógio da API (só com NODE_ENV=test): fica parado em `at` até o próximo ajuste. */
export async function setServerClock(request: APIRequestContext, at: number): Promise<void> {
  const response = await request.put('/api/test/clock', {
    data: { now: new Date(at).toISOString() },
  });
  expect(response.ok()).toBe(true);
}

export async function resetServerClock(request: APIRequestContext): Promise<void> {
  expect((await request.delete('/api/test/clock')).ok()).toBe(true);
}

/**
 * Relógio controlado: a API fica parada em `at` e a página (`page.clock`, instalado antes do `goto`)
 * também: `Date` fica fixo em `at` (os timers da página continuam rodando de verdade). Assim o
 * tempo mostrado e registrado só muda quando o teste manda, por mais lenta que a máquina esteja.
 * `advance` move as duas juntas (a API primeiro; depois a data da página e os timers que
 * vencem, que já enxergam o instante novo).
 */
export async function controlClock(page: Page, at = Date.now()) {
  let now = at;
  await setServerClock(page.request, now);
  await page.clock.install({ time: now });
  await page.clock.setFixedTime(now);
  return {
    advance: async (ms: number) => {
      now += ms;
      await setServerClock(page.request, now);
      await page.clock.setFixedTime(now);
      await page.clock.fastForward(ms);
    },
  };
}

export interface SessionInfo {
  id: number;
  questId: number | null;
  day: string;
  effectiveSec: number;
  pausedSec: number;
  manual: boolean;
  interrupted: boolean;
  plannedSec: number;
}

export async function sessionsOf(
  request: APIRequestContext,
  query: string,
): Promise<SessionInfo[]> {
  const response = await request.get(`/api/focus/sessions?${query}`);
  expect(response.ok()).toBe(true);
  return (await response.json()) as SessionInfo[];
}

/** Apaga as revisões do dia e as decisões das pendências (cada teste começa sem dia encerrado). */
export async function clearReviews(): Promise<void> {
  await sql('delete from review_items');
  await sql('delete from daily_reviews');
}

/**
 * Zera o progresso: tira das contas todas as quests, sessões, planos, revisões e metas e apaga as
 * conquistas (inclusive as permanentes) e os eventos. O jogador volta ao nível 1, Rank E.
 */
export async function resetProgress(): Promise<void> {
  await sql('update quests set "removedAt" = now() where "removedAt" is null');
  await sql('delete from active_runs');
  await sql('delete from focus_sessions');
  await sql('delete from day_plans');
  await sql('delete from review_items');
  await sql('delete from daily_reviews');
  await sql('delete from weekly_goals');
  await sql('delete from achievements');
  await sql('delete from progress_events');
  await sql(
    `update players set "highestLevel" = 1, "highestRank" = 0, "syncedLevel" = 1, "syncedRank" = 0,
     "equippedTitle" = null, frame = 0, "nameEffect" = false, "focusCycle" = 0, "focusMode" = 0,
     "focusMin" = 25, onboarded = true`,
  );
}

/** Reconcilia e marca como vistos os eventos pendentes (cenário montado pela API, sem diálogos). */
export async function settleProgress(request: APIRequestContext): Promise<void> {
  const response = await request.post('/api/progress/sync');
  expect(response.ok()).toBe(true);
  const { events } = (await response.json()) as { events: Array<{ id: number }> };
  if (events.length) {
    const seen = await request.post('/api/progress/events/seen', {
      data: { ids: events.map((e) => e.id) },
    });
    expect(seen.ok()).toBe(true);
  }
}

/**
 * Devolve o banco ao estado de um app recém-criado: apaga todas as tabelas do schema `public`
 * (a lista vem do próprio banco, menos `_prisma_migrations`), reinicia os ids e recria o mínimo do
 * seed: o jogador (id 1), categorias, tipos de atividade e motivos iniciais. Roda no `beforeEach`
 * de todo spec, para nenhum teste depender do que outro deixou.
 *
 * `onboarded` vale `true` por padrão (sem o "Primeiro acesso" na frente das telas); o teste que
 * precisa do primeiro acesso passa `false`. O relógio da API (`resetServerClock`) é à parte.
 */
export async function resetDb({ onboarded = true }: { onboarded?: boolean } = {}): Promise<void> {
  const tables = (
    await sql(
      `select tablename from pg_tables where schemaname = 'public' and tablename <> '_prisma_migrations'`,
    )
  ).map((row) => `"${String(row.tablename)}"`);
  await sql(`truncate table ${tables.join(', ')} restart identity cascade`);

  const since = todayIn(process.env.APP_TIMEZONE ?? 'America/Sao_Paulo', new Date());
  await sql('insert into players (id, since, onboarded, "updatedAt") values (1, $1, $2, now())', [
    since,
    onboarded,
  ]);
  for (const [position, c] of INITIAL_CATEGORIES.entries()) {
    await sql(
      'insert into categories (name, color, icon, position, "updatedAt") values ($1, $2, $3, $4, now())',
      [c.name, c.color, c.icon, position],
    );
  }
  for (const [position, name] of INITIAL_ACTIVITY_TYPES.entries()) {
    await sql('insert into activity_types (name, position, "updatedAt") values ($1, $2, now())', [
      name,
      position,
    ]);
  }
  for (const [position, name] of INITIAL_REASONS.entries()) {
    await sql(
      'insert into impediment_reasons (name, position, "updatedAt") values ($1, $2, now())',
      [name, position],
    );
  }
}
