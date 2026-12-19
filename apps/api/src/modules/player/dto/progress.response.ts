export class NextRankResponse {
  /** Letra do próximo Rank. */
  name: string;
  /** Nível em que o Rank começa. */
  level: number;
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
}
