import type { PeriodKey } from '../dashboard-periods.js';
import { FocusSessionResponse } from '../../focus/dto/focus-session.response.js';

export class DashboardRangeResponse {
  start: string;
  end: string;
  /** Período de comparação. */
  compareStart: string;
  compareEnd: string;
}

export class DashboardFiltersResponse {
  /** `none` = não categorizado; nulo = todas. */
  category: string | null;
  type: number | null;
  priority: boolean;
  delivery: boolean;
}

export class IndicatorResponse {
  /** focus, done, completion, priorities, activeDays, deliveries ou deferred. */
  key: string;
  /** Segundos (Foco), percentual (taxas) ou contagem; nulo = sem dados ("—"). */
  value: number | null;
  /** Mesmo valor no período de comparação. */
  previous: number | null;
}

export class CalendarDayResponse {
  day: string;
  /** Tempo de foco do dia (segundos). */
  seconds: number;
  /** 0 sem atividade, 1 até 1h, 2 até 2h, 3 até 4h, 4 até 6h, 5 mais de 6h. */
  level: number;
  /** Descanso planejado. */
  rest: boolean;
  /** Depois de hoje: aparece só o número. */
  future: boolean;
}

export class ConsistencyResponse {
  /** Dias com conclusão ou foco. */
  activeDays: number;
  /** Dias cumpridos (prioridade concluída ou meta diária de foco atingida). */
  metDays: number;
  restDays: number;
  /** Dias sem atividade fora de descansos. */
  idleDays: number;
  /** Média de foco por dia ativo (segundos); nulo sem dias ativos. */
  averageSeconds: number | null;
  /** Percentual de dias planejados com atividade; nulo sem dias planejados. */
  plannedActiveRate: number | null;
  /** Foco por dia da semana (0 = domingo), em segundos. */
  weekdaySeconds: number[];
}

export class CalendarResponse {
  days: CalendarDayResponse[];
  /** Células vazias antes do primeiro dia, conforme o início da semana. */
  blanks: number;
  /** Dias da semana (0 = domingo) na ordem das colunas. */
  weekdays: number[];
  consistency: ConsistencyResponse;
}

export class CategoryShareResponse {
  /** Nulo = não categorizado. */
  categoryId: number | null;
  name: string;
  color: string;
  seconds: number;
  /** Participação no tempo do período (%); nulo sem tempo registrado. */
  share: number | null;
}

export class GoalBarResponse {
  id: number;
  categoryId: number;
  name: string;
  color: string;
  seconds: number;
  /** Meta da semana em minutos. */
  minutes: number;
}

export class GoalsViewResponse {
  /** Primeiro dia da semana mostrada (a do fim do período). */
  week: string;
  items: GoalBarResponse[];
}

export class InsightResponse {
  /** Chave estável, usada para pedir as evidências. */
  key: string;
  title: string;
}

export class InsightsResponse {
  positive: InsightResponse[];
  attention: InsightResponse[];
  /** Sugestão do primeiro ponto de atenção. */
  suggestion: string | null;
}

export class OverviewResponse {
  period: PeriodKey;
  match: boolean;
  /** Hoje, no fuso do jogador. */
  today: string;
  weekStart: number;
  range: DashboardRangeResponse;
  filters: DashboardFiltersResponse;
  /** Nada no período (nem plano, tempo, conclusão ou impedimento). */
  empty: boolean;
  indicators: IndicatorResponse[];
  calendar: CalendarResponse;
  categories: CategoryShareResponse[];
  goals: GoalsViewResponse;
  insights: InsightsResponse;
}

export class EvidenceLineResponse {
  label: string;
  value: string;
}

export class EvidenceItemResponse {
  /** Nulo para quest removida (não abre detalhes). */
  id: number | null;
  title: string;
  note: string;
}

export class EvidenceGroupResponse {
  title: string;
  lines: EvidenceLineResponse[];
  items: EvidenceItemResponse[];
}

/** Dados que sustentam um insight, um dia ou uma categoria: avisos, linhas, quests e grupos. */
export class EvidenceResponse {
  title: string;
  notes: string[];
  lines: EvidenceLineResponse[];
  items: EvidenceItemResponse[];
  groups: EvidenceGroupResponse[];
  hint: string | null;
}

export class DayQuestResponse {
  id: number;
  title: string;
  status: string;
}

export class DayCategoryTimeResponse {
  categoryId: number | null;
  name: string;
  seconds: number;
}

export class DayReflectionResponse {
  rating: number | null;
  wentWell: string;
  hindered: string;
  changeTomorrow: string;
}

export class DayDetailResponse {
  day: string;
  focusSeconds: number;
  planned: number;
  completed: number;
  deferred: number;
  xp: number;
  quests: DayQuestResponse[];
  focusByCategory: DayCategoryTimeResponse[];
  sessions: FocusSessionResponse[];
  obstacles: EvidenceResponse;
  reflection: DayReflectionResponse | null;
}

export class CategoryDetailResponse {
  categoryId: number | null;
  name: string;
  previousSeconds: number;
  completed: number;
  sessions: number;
  /** Meta da semana (a do fim do período), se houver. */
  goal: { seconds: number; minutes: number } | null;
  items: EvidenceItemResponse[];
}
