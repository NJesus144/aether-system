/**
 * Cálculos das abas Execução e Diagnóstico do Dashboard (porte de `chart`, `completion`,
 * `focusData`, `distribution(A, B, 'type')`, a lista de entregas, "Tarefas adiadas" e
 * "Reflexões" de `dashboard()` em `dashboard.js` da V8). Funções puras sobre o `Analysis`
 * do período; as mesmas regras de cálculo da Visão geral valem aqui.
 */
import { fmt, pad, pct } from '@aether/domain';
import {
  analyze,
  contributions,
  deferrals,
  estimateErrors,
  hasFilters,
  item,
  statusOf,
  sum,
  sumSeconds,
  uniq,
  type Analysis,
  type Filters,
  type Ledger,
  type QuestData,
  type SessionData,
} from './dashboard-analytics.js';
import type {
  CompletionResponse,
  ConcentrationResponse,
  DeliveriesResponse,
  EvidenceItemResponse,
  PlannedActualResponse,
  ReflectionEntryResponse,
  TypeDetailResponse,
  TypeShareResponse,
} from './dto/dashboard.response.js';

/** Quantidade de barras abaixo da qual o gráfico mostra um dia por barra (`A.ds.length <= 7`). */
const DAILY_LIMIT = 7;

/** `chart`: previsto × realizado por dia (até 7 dias) ou por semana. */
export function plannedActual(
  ledger: Ledger,
  a: Analysis,
  filters: Filters,
): Omit<PlannedActualResponse, 'errors'> {
  const daily = a.days.length <= DAILY_LIMIT;
  const starts = daily ? a.days : uniq(a.days.map(ledger.week));
  const bins = starts.map((start) => {
    const days = (daily ? [start] : a.days.filter((d) => ledger.week(d) === start)).map((day) => {
      const x = analyze(ledger, day, day, filters);
      return { day, plannedSeconds: x.estimateSeconds, actualSeconds: x.seconds };
    });
    return {
      day: days[0].day,
      plannedSeconds: sum(days, (d) => d.plannedSeconds),
      actualSeconds: sum(days, (d) => d.actualSeconds),
      days,
    };
  });
  const estimated = a.plan.filter((q) => q.est);
  return {
    daily,
    plannedSeconds: a.estimateSeconds,
    actualSeconds: a.seconds,
    differenceSeconds: a.seconds - a.estimateSeconds,
    withoutEstimate: a.plan.filter((q) => !q.est).length,
    allEstimatedDone: estimated.length > 0 && estimated.every((q) => !!q.doneOn),
    bins,
  };
}

export const chartWithErrors = (
  ledger: Ledger,
  a: Analysis,
  filters: Filters,
): PlannedActualResponse => ({
  ...plannedActual(ledger, a, filters),
  errors: estimateErrors(ledger, a),
});

/** `completion`: planejadas, concluídas, pendentes, canceladas, reagendadas e taxas. */
export function completion(ledger: Ledger, a: Analysis): CompletionResponse {
  const deferredIds = new Set(a.deferred.map((q) => q.id));
  const inPeriod = (day: string | null) => day !== null && a.days.includes(day);
  return {
    planned: a.plan.length,
    done: a.planDone,
    pending: a.plan.filter((q) => !q.cancelled && !q.doneOn && !deferredIds.has(q.id)).length,
    cancelled: a.plan.filter((q) => q.cancelled).length,
    deferred: a.deferred.length,
    prioritiesDone: a.prioritiesDone,
    priorities: a.priorities.length,
    rate: a.plan.length ? pct(a.planDone, a.plan.length) : null,
    byCategory: uniq(a.plan.map((q) => q.categoryId)).map((id) => {
      const list = a.plan.filter((q) => q.categoryId === id);
      return {
        name: ledger.categoryName(id),
        rate: list.length ? pct(list.filter((q) => inPeriod(q.doneOn)).length, list.length) : null,
      };
    }),
    quests: a.plan.map((q) => item(ledger, q, statusOf(q))),
  };
}

/** Entregas concluídas no período e no anterior, tempo gasto e a lista por categoria. */
export function deliveries(ledger: Ledger, a: Analysis, b: Analysis): DeliveriesResponse {
  return {
    done: a.deliveries.length,
    previous: b.deliveries.length,
    seconds: sumSeconds(a.sessions.filter((s) => ledger.quest(s.questId)?.delivery)),
    categories: uniq(a.deliveries.map((q) => q.categoryId)).map((id) => {
      const list = a.deliveries.filter((q) => q.categoryId === id);
      return {
        name: ledger.categoryName(id),
        count: list.length,
        items: list
          .slice()
          .sort((x, y) => (y.doneOn as string).localeCompare(x.doneOn as string))
          .map((q) => item(ledger, q, [fmt(q.doneOn), q.reference].filter(Boolean).join(' '))),
      };
    }),
  };
}

/** Faixas de início da sessão: oito de 3 horas, como em `focusData` da V8. */
const SLOT_SECONDS = 3 * 3600;

/**
 * `focusData`: sessões de cronômetro (o tempo manual fica à parte), interrupções, pausas e a
 * distribuição pelo horário de início. `records` recebe as sessões já montadas pelo service.
 */
export function concentration(
  a: Analysis,
): Omit<ConcentrationResponse, 'records'> & { recordIds: number[] } {
  const timed = a.sessions.filter((s) => !s.manual);
  const timedSeconds = sumSeconds(timed);
  return {
    sessions: timed.length,
    averageSeconds: timed.length ? Math.round(timedSeconds / timed.length) : null,
    perDaySeconds: Math.round(a.seconds / a.days.length),
    interrupted: timed.filter((s) => s.interrupted).length,
    pauses: sum(timed, (s) => s.pauses),
    manualSeconds: a.seconds - timedSeconds,
    slots: Array.from({ length: 8 }, (_, i) => {
      const inSlot = timed.filter((s) => Math.floor(s.startSec / SLOT_SECONDS) === i);
      return {
        from: i * 3,
        count: inSlot.length,
        seconds: sumSeconds(inSlot),
        share: pct(sumSeconds(inSlot), timedSeconds),
      };
    }),
    recordIds: a.sessions
      .slice()
      .reverse()
      .map((s) => s.id),
  };
}

/** Texto da faixa ("09h – 12h"), usado nos testes e na tela. */
export const slotLabel = (from: number) => `${pad(from)}h – ${pad(from + 3)}h`;

const typesOf = (a: Analysis): Array<number | null> =>
  uniq([...a.sessions, ...a.plan, ...a.done].map((o) => o.typeId));

const typeSeconds = (a: Analysis, type: number | null) =>
  sumSeconds(a.sessions.filter((s) => s.typeId === type));

/** `distribution(A, B, 'type')`: o tempo por tipo de atividade, do maior para o menor. */
export function typeShares(ledger: Ledger, a: Analysis): TypeShareResponse[] {
  return typesOf(a)
    .sort((x, y) => typeSeconds(a, y) - typeSeconds(a, x))
    .map((id) => ({
      typeId: id,
      name: ledger.typeName(id),
      color: ledger.typeColor(id),
      seconds: typeSeconds(a, id),
      share: a.seconds ? pct(typeSeconds(a, id), a.seconds) : null,
    }));
}

/** Detalhe de um tipo (o diálogo de `distribution`): tempo anterior, concluídas e quests. */
export function typeDetail(
  ledger: Ledger,
  a: Analysis,
  b: Analysis,
  type: number | null,
): TypeDetailResponse {
  const done = a.done.filter((q) => q.typeId === type);
  const sessions: SessionData[] = a.sessions.filter((s) => s.typeId === type);
  return {
    typeId: type,
    name: ledger.typeName(type),
    previousSeconds: typeSeconds(b, type),
    completed: done.length,
    sessions: sessions.filter((s) => !s.manual).length,
    items: contributions(ledger, done, sessions),
  };
}

// --- Diagnóstico ---

const firstPlanned = (q: QuestData) => q.moves.find((m) => m.from !== null)?.from ?? null;

/** "Tarefas adiadas": as reagendadas, das mais para as menos adiadas, com o primeiro planejamento. */
export function deferredTasks(ledger: Ledger, a: Analysis): EvidenceItemResponse[] {
  return a.deferred
    .slice()
    .sort((x, y) => deferrals(y).length - deferrals(x).length)
    .map((q) =>
      item(
        ledger,
        q,
        `${q.priority ? '★ ' : ''}${deferrals(q).length} vezes · desde ${fmt(firstPlanned(q))}`,
      ),
    );
}

/** "Reflexões": do dia mais recente ao mais antigo; com filtros, só dias em que algo filtrado foi planejado. */
export function reflections(
  ledger: Ledger,
  a: Analysis,
  filters: Filters,
): ReflectionEntryResponse[] {
  return a.days
    .slice()
    .reverse()
    .flatMap((day) => {
      const review = ledger.data.reviews.find((r) => r.day === day);
      if (!review) return [];
      if (hasFilters(filters) && !a.plan.some((q) => ledger.planned(q, day))) return [];
      return [
        {
          day,
          rating: review.rating,
          wentWell: review.wentWell,
          hindered: review.hindered,
          changeTomorrow: review.changeTomorrow,
        },
      ];
    });
}
