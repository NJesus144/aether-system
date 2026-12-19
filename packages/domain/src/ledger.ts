import { ACHIEVEMENTS } from './catalog.js';
import { add, range, span, weekStart as weekOf } from './dates.js';
import { goalActiveIn } from './goals.js';
import { RARITIES, RARITY_PRIZES } from './tables.js';
import { levelExcess, levelOf, rankOf, xpQuest } from './xp.js';

export type Id = string | number;

/**
 * Mudança de data de uma quest.
 * - `reschedule`: o jogador adiou ou trouxe a quest para outra data.
 * - `completion`: a quest foi trazida para o dia em que foi concluída (B3): não é adiamento.
 */
export interface QuestMoveFact {
  from: string | null;
  to: string | null;
  kind: 'reschedule' | 'completion';
}

export interface QuestFact {
  id: Id;
  /** Data atual da quest (nula = sem data). */
  day: string | null;
  /** Dia da conclusão; nulo se não concluída. */
  doneOn: string | null;
  cancelled: boolean;
  removed: boolean;
  priority: boolean;
  delivery: boolean;
  /** XP base congelado; nulo → calculado pela estimativa. */
  base: number | null;
  estimateMin?: number | null;
  category: Id | null;
  /** Posição do tipo de atividade (0 = Estudo teórico, 1 = Prática, como na V8). */
  typeIndex: number | null;
  moves: readonly QuestMoveFact[];
}

export interface SessionFact {
  day: string;
  seconds: number;
  category: Id | null;
}

/** Plano do dia, fixado na primeira atividade. */
export interface DayPlanFact {
  day: string;
  /** Ids das prioridades originais do dia. */
  priorityIds: readonly Id[];
  rest: boolean;
  /** Meta diária de foco, em minutos (0 = sem meta). */
  dailyGoalMin: number;
}

export interface GoalFact {
  category: Id;
  /** Meta semanal em minutos (inteiro: evita erro de arredondamento ao comparar com segundos). */
  minutes: number;
  /** Semana (primeiro dia) em que a meta começa. */
  startWeek: string;
  repeat: boolean;
  /** Semana a partir da qual a meta deixa de valer (exclusiva); nula = sem fim. */
  endWeek: string | null;
}

export interface AchievementFact {
  /** Índice da conquista no catálogo. */
  index: number;
  /** Dia em que foi obtida. */
  day: string;
}

export interface LedgerFacts {
  quests: readonly QuestFact[];
  sessions: readonly SessionFact[];
  dayPlans: readonly DayPlanFact[];
  /** Dias com revisão registrada. */
  reviews: readonly string[];
  goals: readonly GoalFact[];
  achievements: readonly AchievementFact[];
}

export interface LedgerOptions {
  today: string;
  /** Dia de início da semana (0 = domingo, 1 = segunda). */
  weekStart: number;
}

export interface WeekSummary {
  /** Primeiro dia da semana. */
  week: string;
  /** Dias planejados (com plano fixado, sem descanso, com prioridade ou meta diária). */
  planned: number;
  /** Dias planejados cumpridos. */
  met: number;
  /** Semana consistente: 3+ dias planejados e 80%+ cumpridos. */
  pass: boolean;
  /** Semana ruim: abaixo de 50% dos dias planejados cumpridos. */
  bad: boolean;
  /** Todas as metas batidas, 80%+ dos dias com todas as prioridades e ao menos 1 entrega. */
  special: boolean;
}

export interface LedgerCounts {
  quests: number;
  focusSeconds: number;
  consistentWeeks: number;
  deliveries: number;
  /** Dias com todas as prioridades originais concluídas na data. */
  fullDays: number;
}

/** Os 5 segredos, na ordem do catálogo (índices 29–33). */
export type Secrets = [
  heroReturn: boolean,
  chainBreaker: boolean,
  knowledgeToReality: boolean,
  fromTheAshes: boolean,
  systemAnomaly: boolean,
];

export interface LedgerStats {
  xpByDay: Record<string, number>;
  totalXp: number;
  level: number;
  /** XP dentro do nível atual. */
  levelXp: number;
  /** Índice em `RANKS`. */
  rank: number;
  counts: LedgerCounts;
  secrets: Secrets;
  weeks: WeekSummary[];
  /** Metas batidas, como `semana|categoria`. */
  goalsMet: string[];
  /** Dias com alguma conclusão ou sessão, em ordem. */
  activeDays: string[];
}

const uniq = <T>(list: readonly T[]): T[] => [...new Set(list)];
const sumSeconds = (list: readonly SessionFact[]) => list.reduce((n, s) => n + s.seconds, 0);

/** Adiamentos de verdade: só `reschedule` para uma data posterior (B3). */
export function deferrals(quest: QuestFact): QuestMoveFact[] {
  return quest.moves.filter(
    (m) => m.kind === 'reschedule' && m.from !== null && m.to !== null && m.to > m.from,
  );
}

/**
 * Calcula XP, nível, Rank, contadores e segredos a partir dos fatos (porte de `ledger()` da V8).
 * Não lê relógio nem banco: o "hoje" e o início da semana entram em `options`.
 */
export function ledger(facts: LedgerFacts, { today, weekStart }: LedgerOptions): LedgerStats {
  const all = new Map(facts.quests.map((q) => [q.id, q]));
  const quests = facts.quests.filter((q) => !q.removed);
  const done = quests.filter((q): q is QuestFact & { doneOn: string } => !!q.doneOn);
  const plans = new Map(facts.dayPlans.map((p) => [p.day, p]));
  const reviews = new Set(facts.reviews);
  const sessions = facts.sessions;

  // D6: só conta a prioridade concluída naquele dia; cancelada ou removida não conta.
  const doneOnDay = (id: Id, day: string) => {
    const q = all.get(id);
    return !!q && !q.removed && !q.cancelled && q.doneOn === day;
  };
  const original = (day: string): readonly Id[] =>
    plans.get(day)?.priorityIds ??
    quests.filter((q) => q.day === day && q.priority && !q.cancelled).map((q) => q.id);
  const rest = (day: string) => plans.get(day)?.rest ?? false;
  const daily = (day: string) => plans.get(day)?.dailyGoalMin ?? 0;
  const full = (day: string) => {
    const ids = original(day);
    return ids.length > 0 && ids.every((id) => doneOnDay(id, day));
  };
  const goalHit = (day: string, ss: readonly SessionFact[]) =>
    !!daily(day) && sumSeconds(ss) >= daily(day) * 60;
  const fulfilled = (day: string, ss: readonly SessionFact[]) =>
    !rest(day) && (original(day).some((id) => doneOnDay(id, day)) || goalHit(day, ss));
  const activeGoals = (week: string) => facts.goals.filter((g) => goalActiveIn(g, week));

  const xpByDay: Record<string, number> = {};
  const plus = (day: string, xp: number) => {
    xpByDay[day] = (xpByDay[day] ?? 0) + xp;
  };

  const dates = uniq([
    ...plans.keys(),
    ...sessions.map((s) => s.day),
    ...done.map((q) => q.doneOn),
    ...reviews,
  ]).sort();
  const activeDays = uniq([...done.map((q) => q.doneOn), ...sessions.map((s) => s.day)]).sort();

  for (const q of done) plus(q.doneOn, xpQuest(q));
  for (const day of dates) {
    if (full(day)) plus(day, 30);
    if (reviews.has(day)) plus(day, 10);
  }

  const weeks: WeekSummary[] = [];
  const goalsMet: string[] = [];
  let trio = false;
  for (let w = weekOf(dates[0] ?? today, weekStart); w <= today; w = add(w, 7)) {
    const end = add(w, 6);
    const days = range(w, end);
    const inWeek = (day: string) => day >= w && day <= end;
    const goals = activeGoals(w);
    let allGoals = goals.length > 0;
    for (const goal of goals) {
      let seconds = 0;
      let hit: string | undefined;
      const list = sessions
        .filter((s) => s.category === goal.category && inWeek(s.day))
        .sort((a, b) => a.day.localeCompare(b.day));
      for (const s of list) {
        seconds += s.seconds;
        if (seconds >= goal.minutes * 60) {
          hit = s.day;
          break;
        }
      }
      if (hit) {
        plus(hit, 50);
        goalsMet.push(`${w}|${goal.category}`);
      } else allGoals = false;
    }

    const weekDone = done.filter((q) => inWeek(q.doneOn));
    for (const category of uniq(weekDone.map((q) => q.category))) {
      if (category === null) continue;
      const c = weekDone.filter((q) => q.category === category);
      if (
        c.some((q) => q.typeIndex === 0) &&
        c.some((q) => q.typeIndex === 1) &&
        c.some((q) => q.delivery)
      )
        trio = true;
    }

    // A semana só é apurada depois de terminar, ou no último dia se ele já foi revisado.
    if (end > today || (end === today && !reviews.has(end))) continue;
    const planned = days.filter(
      (d) => plans.has(d) && !rest(d) && (original(d).length > 0 || !!daily(d)),
    );
    const n = planned.length;
    const met = planned.filter((d) =>
      fulfilled(
        d,
        sessions.filter((s) => s.day === d),
      ),
    ).length;
    weeks.push({
      week: w,
      planned: n,
      met,
      pass: n >= 3 && met / n >= 0.8,
      bad: n > 0 && met / n < 0.5,
      special:
        allGoals &&
        n > 0 &&
        planned.filter(full).length / n >= 0.8 &&
        weekDone.some((q) => q.delivery),
    });
  }

  for (const a of facts.achievements) {
    const rarity = ACHIEVEMENTS[a.index]?.rarity;
    if (rarity) plus(a.day, RARITY_PRIZES[RARITIES.indexOf(rarity)]);
  }

  const totalXp = Object.values(xpByDay).reduce((n, x) => n + x, 0);
  const level = levelOf(totalXp);

  const counts: LedgerCounts = {
    quests: done.length,
    focusSeconds: sumSeconds(sessions),
    consistentWeeks: weeks.filter((w) => w.pass).length,
    deliveries: done.filter((q) => q.delivery).length,
    fullDays: dates.filter(full).length,
  };

  const secrets: Secrets = [
    activeDays.some(
      (d, i) => i > 0 && span(activeDays[i - 1], d) >= 9 && done.some((q) => q.doneOn === d),
    ),
    done.some((q) => uniq(deferrals(q).map((m) => m.from)).length >= 3),
    trio,
    weeks.some(
      (w, i) => i >= 3 && w.pass && weeks[i - 1].pass && weeks[i - 2].bad && weeks[i - 3].bad,
    ),
    weeks.some((_, i) => i >= 3 && weeks.slice(i - 3, i + 1).every((x) => x.special)),
  ];

  return {
    xpByDay,
    totalXp,
    level,
    levelXp: levelExcess(totalXp),
    rank: rankOf(level),
    counts,
    secrets,
    weeks,
    goalsMet,
    activeDays,
  };
}
