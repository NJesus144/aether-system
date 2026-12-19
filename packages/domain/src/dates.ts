/**
 * Datas de calendário como texto `YYYY-MM-DD` (o "dia" do jogador).
 *
 * As contas usam o meio-dia UTC do dia, então nunca dependem do fuso da máquina.
 * O "hoje" entra por parâmetro: `todayIn(fuso, agora)`.
 */

const DAY_MS = 86_400_000;

/** Instante ao meio-dia UTC do dia (só para contas internas). */
function noon(day: string): Date {
  return new Date(`${day}T12:00:00Z`);
}

/** Soma `n` dias (negativo volta). */
export function add(day: string, n: number): string {
  return new Date(noon(day).getTime() + DAY_MS * n).toISOString().slice(0, 10);
}

/** Dia da semana: 0 = domingo … 6 = sábado. */
export function dow(day: string): number {
  return noon(day).getUTCDay();
}

/** Quantidade de dias de `a` até `b`, contando os dois (mesmo dia → 1). */
export function span(a: string, b: string): number {
  return Math.round((noon(b).getTime() - noon(a).getTime()) / DAY_MS) + 1;
}

/** Todos os dias de `a` até `b`, inclusive. Vazio se `b` vem antes de `a`. */
export function range(a: string, b: string): string[] {
  return Array.from({ length: Math.max(0, span(a, b)) }, (_, i) => add(a, i));
}

/** Primeiro dia da semana que contém `day`, com a semana começando em `weekStartDay` (0 = domingo). */
export function weekStart(day: string, weekStartDay: number): string {
  return add(day, -((dow(day) - weekStartDay + 7) % 7));
}

/** Data `YYYY-MM-DD` válida (ano 20xx, como na V8). */
export function isValidDate(value: string): boolean {
  return (
    /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(value) &&
    Number.isFinite(noon(value).getTime()) &&
    add(value, 0) === value
  );
}

/** Dia local (`YYYY-MM-DD`) no fuso `timeZone` no instante `now`. */
export function todayIn(timeZone: string, now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
