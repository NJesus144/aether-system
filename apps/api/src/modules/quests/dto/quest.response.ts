export class RecurrenceResponse {
  frequency: string;
  weekdays: number[];
}

export class QuestResponse {
  id: number;
  title: string;
  description: string;
  reference: string;
  /** Dia (`YYYY-MM-DD`); nulo = sem data. */
  date: string | null;
  estimateMin: number | null;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  typeId: number | null;
  typeName: string | null;
  priority: boolean;
  delivery: boolean;
  /** Escolha do jogador: auto, STR, INT, FE ou none. */
  attribute: string;
  /** Atributo que a quest rende (STR, INT ou FE); nulo = só XP. */
  attributeKey: string | null;
  doneOn: string | null;
  doneAt: Date | null;
  cancelled: boolean;
  /** pending, in_progress, done ou cancelled. */
  status: string;
  /** XP recebido (concluída) ou previsto. */
  xp: number;
  /** XP base congelada pela primeira atividade; nulo = ainda calculada pela estimativa. */
  xpBase: number | null;
  position: number;
  createdOn: string;
  recurring: boolean;
  /** Série da ocorrência; nulo = quest avulsa. */
  seriesId: number | null;
  /** Dia original da ocorrência na série. */
  occasion: string | null;
  recurrence: RecurrenceResponse | null;
  /** Adiamentos de verdade (reagendamentos para data posterior). */
  deferrals: number;
  /** Tempo de foco registrado, em segundos (a etapa de foco preenche). */
  focusSeconds: number;
  /** Verdadeiro quando a prioridade foi retirada por esta operação (dia cheio ou sem data). */
  priorityDropped: boolean;
}

export class QuestMoveResponse {
  id: number;
  from: string | null;
  to: string | null;
  /** Dia em que a operação aconteceu. */
  on: string;
  estimateMin: number | null;
  priority: boolean;
  reasonName: string | null;
  note: string;
  /** reschedule ou completion. */
  kind: string;
}

export class QuestDetailResponse extends QuestResponse {
  moves: QuestMoveResponse[];
  /** Há tempo registrado ou movimentos: a exclusão pede confirmação. */
  hasHistory: boolean;
}
