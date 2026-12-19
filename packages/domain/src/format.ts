/** Formatação de datas, tempos e percentuais (como na V8, com a correção B18 em `dur`). */

/** `dd/mm`, ou `dd/mm/aaaa` com `withYear`. Sem data → "Sem data". */
export function fmt(day: string | null | undefined, withYear = false): string {
  if (!day) return 'Sem data';
  return day
    .slice(0, 10)
    .split('-')
    .slice(withYear ? 0 : 1)
    .reverse()
    .join('/');
}

/** Dois dígitos. */
export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Relógio: `mm:ss`, ou `h:mm:ss` a partir de uma hora. */
export function clock(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  return [hours || '', pad(Math.floor((seconds % 3600) / 60)), pad(seconds % 60)]
    .filter(Boolean)
    .join(':');
}

/**
 * Duração em segundos: `1h 5min 3s`, sem espaços sobrando (B18).
 * Abaixo de um minuto mostra só os segundos; zero vira "0min"; negativos levam `−`.
 */
export function dur(seconds: number): string {
  if (seconds < 0) return `−${dur(-seconds)}`;
  if (seconds === 0) return '0min';
  if (seconds < 60) return `${seconds}s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const rest = seconds % 60;
  return [hours ? `${hours}h` : '', minutes ? `${minutes}min` : '', rest ? `${rest}s` : '']
    .filter(Boolean)
    .join(' ');
}

/** Percentual inteiro de `a` em `b` (0 se `b` é zero). */
export function pct(a: number, b: number): number {
  return b ? Math.round((100 * a) / b) : 0;
}

/** Percentual com `%`, ou "—" se `b` é zero. */
export function rate(a: number, b: number): string {
  return b ? `${pct(a, b)}%` : '—';
}
