import {
  dayDurationSeconds,
  dur,
  FOCUS_MODE_NAMES,
  runElapsed,
  type RunClock,
} from '@aether/domain';
import type { ActiveRun } from './api';

export const MODE_NAMES = FOCUS_MODE_NAMES;

/** Faixa "Foco" do resumo do dia: minutos inteiros (`1h37min`), como `dayDuration` da V8. */
export function dayDuration(seconds: number): string {
  if (seconds === 0) return '0s';
  return dur(dayDurationSeconds(seconds)).replace('h ', 'h');
}

export function runClockOf(run: ActiveRun): RunClock {
  return {
    offsetSec: run.offsetSec,
    spentMs: run.spentMs,
    resumedAt: run.resumedAt ? Date.parse(run.resumedAt) : null,
    pausedMs: run.pausedMs,
    pausedAt: run.pausedAt ? Date.parse(run.pausedAt) : null,
  };
}

/** Segundos contados na sessão até `now` (relógio do servidor). */
export function elapsedOf(run: ActiveRun | null, now: number): number {
  return run ? runElapsed(runClockOf(run), now) : 0;
}

/** Nome da quest; B19: quest inexistente não derruba a tela. */
export function questName(title: string | null | undefined): string {
  return title ?? 'Quest removida';
}
