/**
 * Período, filtros e aba do Dashboard na URL da página (`?periodo=mes&cat=3&prioridades=1`), para
 * o link e o botão voltar do navegador valerem. Os padrões ficam fora da URL.
 */
import { isValidDate, span } from '@aether/domain';
import type { DashboardQuery } from './api';

export const PERIODS = [
  { key: 'week', slug: 'semana', label: 'Semana atual' },
  { key: 'lastWeek', slug: 'semana-anterior', label: 'Semana anterior' },
  { key: 'month', slug: 'mes', label: 'Mês atual' },
  { key: 'lastMonth', slug: 'mes-anterior', label: 'Mês anterior' },
  { key: 'custom', slug: 'personalizado', label: 'Personalizado' },
] as const;

export type PeriodKey = (typeof PERIODS)[number]['key'];

export const TABS = [
  { slug: 'visao-geral', label: 'Visão geral' },
  { slug: 'execucao', label: 'Execução' },
  { slug: 'diagnostico', label: 'Diagnóstico' },
] as const;

export interface DashboardParams {
  period: PeriodKey;
  /** Só no período personalizado. */
  start: string | null;
  end: string | null;
  /** Comparar os mesmos dias decorridos. */
  match: boolean;
  /** `none` = não categorizado; nulo = todas. */
  category: string | null;
  type: number | null;
  priority: boolean;
  delivery: boolean;
  tab: number;
}

export const DEFAULT_PARAMS: DashboardParams = {
  period: 'week',
  start: null,
  end: null,
  match: true,
  category: null,
  type: null,
  priority: false,
  delivery: false,
  tab: 0,
};

type Reader = { get(name: string): string | null };

export function parseParams(search: Reader): DashboardParams {
  const period = PERIODS.find((p) => p.slug === search.get('periodo'))?.key ?? 'week';
  const start = search.get('de');
  const end = search.get('ate');
  const category = search.get('cat');
  const type = Number(search.get('tipo'));
  return {
    period,
    start: period === 'custom' && start && isValidDate(start) ? start : null,
    end: period === 'custom' && end && isValidDate(end) ? end : null,
    match: search.get('mesmos') !== '0',
    category: category && /^(none|[1-9]\d{0,9})$/.test(category) ? category : null,
    type: Number.isInteger(type) && type > 0 ? type : null,
    priority: search.get('prioridades') === '1',
    delivery: search.get('entregas') === '1',
    tab: Math.max(
      0,
      TABS.findIndex((t) => t.slug === search.get('aba')),
    ),
  };
}

/** Texto da URL (`?a=b&c=d`, ou vazio quando tudo é padrão). */
export function toSearch(params: DashboardParams): string {
  const search = new URLSearchParams();
  const period = PERIODS.find((p) => p.key === params.period);
  if (period && params.period !== 'week') search.set('periodo', period.slug);
  if (params.period === 'custom') {
    if (params.start) search.set('de', params.start);
    if (params.end) search.set('ate', params.end);
  }
  if (!params.match) search.set('mesmos', '0');
  if (params.category) search.set('cat', params.category);
  if (params.type !== null) search.set('tipo', String(params.type));
  if (params.priority) search.set('prioridades', '1');
  if (params.delivery) search.set('entregas', '1');
  if (params.tab > 0) search.set('aba', TABS[params.tab].slug);
  const text = search.toString();
  return text ? `?${text}` : '';
}

/** Consulta da API (só o que difere do padrão). */
export function toQuery(params: DashboardParams): DashboardQuery {
  return {
    period: params.period,
    ...(params.period === 'custom' && params.start && params.end
      ? { start: params.start, end: params.end }
      : {}),
    ...(params.match ? {} : { match: false }),
    ...(params.category ? { category: params.category } : {}),
    ...(params.type !== null ? { type: params.type } : {}),
    ...(params.priority ? { priority: true } : {}),
    ...(params.delivery ? { delivery: true } : {}),
  };
}

export const DEFAULT_FILTERS = {
  category: null,
  type: null,
  priority: false,
  delivery: false,
} satisfies Partial<DashboardParams>;

export const PERIOD_LIMIT_MESSAGE = 'O período personalizado vai de 1 a 366 dias.';
export const PERIOD_INVALID_MESSAGE =
  'Informe datas válidas, com o início antes do fim e terminando até hoje.';

/** Mensagem de erro do período personalizado, ou nulo se vale (mesma regra da API). */
export function customProblem(start: string, end: string, today: string): string | null {
  if (!isValidDate(start) || !isValidDate(end) || start > end || end > today) {
    return PERIOD_INVALID_MESSAGE;
  }
  return span(start, end) > 366 ? PERIOD_LIMIT_MESSAGE : null;
}
