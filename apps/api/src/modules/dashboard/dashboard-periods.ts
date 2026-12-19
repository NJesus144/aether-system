import { add, isValidDate, span, weekStart } from '@aether/domain';

/** 0 Semana atual, 1 Semana anterior, 2 Mês atual, 3 Mês anterior, 4 Personalizado. */
export const PERIOD_KEYS = ['week', 'lastWeek', 'month', 'lastMonth', 'custom'] as const;
export type PeriodKey = (typeof PERIOD_KEYS)[number];

export const MAX_CUSTOM_DAYS = 366;

export interface PeriodRequest {
  period: PeriodKey;
  /** Só no período personalizado. */
  start?: string;
  end?: string;
  /** Comparar os mesmos dias decorridos (padrão ligado). */
  match: boolean;
}

export interface PeriodBounds {
  start: string;
  end: string;
  compareStart: string;
  compareEnd: string;
}

export type PeriodProblem = 'invalid' | 'limit';

/** O período personalizado é válido? (porte da checagem de `setPeriod` da V8) */
export function customProblem(start: string, end: string, today: string): PeriodProblem | null {
  if (!isValidDate(start) || !isValidDate(end) || start > end || end > today) return 'invalid';
  return span(start, end) > MAX_CUSTOM_DAYS ? 'limit' : null;
}

const monthStart = (day: string) => `${day.slice(0, 8)}01`;

/**
 * Intervalo do período e da comparação (porte de `bounds` da V8).
 *
 * - Semana conforme `weekStartDay` (0 = domingo); mês é o mês do calendário.
 * - A comparação é o período anterior equivalente; nos períodos em curso com `match`, só os mesmos
 *   dias decorridos.
 * - B6: o fim da comparação nunca passa de `início do período − 1` (em 31/03, "Mês atual" compara
 *   01/02–28/02 e não invade março).
 */
export function periodBounds(
  request: PeriodRequest,
  today: string,
  weekStartDay: number,
): PeriodBounds {
  const week = weekStart(today, weekStartDay);
  const month = monthStart(today);
  const lastMonth = monthStart(add(month, -1));
  let start: string;
  let end: string;
  switch (request.period) {
    case 'week':
      [start, end] = [week, today];
      break;
    case 'lastWeek':
      [start, end] = [add(week, -7), add(week, -1)];
      break;
    case 'month':
      [start, end] = [month, today];
      break;
    case 'lastMonth':
      [start, end] = [lastMonth, add(month, -1)];
      break;
    default:
      [start, end] = [request.start ?? week, request.end ?? today];
  }

  const length = span(start, end);
  let compareStart: string;
  if (request.period === 'month' || request.period === 'lastMonth') {
    compareStart = monthStart(add(start, -1));
  } else if (request.period === 'week' || request.period === 'lastWeek') {
    compareStart = add(start, -7);
  } else {
    compareStart = add(start, -length);
  }
  const full = add(start, -1);
  const whole =
    request.period === 'custom' || request.period === 'lastWeek' || request.period === 'lastMonth';
  let compareEnd = whole || !request.match ? full : add(compareStart, length - 1);
  if (compareEnd > full) compareEnd = full;
  return { start, end, compareStart, compareEnd };
}
