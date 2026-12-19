export class DaySummaryResponse {
  /** Dia (`YYYY-MM-DD`); nulo = sem data. */
  day: string | null;
  /** Segundos de foco do dia (a etapa de foco preenche). */
  focusSeconds: number;
  /** Quests do dia, sem contar as canceladas. */
  questsTotal: number;
  questsDone: number;
  /** Prioridades: as originais do plano fixado, ou as vigentes se o plano ainda não existe. */
  prioritiesTotal: number;
  prioritiesDone: number;
  /** Prioridades do plano fixado (0 se o plano não existe ou foi fixado sem prioridades). */
  originalPriorities: number;
  /** O plano do dia já foi fixado (houve atividade). */
  planLocked: boolean;
  /** XP do dia. */
  xp: number;
  /** Soma das estimativas, em minutos. */
  plannedMin: number;
  /** Tempo disponível, em minutos (0 = não informado). */
  availableMin: number;
  /** Quests sem estimativa. */
  missingEstimate: number;
  rest: boolean;
  dailyGoalMin: number;
  /** Falta definir uma prioridade ou meta de foco para o dia contar. */
  needsPlan: boolean;
}
