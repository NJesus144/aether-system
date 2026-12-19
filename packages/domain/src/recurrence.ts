import { dow, range } from './dates.js';

export type Frequency = 'daily' | 'workdays' | 'weekly' | 'days';

export interface SeriesRule {
  freq: Frequency;
  /** Primeira ocorrência. */
  first: string;
  /** A série termina antes deste dia (exclusivo); nulo = sem fim. */
  until: string | null;
  /** Ocorrências puladas. */
  skip: readonly string[];
  /** Dias da semana (0 = domingo) quando `freq` é `days`. */
  days: readonly number[];
}

/** A série tem ocorrência em `day`? */
export function occursOn(series: SeriesRule, day: string): boolean {
  if (day < series.first) return false;
  if (series.until && day >= series.until) return false;
  if (series.skip.includes(day)) return false;
  const weekday = dow(day);
  switch (series.freq) {
    case 'daily':
      return true;
    case 'workdays':
      return weekday !== 0 && weekday !== 6;
    case 'weekly':
      return weekday === dow(series.first);
    case 'days':
      return series.days.includes(weekday);
  }
}

/** Dias com ocorrência de `from` até `to`, inclusive. */
export function occurrencesBetween(series: SeriesRule, from: string, to: string): string[] {
  return range(from, to).filter((day) => occursOn(series, day));
}
