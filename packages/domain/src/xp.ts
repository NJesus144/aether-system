import { RANK_LEVELS } from './tables.js';

/** XP por nível. */
export const XP_PER_LEVEL = 400;

/** XP base pela estimativa em minutos (sem estimativa → 20). */
export function xpBase(estimateMin: number | null | undefined): number {
  const m = estimateMin ?? 0;
  if (!m) return 20;
  if (m <= 15) return 10;
  if (m <= 30) return 20;
  if (m <= 60) return 40;
  if (m <= 90) return 60;
  if (m <= 120) return 80;
  return 100;
}

export interface XpQuestInput {
  /** Base congelada no primeiro foco, lançamento ou conclusão. Nula → calculada pela estimativa. */
  base: number | null;
  estimateMin?: number | null;
  priority: boolean;
  delivery: boolean;
}

/** XP de uma quest concluída: base + 10 se prioridade + 30 se entrega. */
export function xpQuest(quest: XpQuestInput): number {
  return (
    (quest.base ?? xpBase(quest.estimateMin)) +
    (quest.priority ? 10 : 0) +
    (quest.delivery ? 30 : 0)
  );
}

/** Nível pelo XP total: `1 + piso(xp / 400)`. */
export function levelOf(totalXp: number): number {
  return 1 + Math.floor(totalXp / XP_PER_LEVEL);
}

/** XP dentro do nível atual: `xp % 400`. */
export function levelExcess(totalXp: number): number {
  return totalXp % XP_PER_LEVEL;
}

/** Índice do Rank (em `RANKS`) para o nível. */
export function rankOf(level: number): number {
  return RANK_LEVELS.findLastIndex((n) => n <= level);
}
