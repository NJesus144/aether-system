/** Regras das metas semanais de foco (`activeGoals`, `goalTime` e a checagem de períodos da V8). */

export interface GoalWindow {
  /** Primeiro dia da semana em que a meta começa. */
  startWeek: string;
  /** Semana a partir da qual a meta deixa de valer (exclusiva); nula = sem fim. */
  endWeek: string | null;
  /** Vale toda semana a partir do início; falso = só a semana de início. */
  repeat: boolean;
}

/** A meta vale na semana `week` (primeiro dia da semana)? */
export function goalActiveIn(goal: GoalWindow, week: string): boolean {
  return (
    goal.startWeek <= week &&
    (!goal.endWeek || goal.endWeek > week) &&
    (goal.repeat || goal.startWeek === week)
  );
}

/** Meta encerrada antes de começar (início = fim): nunca valeu em semana nenhuma. */
export function goalIsDead(goal: GoalWindow): boolean {
  return !!goal.endWeek && goal.endWeek <= goal.startWeek;
}

/**
 * Uma meta nova de `start` (e `repeat`) colide com `existing` da mesma categoria? Metas mortas
 * não contam. Mesma conta da V8 (`goalEdit`).
 */
export function goalsOverlap(
  existing: GoalWindow,
  next: { startWeek: string; repeat: boolean },
): boolean {
  return (
    !goalIsDead(existing) &&
    (existing.endWeek ?? '9999') > next.startWeek &&
    (next.repeat || existing.startWeek <= next.startWeek) &&
    (existing.repeat || existing.startWeek >= next.startWeek)
  );
}

/** Tempo (segundos) de foco da categoria na semana que começa em `week` (7 dias). */
export function goalSeconds(
  sessions: ReadonlyArray<{ day: string; seconds: number; category: string | number | null }>,
  category: string | number,
  week: string,
  lastDay: string,
): number {
  return sessions
    .filter((s) => s.category === category && s.day >= week && s.day <= lastDay)
    .reduce((n, s) => n + s.seconds, 0);
}
