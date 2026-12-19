/** Indicadores do Dashboard (`names`, `value` e `delta` de `dashboard.js` da V8): rótulos e texto. */
import { dur } from './format.js';

/** Os sete indicadores da faixa, na ordem da V8. */
export const INDICATORS = [
  'focus',
  'done',
  'completion',
  'priorities',
  'activeDays',
  'deliveries',
  'deferred',
] as const;

export type IndicatorKey = (typeof INDICATORS)[number];

export const INDICATOR_LABELS: Record<IndicatorKey, string> = {
  focus: 'Foco',
  done: 'Concluídas',
  completion: 'Conclusão',
  priorities: 'Prioridades',
  activeDays: 'Dias ativos',
  deliveries: 'Entregas',
  deferred: 'Adiadas',
};

const RATES: readonly IndicatorKey[] = ['completion', 'priorities'];
const RELATIVE: readonly IndicatorKey[] = ['focus', 'done', 'deferred'];

/** Valor do indicador: tempo em duração, taxas com `%`; sem dados (nulo) vira "—", nunca 0%. */
export function indicatorValue(value: number | null, key: IndicatorKey): string {
  if (value === null) return '—';
  if (key === 'focus') return dur(value);
  return `${value}${RATES.includes(key) ? '%' : ''}`;
}

/**
 * Variação em relação ao período anterior (`delta` da V8): taxas em pontos percentuais, Foco,
 * Concluídas e Adiadas em % (relativa, quando há valor anterior) e os demais na diferença simples.
 * Sem um dos dois valores, "—".
 */
export function indicatorDelta(
  current: number | null,
  previous: number | null,
  key: IndicatorKey,
): string {
  if (current === null || previous === null) return '—';
  const points = RATES.includes(key);
  const relative = RELATIVE.includes(key) && previous !== 0;
  const diff = relative ? Math.round((100 * (current - previous)) / previous) : current - previous;
  const sign = diff > 0 ? '+' : '';
  const body = key === 'focus' && previous === 0 ? dur(diff) : String(diff);
  return `${sign}${body}${points ? ' p.p.' : relative ? '%' : ''}`;
}

/** "variação · ant. valor anterior", a linha de baixo de cada indicador. */
export function indicatorNote(
  current: number | null,
  previous: number | null,
  key: IndicatorKey,
): string {
  return `${indicatorDelta(current, previous, key)} · ant. ${indicatorValue(previous, key)}`;
}
