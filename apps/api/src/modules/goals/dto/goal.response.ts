export class GoalResponse {
  id: number;
  categoryId: number;
  categoryName: string;
  /** Meta por semana, em minutos. */
  minutes: number;
  /** Primeiro dia da semana em que a meta começa. */
  startWeek: string;
  repeat: boolean;
  /** Semana a partir da qual a meta deixa de valer; nulo = sem fim. */
  endWeek: string | null;
  /** `active` vale na semana atual, `scheduled` começa depois, `inactive` já terminou. */
  status: 'active' | 'scheduled' | 'inactive';
  /** Semana (primeiro dia) a que `seconds` e `percent` se referem. */
  week: string;
  /** A meta vale nessa semana. */
  activeInWeek: boolean;
  /** Tempo de foco da categoria na semana, em segundos. */
  seconds: number;
  percent: number;
  met: boolean;
}

export class GoalWeekResponse {
  week: string;
  seconds: number;
  percent: number;
  met: boolean;
}

export class GoalVersionResponse {
  id: number;
  minutes: number;
  startWeek: string;
  endWeek: string | null;
  repeat: boolean;
  status: 'active' | 'scheduled' | 'inactive';
  /** É a meta cujo histórico está aberto. */
  current: boolean;
}

export class GoalHistoryResponse {
  goal: GoalResponse;
  /** Semanas em que a meta foi atingida. */
  hits: number;
  /** Semana a semana, da mais recente para a mais antiga, avaliadas pela meta que valia. */
  weeks: GoalWeekResponse[];
  /** Todas as versões da meta desta categoria (editar encerra uma e cria outra). */
  versions: GoalVersionResponse[];
}
