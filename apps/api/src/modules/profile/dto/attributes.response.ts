/** Quest concluída que rendeu um ponto de atributo. */
export class AttributeGainResponse {
  id: number;
  title: string;
  /** Dia da conclusão (`YYYY-MM-DD`). */
  doneOn: string;
  categoryName: string | null;
  /** STR, INT ou FE. */
  attributeKey: string;
}

export class AttributeDayResponse {
  day: string;
  points: number;
  /** Dia depois de hoje: a barra fica apagada. */
  future: boolean;
}

export class AttributeSummaryResponse {
  /** STR, INT ou FE. */
  key: string;
  label: string;
  name: string;
  description: string;
  color: string;
  /** Pontos acumulados. */
  points: number;
  /** Pontos ganhos na semana atual. */
  weekPoints: number;
  /** Os sete dias da semana atual. */
  daily: AttributeDayResponse[];
}

export class ProfileAttributesResponse {
  /** Primeiro dia da semana atual. */
  weekStart: string;
  attributes: AttributeSummaryResponse[];
  /** Últimos ganhos (até 6), do mais recente ao mais antigo. */
  recent: AttributeGainResponse[];
}
