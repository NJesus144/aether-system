/**
 * Cálculos do Dashboard (porte de `analytics`, `distribution`, `calendarView`, `goalsView`,
 * `insights` e `obstacles` de `dashboard.js` da V8). Funções puras: não leem banco nem relógio;
 * o "hoje", o início da semana e os dados entram por parâmetro.
 *
 * Regras que valem em tudo:
 * - o plano histórico manda: um dia com plano fixado usa as prioridades e o descanso daquela hora;
 * - uma quest adiada várias vezes conta uma vez; concluir atrasada não é adiamento (B3);
 * - tempo em segundos; sem denominador o resultado é nulo ("—"), nunca 0%.
 */
import {
  add,
  dow,
  dur,
  fmt,
  goalActiveIn,
  pct,
  RANK_COLORS,
  range,
  rate,
  UNCATEGORIZED,
  weekStart,
} from '@aether/domain';
import type {
  CalendarResponse,
  CategoryDetailResponse,
  CategoryShareResponse,
  DayDetailResponse,
  EvidenceGroupResponse,
  EvidenceItemResponse,
  EvidenceLineResponse,
  EvidenceResponse,
  GoalsViewResponse,
  IndicatorResponse,
  InsightsResponse,
} from './dto/dashboard.response.js';

/** Objeto simples com os campos de uma resposta (permite copiar com `...` sem perder nada). */
type Plain<T> = { [K in keyof T]: T[K] };
type Evidence = Plain<EvidenceResponse>;

export const UNCATEGORIZED_COLOR = '#c9d6ed';
export const REMOVED_QUEST = 'Quest removida';
export const NO_TYPE = 'Sem tipo';

export interface MoveData {
  from: string | null;
  to: string | null;
  kind: 'reschedule' | 'completion';
  /** A quest era prioridade quando saiu da data. */
  priority: boolean;
  estimateMin: number | null;
  reasonId: number | null;
  note: string;
}

export interface QuestData {
  id: number;
  title: string;
  date: string | null;
  estimateMin: number | null;
  categoryId: number | null;
  typeId: number | null;
  priority: boolean;
  delivery: boolean;
  /** Referência livre (link, ticket): aparece nas entregas. */
  reference: string;
  doneOn: string | null;
  cancelled: boolean;
  removed: boolean;
  /** Já teve atividade (XP base congelado): "Em andamento". */
  started: boolean;
  moves: MoveData[];
}

export interface SessionData {
  id: number;
  questId: number | null;
  day: string;
  seconds: number;
  categoryId: number | null;
  typeId: number | null;
  manual: boolean;
  /** Início da sessão, em segundos desde a meia-noite no fuso do jogador (`start` da V8). */
  startSec: number;
  /** Encerrada antes do limite (`early` da V8). */
  interrupted: boolean;
  pauses: number;
}

export interface PlanData {
  day: string;
  priorityIds: number[];
  rest: boolean;
  dailyGoalMin: number;
  availableMin: number;
}

export interface ReviewData {
  day: string;
  rating: number | null;
  wentWell: string;
  hindered: string;
  changeTomorrow: string;
  items: Array<{ questId: number; action: string; reasonId: number | null; note: string }>;
}

export interface GoalData {
  id: number;
  categoryId: number;
  minutes: number;
  startWeek: string;
  repeat: boolean;
  endWeek: string | null;
}

export interface DashboardData {
  today: string;
  /** Primeiro dia da semana (0 = domingo). */
  weekStart: number;
  restDays: number[];
  dailyGoalMin: number;
  quests: QuestData[];
  sessions: SessionData[];
  plans: PlanData[];
  reviews: ReviewData[];
  goals: GoalData[];
  categories: Array<{ id: number; name: string; color: string }>;
  reasons: Array<{ id: number; name: string }>;
  /** Posição de cada tipo (1 = Prática, como na V8). */
  typePositions: Record<number, number>;
  /** Tipos de atividade (nome e posição, que define a cor na tela). */
  types: Array<{ id: number; name: string; position: number }>;
}

export interface Filters {
  /** `none` = não categorizado; nulo = todas. */
  category: number | 'none' | null;
  type: number | null;
  priority: boolean;
  delivery: boolean;
}

export const NO_FILTERS: Filters = { category: null, type: null, priority: false, delivery: false };

export const hasFilters = (f: Filters) =>
  f.category !== null || f.type !== null || f.priority || f.delivery;

/** Quest no plano do período: com a estimativa e a prioridade que valiam naquele recorte. */
export interface PlanEntry extends QuestData {
  est: number;
  p: boolean;
}

export interface Block {
  questId: number | null;
  day: string;
  reasonId: number | null;
  note: string;
}

export interface Analysis {
  from: string;
  to: string;
  days: string[];
  plan: PlanEntry[];
  /** Prioridades do período (com o plano original). */
  priorities: QuestData[];
  sessions: SessionData[];
  blocks: Block[];
  done: QuestData[];
  deliveries: QuestData[];
  /** Dias com conclusão ou foco. */
  logged: string[];
  plannedDays: string[];
  met: string[];
  deferred: QuestData[];
  seconds: number;
  estimateSeconds: number;
  prioritiesDone: number;
  planDone: number;
  /** Foco, concluídas, conclusão %, prioridades %, dias ativos, entregas, adiadas. */
  values: Array<number | null>;
}

/** Horas da meta sem zeros sobrando (como a tela de metas). */
const hoursLabel = (minutes: number) => String(Number((minutes / 60).toFixed(2)));
export const uniq = <T>(list: readonly T[]): T[] => [...new Set(list)];
export const sum = <T>(list: readonly T[], f: (item: T) => number) =>
  list.reduce((n, x) => n + f(x), 0);
export const sumSeconds = (list: readonly SessionData[]) => sum(list, (s) => s.seconds);

/** Adiamentos de verdade: só mudança de data para depois (B3: concluir atrasada não conta). */
export const deferrals = (q: QuestData) =>
  q.moves.filter(
    (m) => m.kind === 'reschedule' && m.from !== null && m.to !== null && m.to > m.from,
  );

/** Contexto com as buscas do plano histórico (`original`, `rest`, `daily`, `week` da V8). */
export class Ledger {
  private readonly questById: Map<number, QuestData>;
  private readonly plans: Map<string, PlanData>;
  private readonly live: QuestData[];

  constructor(readonly data: DashboardData) {
    this.questById = new Map(data.quests.map((q) => [q.id, q]));
    this.plans = new Map(data.plans.map((p) => [p.day, p]));
    this.live = data.quests.filter((q) => !q.removed);
  }

  quest = (id: number | null): QuestData | undefined =>
    id === null ? undefined : this.questById.get(id);
  plan = (day: string): PlanData | undefined => this.plans.get(day);
  week = (day: string): string => weekStart(day, this.data.weekStart);

  /** Prioridades originais do dia: as do plano fixado ou, sem plano, as vigentes. */
  original = (day: string): number[] =>
    this.plans.get(day)?.priorityIds ??
    this.live.filter((q) => q.date === day && q.priority && !q.cancelled).map((q) => q.id);
  rest = (day: string): boolean =>
    this.plans.get(day)?.rest ?? this.data.restDays.includes(dow(day));
  daily = (day: string): number => this.plans.get(day)?.dailyGoalMin ?? this.data.dailyGoalMin;

  /** D6: só conta a prioridade concluída naquele dia (cancelada ou removida não conta). */
  doneOnDay = (id: number, day: string): boolean => {
    const q = this.questById.get(id);
    return !!q && !q.removed && !q.cancelled && q.doneOn === day;
  };
  goalHit = (day: string, ss: readonly SessionData[]): boolean =>
    !!this.daily(day) && sumSeconds(ss) >= this.daily(day) * 60;
  fulfilled = (day: string, ss: readonly SessionData[]): boolean =>
    !this.rest(day) &&
    (this.original(day).some((id) => this.doneOnDay(id, day)) || this.goalHit(day, ss));
  planned = (q: QuestData, day: string): boolean =>
    q.date === day || q.moves.some((m) => m.from === day);
  activeGoals = (week: string): GoalData[] => this.data.goals.filter((g) => goalActiveIn(g, week));
  goalSeconds = (goal: GoalData, week: string): number =>
    sum(
      this.data.sessions.filter(
        (s) => s.categoryId === goal.categoryId && s.day >= week && s.day <= add(week, 6),
      ),
      (s) => s.seconds,
    );
  categoryName = (id: number | null): string =>
    id === null
      ? UNCATEGORIZED
      : (this.data.categories.find((c) => c.id === id)?.name ?? UNCATEGORIZED);
  categoryColor = (id: number | null): string =>
    (id !== null && this.data.categories.find((c) => c.id === id)?.color) || UNCATEGORIZED_COLOR;
  typeName = (id: number | null): string =>
    id === null ? NO_TYPE : (this.data.types.find((t) => t.id === id)?.name ?? NO_TYPE);
  /** Cor do tipo: `ctx.colors[(posição + 1) % 8]` da V8 (a cor dos Ranks). */
  typeColor = (id: number | null): string =>
    RANK_COLORS[((this.data.types.find((t) => t.id === id)?.position ?? -1) + 1) % 8];
  reasonName = (id: number | null): string | null =>
    id === null ? null : (this.data.reasons.find((r) => r.id === id)?.name ?? null);
  title = (q: QuestData | undefined): string => (q && !q.removed ? q.title : REMOVED_QUEST);
}

/** Texto do estado de uma quest (`statusOf` da V8). */
export function statusOf(q: QuestData): string {
  if (q.removed) return 'Excluída';
  if (q.cancelled) return 'Cancelada';
  if (q.doneOn) return 'Concluída';
  return q.started ? 'Em andamento' : 'Pendente';
}

/**
 * Totais do intervalo `[from, to]` com os filtros (porte de `analytics`). O plano do período são
 * as quests datadas nele ou que saíram de uma data dele (adiadas ou reagendadas).
 */
export function analyze(
  ledger: Ledger,
  from: string,
  to: string,
  filters: Filters = NO_FILTERS,
): Analysis {
  const { data } = ledger;
  const inRange = (day: string | null): day is string => day !== null && day >= from && day <= to;
  const days = range(from, to);
  const categoryFilter = filters.category === 'none' ? null : filters.category;
  const match = (
    q: QuestData | undefined,
    p: boolean,
    category: number | null,
    type: number | null,
  ) =>
    (filters.category === null || category === categoryFilter) &&
    (filters.type === null || type === filters.type) &&
    (!filters.delivery || !!q?.delivery) &&
    (!filters.priority || p);

  const sessions = data.sessions.filter((s) => {
    const q = ledger.quest(s.questId);
    return inRange(s.day) && match(q, q?.priority ?? false, s.categoryId, s.typeId);
  });

  const plan: PlanEntry[] = [];
  const priorities: QuestData[] = [];
  const done: QuestData[] = [];
  const moved: QuestData[] = [];
  const blocks: Block[] = [];

  for (const q of data.quests) {
    if (q.removed) continue;
    const history = q.moves.filter((m) => inRange(m.from));
    const prio =
      history.some((m) => m.priority) ||
      (inRange(q.date) && q.priority) ||
      days.some((d) => ledger.plan(d)?.priorityIds.includes(q.id));
    if (!match(q, prio, q.categoryId, q.typeId)) continue;
    if (inRange(q.doneOn)) done.push(q);
    if (inRange(q.date) || history.length) {
      const dates = uniq([
        ...history.map((m) => m.from as string),
        ...(inRange(q.date) ? [q.date] : []),
      ]);
      const wasPriority = dates.some((d) =>
        ledger.plan(d)
          ? ledger.original(d).includes(q.id)
          : q.date === d
            ? q.priority
            : history.some((m) => m.from === d && m.priority),
      );
      plan.push({
        ...q,
        est: history.length ? (history[0].estimateMin ?? 0) : (q.estimateMin ?? 0),
        p: prio,
      });
      if (wasPriority) priorities.push(q);
    }
    for (const m of history) {
      if (m.kind !== 'reschedule') continue;
      if (m.to !== null && m.to > (m.from as string)) moved.push(q);
      blocks.push({
        questId: q.id,
        day: m.from as string,
        reasonId: m.reasonId,
        note: m.note,
      });
    }
  }
  // Decisões de manter ou cancelar na revisão do dia também são impedimentos.
  for (const d of days) {
    const review = data.reviews.find((r) => r.day === d);
    for (const item of review?.items ?? []) {
      if (item.action !== 'keep' && item.action !== 'cancel') continue;
      const q = ledger.quest(item.questId);
      if (!q || q.removed || !match(q, q.priority, q.categoryId, q.typeId)) continue;
      blocks.push({ questId: q.id, day: d, reasonId: item.reasonId, note: item.note });
    }
  }

  const planDone = plan.filter((q) => inRange(q.doneOn)).length;
  const logged = uniq([...sessions.map((s) => s.day), ...done.map((q) => q.doneOn as string)]);
  const plannedDays = days.filter((d) => !ledger.rest(d) && plan.some((q) => ledger.planned(q, d)));
  const met = plannedDays.filter((d) => {
    const ss = sessions.filter((s) => s.day === d);
    return (
      ledger.fulfilled(d, ss) &&
      (ledger.goalHit(d, ss) ||
        done.some((q) => q.doneOn === d && ledger.original(d).includes(q.id)))
    );
  });

  const deferred = uniq(moved);
  const deliveries = done.filter((q) => q.delivery);
  const seconds = sumSeconds(sessions);
  const prioritiesDone = priorities.filter(
    (q) => inRange(q.doneOn) && ledger.original(q.doneOn as string).includes(q.id),
  ).length;

  return {
    from,
    to,
    days,
    plan,
    priorities,
    sessions,
    blocks,
    done,
    deliveries,
    logged,
    plannedDays,
    met,
    deferred,
    seconds,
    estimateSeconds: sum(plan, (q) => q.est * 60),
    prioritiesDone,
    planDone,
    values: [
      seconds,
      done.length,
      plan.length ? pct(planDone, plan.length) : null,
      priorities.length ? pct(prioritiesDone, priorities.length) : null,
      logged.length,
      deliveries.length,
      deferred.length,
    ],
  };
}

/** Nada no período: nem plano, nem tempo, nem conclusão, nem impedimento. */
export const isEmpty = (a: Analysis): boolean =>
  !a.plan.length && !a.sessions.length && !a.done.length && !a.blocks.length;

const INDICATOR_KEYS = [
  'focus',
  'done',
  'completion',
  'priorities',
  'activeDays',
  'deliveries',
  'deferred',
] as const;

export function indicators(a: Analysis, b: Analysis): IndicatorResponse[] {
  return INDICATOR_KEYS.map((key, i) => ({ key, value: a.values[i], previous: b.values[i] }));
}

// --- calendário e consistência ---

/** Faixa de intensidade pelo tempo de foco: 0, ≤1h, ≤2h, ≤4h, ≤6h, >6h. */
export const heatLevel = (seconds: number): number =>
  [0, 3600, 7200, 14400, 21600].filter((t) => seconds > t).length;

/** `calendarView`: as semanas e meses atuais ou anteriores aparecem inteiros. */
export function calendar(
  ledger: Ledger,
  a: Analysis,
  period: 'week' | 'lastWeek' | 'month' | 'lastMonth' | 'custom',
): CalendarResponse {
  const { today } = ledger.data;
  const first = a.days[0];
  let days = a.days;
  if (period === 'week') days = range(first, add(first, 6));
  if (period === 'month') days = range(first, add(`${add(first, 32).slice(0, 8)}01`, -1));
  const start = ledger.data.weekStart;
  const cells = days.map((day) => {
    const seconds = sumSeconds(a.sessions.filter((s) => s.day === day));
    return {
      day,
      seconds,
      level: heatLevel(seconds),
      rest: ledger.rest(day),
      future: day > today,
    };
  });
  const weekdaySeconds = Array.from({ length: 7 }, (_, i) =>
    sumSeconds(a.sessions.filter((s) => dow(s.day) === i)),
  );
  return {
    days: cells,
    blanks: (dow(first) - start + 7) % 7,
    weekdays: Array.from({ length: 7 }, (_, i) => (start + i) % 7),
    consistency: {
      activeDays: a.logged.length,
      metDays: a.met.length,
      restDays: a.days.filter((d) => ledger.rest(d)).length,
      idleDays: a.days.filter((d) => !ledger.rest(d) && !a.logged.includes(d)).length,
      averageSeconds: a.logged.length ? Math.round(a.seconds / a.logged.length) : null,
      plannedActiveRate: a.plannedDays.length
        ? pct(a.plannedDays.filter((d) => a.logged.includes(d)).length, a.plannedDays.length)
        : null,
      weekdaySeconds,
    },
  };
}

// --- tempo por categoria ---

const categoriesOf = (a: Analysis): Array<number | null> =>
  uniq([...a.sessions, ...a.plan, ...a.done].map((o) => ('categoryId' in o ? o.categoryId : null)));

export const secondsOf = (a: Analysis, category: number | null) =>
  sumSeconds(a.sessions.filter((s) => s.categoryId === category));

/** `distribution(A, B, 'cat')`: ordenadas pelo tempo, da maior para a menor. */
export function categoryShares(ledger: Ledger, a: Analysis): CategoryShareResponse[] {
  const keys = categoriesOf(a).sort((x, y) => secondsOf(a, y) - secondsOf(a, x));
  return keys.map((id) => ({
    categoryId: id,
    name: ledger.categoryName(id),
    color: ledger.categoryColor(id),
    seconds: secondsOf(a, id),
    share: a.seconds ? pct(secondsOf(a, id), a.seconds) : null,
  }));
}

export const item = (
  ledger: Ledger,
  q: QuestData | undefined,
  note: string,
): EvidenceItemResponse => ({
  id: q && !q.removed ? q.id : null,
  title: ledger.title(q),
  note,
});
const line = (label: string, value: string): EvidenceLineResponse => ({ label, value });
const empty = (title: string): Evidence => ({
  title,
  notes: [],
  lines: [],
  items: [],
  groups: [],
  hint: null,
});

/** Quests que contribuíram com o tempo da categoria (o diálogo de `distribution`). */
export function categoryDetail(
  ledger: Ledger,
  a: Analysis,
  b: Analysis,
  category: number | null,
): CategoryDetailResponse {
  const done = a.done.filter((q) => q.categoryId === category);
  const sessions = a.sessions.filter((s) => s.categoryId === category);
  const week = ledger.week(a.days[a.days.length - 1]);
  const goal =
    category === null ? undefined : ledger.activeGoals(week).find((g) => g.categoryId === category);
  return {
    categoryId: category,
    name: ledger.categoryName(category),
    previousSeconds: secondsOf(b, category),
    completed: done.length,
    sessions: sessions.filter((s) => !s.manual).length,
    goal: goal ? { seconds: ledger.goalSeconds(goal, week), minutes: goal.minutes } : null,
    items: contributions(ledger, done, sessions),
  };
}

/**
 * Quests que contribuíram: as concluídas e as que têm sessão, cada uma com o próprio tempo.
 * A chave é o `questId` da sessão, então sessões sem quest (removida) formam um item só delas.
 */
export function contributions(
  ledger: Ledger,
  done: readonly QuestData[],
  sessions: readonly SessionData[],
): EvidenceItemResponse[] {
  const keys = uniq<number | null>([...done.map((q) => q.id), ...sessions.map((s) => s.questId)]);
  return keys.map((key) =>
    item(ledger, ledger.quest(key), dur(sumSeconds(sessions.filter((s) => s.questId === key)))),
  );
}

// --- metas semanais ---

/** `goalsView`: metas da semana do fim do período (filtro de categoria vale). */
export function goalsView(ledger: Ledger, a: Analysis, filters: Filters): GoalsViewResponse {
  const week = ledger.week(a.days[a.days.length - 1]);
  const goals = ledger
    .activeGoals(week)
    .filter((g) => filters.category === null || g.categoryId === filters.category);
  return {
    week,
    items: goals.map((g) => ({
      id: g.id,
      categoryId: g.categoryId,
      name: ledger.categoryName(g.categoryId),
      color: ledger.categoryColor(g.categoryId),
      seconds: ledger.goalSeconds(g, week),
      minutes: g.minutes,
    })),
  };
}

// --- impedimentos e estimativas ---

/** `obstacles`: agrupa os impedimentos por motivo, do mais frequente ao menos. */
export function obstacles(ledger: Ledger, a: Analysis, b: Analysis): Evidence {
  const reasonOf = (x: Block) => x.reasonId ?? 0;
  const keys = uniq(a.blocks.map(reasonOf));
  keys.sort(
    (x, y) =>
      a.blocks.filter((k) => reasonOf(k) === y).length -
      a.blocks.filter((k) => reasonOf(k) === x).length,
  );
  const result = empty('Impedimentos');
  if (keys.length && !keys.includes(0)) result.notes.push('Sem motivo informado · 0');
  result.groups = keys.map((key): EvidenceGroupResponse => {
    const list = a.blocks.filter((x) => reasonOf(x) === key);
    const name = ledger.reasonName(key || null) ?? 'Sem motivo informado';
    return {
      title: `${name} · ${list.length} (${rate(list.length, a.blocks.length)})`,
      lines: [
        line(
          'Anterior · semanas afetadas',
          `${b.blocks.filter((x) => reasonOf(x) === key).length} · ${uniq(list.map((x) => ledger.week(x.day))).length}`,
        ),
      ],
      items: list.map((e) =>
        item(ledger, ledger.quest(e.questId), [fmt(e.day), e.note].filter(Boolean).join(' · ')),
      ),
    };
  });
  if (!keys.length) result.notes.push('Sem impedimentos registrados.');
  return result;
}

/** Tempo registrado da quest menos o estimado (segundos). */
export const diffTime = (a: Analysis, q: PlanEntry) =>
  sumSeconds(a.sessions.filter((s) => s.questId === q.id)) - q.est * 60;

/** `errors`: estimativas excedidas e a diferença por categoria. */
export function estimateErrors(ledger: Ledger, a: Analysis): Evidence {
  const withEstimate = a.plan.filter((q) => q.est);
  const over = withEstimate
    .filter((q) => diffTime(a, q) > 0)
    .sort((x, y) => diffTime(a, y) - diffTime(a, x));
  const result = empty('Erros de estimativa');
  if (over.length) result.items = over.map((q) => item(ledger, q, `+${dur(diffTime(a, q))}`));
  else result.notes.push('Sem estimativas excedidas.');
  const perCategory = uniq(withEstimate.map((q) => q.categoryId))
    .map((id) => ({
      id,
      value: sum(
        withEstimate.filter((q) => q.categoryId === id),
        (q) => diffTime(a, q),
      ),
    }))
    .sort((x, y) => Math.abs(y.value) - Math.abs(x.value));
  result.groups = [
    {
      title: 'Diferença por categoria',
      lines: perCategory.map((c) => line(ledger.categoryName(c.id), dur(c.value))),
      items: [],
    },
  ];
  return result;
}

// --- insights ---

interface Insight {
  key: string;
  title: string;
  evidence: () => Evidence;
  hint: string | null;
}

const questItems = (ledger: Ledger, list: readonly QuestData[]) =>
  list.map((q) => item(ledger, q, statusOf(q)));

interface InsightLists {
  positive: Insight[];
  attention: Insight[];
}

/** `insights`: todos os pontos positivos e de atenção, na ordem das regras da V8. */
export function buildInsights(
  ledger: Ledger,
  a: Analysis,
  b: Analysis,
  filters: Filters,
): InsightLists {
  const positive: Insight[] = [];
  const attention: Insight[] = [];
  const { data } = ledger;
  const texts = {
    2: { key: 'completion', name: 'Conclusão', unit: ' p.p.', list: () => a.plan as QuestData[] },
    3: { key: 'priorities', name: 'Prioridades', unit: ' p.p.', list: () => a.priorities },
    5: { key: 'deliveries', name: 'Entregas', unit: '', list: () => a.deliveries },
  } as const;
  const asText = (value: number | null, i: 2 | 3 | 5) =>
    value === null ? '—' : `${value}${i === 5 ? '' : '%'}`;

  // Só compara com dados dos dois lados (sem plano antes, não há como dizer que melhorou).
  for (const i of [2, 3, 5] as const) {
    const now = a.values[i];
    const before = b.values[i];
    if (now === null || before === null || !(now > before) || !b.plan.length) continue;
    const t = texts[i];
    positive.push({
      key: `positive:${t.key}`,
      title: `${t.name} · +${now - before}${t.unit}`,
      hint: null,
      evidence: () => ({
        ...empty(`${t.name} · +${now - before}${t.unit}`),
        lines: [line('Atual · anterior', `${asText(now, i)} · ${asText(before, i)}`)],
        items: questItems(ledger, t.list()),
      }),
    });
  }

  const delayed = a.deferred.filter((q) => deferrals(q).length >= 3);
  if (delayed.length) {
    const title =
      delayed.length === 1
        ? '1 quest adiada três vezes ou mais'
        : `${delayed.length} quests adiadas três vezes ou mais`;
    attention.push({
      key: 'attention:delayed',
      title,
      hint: `Divida “${ledger.title(delayed[0])}” em uma primeira etapa de 15 minutos.`,
      evidence: () => ({ ...empty(title), items: questItems(ledger, delayed) }),
    });
  }

  const reasonCount = (id: number) => a.blocks.filter((m) => m.reasonId === id).length;
  for (const id of uniq(a.blocks.map((x) => x.reasonId)).filter(
    (r): r is number => r !== null && reasonCount(r) > 1,
  )) {
    const title = `${ledger.reasonName(id) ?? 'Sem motivo informado'} · ${reasonCount(id)} ocorrências`;
    attention.push({
      key: `attention:reason:${id}`,
      title,
      hint: 'Revise os impedimentos antes de planejar a próxima semana.',
      evidence: () => ({ ...obstacles(ledger, a, b), title }),
    });
  }

  const over = a.plan.filter((q) => q.est && diffTime(a, q) > 0);
  if (over.length > 1) {
    const title = `${over.length} estimativas excedidas`;
    attention.push({
      key: 'attention:estimates',
      title,
      hint: 'Use o tempo realizado como referência para tarefas semelhantes.',
      evidence: () => ({ ...estimateErrors(ledger, a), title }),
    });
  }

  // Descanso planejado não é falha: dias de descanso ficam de fora da carga.
  const heavy = a.days.filter((d) => {
    const cap = ledger.plan(d)?.availableMin;
    return !ledger.rest(d) && !!cap && analyze(ledger, d, d, filters).estimateSeconds > cap * 60;
  });
  if (heavy.length > 1) {
    const title = `Carga acima do disponível em ${heavy.length} dias`;
    attention.push({
      key: 'attention:load',
      title,
      hint: 'Reduza a carga planejada nos próximos dias.',
      evidence: () => ({
        ...empty(title),
        lines: heavy.map((d) => line(fmt(d), dur(analyze(ledger, d, d, filters).estimateSeconds))),
      }),
    });
  }

  if (a.priorities.length >= 3 && a.prioritiesDone / a.priorities.length < 0.5) {
    const title = 'Menos da metade das prioridades concluída';
    attention.push({
      key: 'attention:priorities',
      title,
      hint: 'Comece o dia com uma prioridade.',
      evidence: () => ({ ...empty(title), items: questItems(ledger, a.priorities) }),
    });
  }

  const week = ledger.week(a.days[a.days.length - 1]);
  const goals = ledger
    .activeGoals(week)
    .filter((g) => filters.category === null || filters.category === g.categoryId);
  for (const g of goals) {
    const practice = (x: Analysis) =>
      x.sessions.filter(
        (s) =>
          s.categoryId === g.categoryId && s.typeId !== null && data.typePositions[s.typeId] === 1,
      );
    const isPractice = (q: QuestData) =>
      q.categoryId === g.categoryId && q.typeId !== null && data.typePositions[q.typeId] === 1;
    const current = sumSeconds(practice(a));
    const past = sumSeconds(practice(b));
    const name = ledger.categoryName(g.categoryId);
    if (past > current && a.plan.some((q) => isPractice(q) && q.p)) {
      const title = `Menos prática em ${name}`;
      attention.push({
        key: `attention:practice:${g.categoryId}`,
        title,
        hint: 'Reserve um bloco para a prática prioritária da categoria.',
        evidence: () => ({
          ...empty(title),
          lines: [line('Atual · anterior', `${dur(current)} · ${dur(past)}`)],
          items: questItems(ledger, a.plan.filter(isPractice)),
        }),
      });
    }
    const seconds = ledger.goalSeconds(g, week);
    const target = g.minutes * 60;
    const show = (title: string) => (): Evidence => ({
      ...empty(title),
      lines: [line(name, `${dur(seconds)} / ${hoursLabel(g.minutes)}h`)],
      items: questItems(
        ledger,
        uniq(
          data.sessions
            .filter((s) => s.categoryId === g.categoryId && ledger.week(s.day) === week)
            .map((s) => ledger.quest(s.questId)),
        ).filter((q): q is QuestData => !!q),
      ),
    });
    if (seconds >= target) {
      const title = `Meta de ${name} atingida`;
      positive.push({
        key: `positive:goal:${g.categoryId}`,
        title,
        hint: null,
        evidence: show(title),
      });
    } else if (seconds === 0 || (add(week, 6) < data.today && seconds < g.minutes * 42)) {
      // Menos de 70% da meta (minutos × 60 × 0,7 = minutos × 42 segundos) com a semana já encerrada.
      const title = `${name} · ${rate(seconds, target)} da meta`;
      attention.push({
        key: `attention:goal:${g.categoryId}`,
        title,
        hint: `Reserve um bloco para ${name} na próxima semana.`,
        evidence: show(title),
      });
    }
  }
  return { positive, attention };
}

/**
 * Insights: a visão geral mostra até 3 positivos, 3 de atenção e 1 sugestão; `all` (aba
 * Diagnóstico, `insights(A, B, true)` da V8) mostra todos.
 */
export function insightsSummary(lists: InsightLists, all = false): InsightsResponse {
  const view = (list: Insight[]) =>
    list.slice(0, all ? list.length : 3).map(({ key, title }) => ({ key, title }));
  return {
    positive: view(lists.positive),
    attention: view(lists.attention),
    suggestion: lists.attention[0]?.hint ?? null,
  };
}

/** Evidências de um insight (qualquer um da lista completa), ou nulo se a chave não existe. */
export function insightEvidence(lists: InsightLists, key: string): Evidence | null {
  const found = [...lists.positive, ...lists.attention].find((i) => i.key === key);
  return found ? { ...found.evidence(), hint: found.hint } : null;
}

// --- dia ---

const reflectionOf = (ledger: Ledger, day: string) => {
  const r = ledger.data.reviews.find((x) => x.day === day);
  return r
    ? {
        rating: r.rating,
        wentWell: r.wentWell,
        hindered: r.hindered,
        changeTomorrow: r.changeTomorrow,
      }
    : null;
};

/** Estado da quest no dia `day` (`dayDetail` da V8; concluir atrasada não é "Adiada", B3). */
function dayStatus(q: PlanEntry, day: string): string {
  if (q.doneOn === day) return 'Concluída';
  if (q.moves.some((m) => m.kind === 'reschedule' && m.from === day && m.to !== null && m.to > day))
    return 'Adiada';
  if (q.date !== day) return 'Transferida';
  return q.cancelled ? 'Cancelada' : 'Pendente';
}

/** Detalhe de um dia: números, quests, foco por categoria, impedimentos e reflexão. */
export function dayDetail(
  ledger: Ledger,
  day: string,
  filters: Filters,
  xp: number,
): Omit<DayDetailResponse, 'sessions'> & { sessionIds: number[] } {
  const a = analyze(ledger, day, day, filters);
  const before = analyze(ledger, add(day, -1), add(day, -1), filters);
  const byCategory = uniq(a.sessions.map((s) => s.categoryId)).map((id) => ({
    categoryId: id,
    name: ledger.categoryName(id),
    seconds: secondsOf(a, id),
  }));
  return {
    day,
    focusSeconds: a.seconds,
    planned: a.plan.length,
    completed: a.planDone,
    deferred: a.deferred.length,
    xp,
    quests: a.plan.map((q) => ({ id: q.id, title: q.title, status: dayStatus(q, day) })),
    focusByCategory: byCategory,
    sessionIds: a.sessions.map((s) => s.id),
    obstacles: obstacles(ledger, a, before),
    reflection: reflectionOf(ledger, day),
  };
}
