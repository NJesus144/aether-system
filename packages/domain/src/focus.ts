/**
 * Regras do cronômetro de foco (como `focus.js` da V8), sem framework: usadas pela API e pela web.
 * O tempo é sempre calculado pela diferença de marcas de tempo, nunca contando ticks.
 */

/** Durações em minutos que o jogador configura (Configurações → Foco). */
export interface FocusPrefs {
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  longBreakEvery: number;
}

/** 0 Clássico, 1 Deep Work, 2 Imersão, 3 Personalizado, 4 Cronômetro livre. */
export const FOCUS_MODE_COUNT = 5;
export const FREE_MODE = 4;

/** Limite do foco em segundos (0 = cronômetro livre, sem limite). */
export function focusLimit(mode: number, prefs: Pick<FocusPrefs, 'focusMin'>): number {
  return [1500, 3000, 5400, prefs.focusMin * 60, 0][mode] ?? 0;
}

/**
 * O próximo intervalo é a pausa longa? Depois de `longBreakEvery` ciclos completos.
 * (B11: o ciclo zera depois da pausa longa e na virada do dia.)
 */
export function isLongBreak(cycle: number, prefs: Pick<FocusPrefs, 'longBreakEvery'>): boolean {
  return cycle > 0 && prefs.longBreakEvery > 0 && cycle % prefs.longBreakEvery === 0;
}

/** Limite do intervalo em segundos (0 = intervalo manual, no cronômetro livre). */
export function breakLimit(mode: number, cycle: number, prefs: FocusPrefs): number {
  if (mode === FREE_MODE) return 0;
  if (isLongBreak(cycle, prefs)) return prefs.longBreakMin * 60;
  return ([5, 10, 15, prefs.shortBreakMin][mode] ?? 5) * 60;
}

/** Texto do modo no seletor ("25 + 5 min", "Sem limite"). */
export function modeHint(mode: number, prefs: FocusPrefs): string {
  return (
    ['25 + 5 min', '50 + 10 min', '90 + 15 min', `${prefs.focusMin} + ${prefs.shortBreakMin} min`][
      mode
    ] ?? 'Sem limite'
  );
}

/** Estado do relógio de uma sessão em curso (marcas de tempo em ms desde a época). */
export interface RunClock {
  /** Tempo já gravado em partes anteriores (troca de quest, virada do dia), em segundos. */
  offsetSec: number;
  /** Tempo contado até `resumedAt`, em ms. */
  spentMs: number;
  /** Desde quando está contando; nulo = pausada. */
  resumedAt: number | null;
  pausedMs: number;
  /** Desde quando está pausada; nulo = contando. */
  pausedAt: number | null;
}

/** Tempo da parte atual (sem as anteriores), em ms. */
export function partMs(run: RunClock, now: number): number {
  return run.spentMs + (run.resumedAt === null ? 0 : Math.max(0, now - run.resumedAt));
}

/** Tempo total contado na tela, em segundos (partes anteriores + parte atual). */
export function runElapsed(run: RunClock, now: number): number {
  return run.offsetSec + Math.floor(partMs(run, now) / 1000);
}

/** Tempo pausado da parte atual, em segundos. */
export function runPaused(run: RunClock, now: number): number {
  return Math.floor(
    (run.pausedMs + (run.pausedAt === null ? 0 : Math.max(0, now - run.pausedAt))) / 1000,
  );
}

export const DAY_SECONDS = 86_400;

/** Intervalo ocupado no dia: [início, fim) em segundos desde 00:00. */
export type Block = readonly [start: number, end: number];

/** Duas faixas se sobrepõem? (B14) */
export function overlaps(blocks: readonly Block[], start: number, length: number): boolean {
  return blocks.some(([a, b]) => a < start + length && b > start);
}

/**
 * Primeiro horário livre a partir de `start` para uma sessão de `length` segundos, empurrando
 * a sessão para depois de cada bloco que ela tocaria (usa o maior fim: B14).
 * Devolve -1 se não couber no dia.
 */
export function firstFree(blocks: readonly Block[], start: number, length: number): number {
  let at = start;
  for (const [a, b] of [...blocks].sort((x, y) => x[0] - y[0])) {
    if (at < b && at + length > a) at = Math.max(at, b);
  }
  return at + length > DAY_SECONDS || overlaps(blocks, at, length) ? -1 : at;
}

/** Como a V8 encaixa uma sessão do cronômetro: no horário real, senão no primeiro livre do dia. */
export function freeSlot(blocks: readonly Block[], start: number, length: number): number {
  const slot = firstFree(blocks, start, length);
  return slot < 0 ? firstFree(blocks, 0, length) : slot;
}

/** Sessão manual sem início: a partir das 07:00. */
export const MANUAL_DEFAULT_START = 7 * 3600;

/** Duração em dias da faixa "Foco" do resumo: minutos inteiros a partir de 1 min (como a V8). */
export function dayDurationSeconds(seconds: number): number {
  return seconds >= 60 ? Math.floor(seconds / 60) * 60 : seconds;
}
