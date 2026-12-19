import { AttributeTotalsResponse, NextRankResponse } from '../../player/dto/progress.response.js';
import { AchievementResponse } from '../../progress/dto/achievement.response.js';

/** Totais históricos do Resumo: não dependem dos filtros do Dashboard. */
export class ProfileTotalsResponse {
  /** Tempo de foco registrado, em segundos. */
  focusSeconds: number;
  /** Quests concluídas. */
  quests: number;
  /** Quests concluídas que são prioridade. */
  priorities: number;
  deliveries: number;
  /** Dias com alguma conclusão ou sessão. */
  activeDays: number;
  consistentWeeks: number;
  /** Conquistas obtidas. */
  achievements: number;
  /** Conquistas do catálogo (36). */
  achievementsTotal: number;
}

/** Identidade, totais e as listas curtas do Resumo. */
export class ProfileResponse {
  name: string;
  /** Dia em que o jogador começou (`YYYY-MM-DD`). */
  since: string;
  /** Índice da conquista do título equipado; nulo = nenhum. */
  equippedTitle: number | null;
  /** Texto do título equipado; nulo = nenhum. */
  title: string | null;
  frame: number;
  nameEffect: boolean;
  totalXp: number;
  level: number;
  /** XP dentro do nível atual. */
  levelXp: number;
  xpPerLevel: number;
  /** XP que falta para o próximo nível. */
  xpToNextLevel: number;
  /** Índice do Rank (0 = E). */
  rank: number;
  rankName: string;
  rankClass: string;
  /** Nulo no Rank máximo (SSS). */
  nextRank: NextRankResponse | null;
  totals: ProfileTotalsResponse;
  attributes: AttributeTotalsResponse;
  /** As 3 conquistas públicas não obtidas mais próximas. */
  next: AchievementResponse[];
  /** As 3 últimas obtidas, da mais recente para a mais antiga. */
  recent: AchievementResponse[];
}
