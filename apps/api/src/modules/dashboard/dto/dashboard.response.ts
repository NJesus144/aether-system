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

export class TypeDetailResponse {
  /** Nulo = sem tipo de atividade. */
  typeId: number | null;
  name: string;
  previousSeconds: number;
  completed: number;
  sessions: number;
  items: EvidenceItemResponse[];
}

// --- aba Execução ---

export class ChartDayResponse {
  day: string;
  /** Tempo previsto (estimativas do plano do dia), em segundos. */
  plannedSeconds: number;
  /** Tempo de foco do dia, em segundos. */
  actualSeconds: number;
}

export class ChartBinResponse {
  /** Primeiro dia da barra: o próprio dia (período de até 7 dias) ou o início da semana. */
  day: string;
  plannedSeconds: number;
  actualSeconds: number;
  /** Os dias da barra (para o detalhe da semana). */
  days: ChartDayResponse[];
}

export class PlannedActualResponse {
  /** Uma barra por dia (até 7 dias) ou por semana. */
  daily: boolean;
  plannedSeconds: number;
  actualSeconds: number;
  /** Realizado menos previsto. */
  differenceSeconds: number;
  /** Quests do plano sem estimativa. */
  withoutEstimate: number;
  /** Todas as quests com estimativa foram concluídas: ficar abaixo do previsto não é falha. */
  allEstimatedDone: boolean;
  bins: ChartBinResponse[];
  /** Desvios de estimativa (os mesmos de Diagnóstico). */
  errors: EvidenceResponse;
}

export class CompletionCategoryResponse {
  name: string;
  /** Percentual concluído; nulo sem quests. */
  rate: number | null;
}

export class CompletionResponse {
  planned: number;
  done: number;
  pending: number;
  cancelled: number;
  deferred: number;
  prioritiesDone: number;
  priorities: number;
  /** Conclusão geral (%); nulo sem quests no plano. */
  rate: number | null;
  byCategory: CompletionCategoryResponse[];
  quests: EvidenceItemResponse[];
}

export class DeliveryCategoryResponse {
  name: string;
  count: number;
  /** Da mais recente para a mais antiga: data e referência. */
  items: EvidenceItemResponse[];
}

export class DeliveriesResponse {
  done: number;
  previous: number;
  /** Tempo de foco nas quests de entrega (segundos). */
  seconds: number;
  categories: DeliveryCategoryResponse[];
}

export class FocusSlotResponse {
  /** Hora de início da faixa (0, 3, 6 ... 21); a faixa vai até `from + 3`. */
  from: number;
  count: number;
  seconds: number;
  /** Participação no tempo de sessões (%). */
  share: number;
}

export class ConcentrationResponse {
  /** Sessões de cronômetro (sem o tempo manual). */
  sessions: number;
  /** Duração média (segundos); nulo sem sessões. */
  averageSeconds: number | null;
  /** Foco médio por dia do período (segundos). */
  perDaySeconds: number;
  interrupted: number;
  pauses: number;
  /** Tempo registrado à mão, separado das sessões (segundos). */
  manualSeconds: number;
  slots: FocusSlotResponse[];
  /** Sessões e registros manuais, do mais recente para o mais antigo. */
  records: FocusSessionResponse[];
}

export class TypeShareResponse {
  /** Nulo = sem tipo de atividade. */
  typeId: number | null;
  name: string;
  color: string;
  seconds: number;
  share: number | null;
}

export class ExecutionResponse {
  chart: PlannedActualResponse;
  completion: CompletionResponse;
  deliveries: DeliveriesResponse;
  concentration: ConcentrationResponse;
  types: TypeShareResponse[];
}

// --- aba Diagnóstico ---

export class ReflectionEntryResponse {
  day: string;
  rating: number | null;
  wentWell: string;
  hindered: string;
  changeTomorrow: string;
}

export class DiagnosisInsightsResponse {
  /** Todos os pontos positivos e de atenção (a visão geral mostra só 3 de cada). */
  positive: InsightResponse[];
  attention: InsightResponse[];
  suggestion: string | null;
}

export class DiagnosisResponse {
  obstacles: EvidenceResponse;
  /** Reagendadas, as mais adiadas primeiro. */
  deferred: EvidenceItemResponse[];
  estimateErrors: EvidenceResponse;
  insights: DiagnosisInsightsResponse;
  /** Do dia mais recente para o mais antigo. */
  reflections: ReflectionEntryResponse[];
}
