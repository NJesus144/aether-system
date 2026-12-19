import { AchievementResponse } from '../../progress/dto/achievement.response.js';

/** Uma conquista na coleção. Segredo não obtido vem sem `achievement` (só o espaço reservado). */
export class CollectionItemResponse {
  /** Índice no catálogo (0–35). */
  index: number;
  group: number;
  /** Segredo ainda não obtido: sem nome, condição nem raridade. */
  hidden: boolean;
  /** A conquista libera um título (a aba Títulos mostra "Título secreto" no lugar). */
  hasTitle: boolean;
  achievement: AchievementResponse | null;
}

export class CollectionGroupResponse {
  group: number;
  name: string;
  total: number;
  won: number;
  items: CollectionItemResponse[];
}

export class AchievementCollectionResponse {
  won: number;
  total: number;
  groups: CollectionGroupResponse[];
}
