import { AchievementResponse } from '../../progress/dto/achievement.response.js';

export class NextRankResponse {
  /** Letra do próximo Rank. */
  name: string;
  /** Nível em que o Rank começa. */
  level: number;
}

/** Pontos de atributo: um por quest concluída com o atributo (regra 10). */
export class AttributeTotalsResponse {
  STR: number;
  INT: number;
  FE: number;
}

export class ProgressResponse {
  totalXp: number;
  level: number;
  /** XP dentro do nível atual. */
  levelXp: number;
  xpPerLevel: number;
  /** XP que falta para o próximo nível. */
  xpToNextLevel: number;
  /** Índice do Rank (0 = E). */
  rank: number;
  /** Letra do Rank. */
  rankName: string;
  rankClass: string;
  nextRank: NextRankResponse | null;
  xpToday: number;
  highestLevel: number;
  highestRank: number;
  attributes: AttributeTotalsResponse;
  /** Conquistas obtidas, com o dia do desbloqueio (na ordem do catálogo). */
  achievements: AchievementResponse[];
  /** As 3 conquistas públicas não obtidas mais próximas. */
  next: AchievementResponse[];
  /** As 3 últimas obtidas, da mais recente para a mais antiga. */
  recent: AchievementResponse[];
}
