import {
  ACHIEVEMENTS,
  RARITIES,
  RARITY_PRIZES,
  SECRET_GROUP,
  group,
  isPermanent,
  ratio,
  requirements,
  type AchievementStats,
} from '@aether/domain';
import type { AchievementResponse } from './dto/achievement.response.js';
import type { ProgressEventResponse } from './dto/progress-event.response.js';
import type { ProgressEventRow } from './progress.repository.js';

/** Conquistas que liberam moldura exclusiva; a última também libera o brilho do nome. */
export const FRAME_ACHIEVEMENTS = [34, 35] as const;
export const NAME_EFFECT_ACHIEVEMENT = 35;

/** XP de uma conquista, pela raridade. */
export function prizeOf(index: number): number {
  return RARITY_PRIZES[RARITIES.indexOf(ACHIEVEMENTS[index].rarity)];
}

export function isSecret(index: number): boolean {
  return group(index) === SECRET_GROUP;
}

/**
 * Conquista pronta para a tela, com os requisitos e o valor atual. Só chame para segredos já
 * obtidos (ou revelados num evento): o segredo não obtido não sai na API (regra 7).
 */
export function achievementView(
  index: number,
  stats: AchievementStats,
  unlockedOn: string | null,
): AchievementResponse {
  const a = ACHIEVEMENTS[index];
  return {
    index,
    name: a.name,
    requirement: a.requirement,
    story: a.story,
    rarity: a.rarity,
    rarityIndex: RARITIES.indexOf(a.rarity),
    group: group(index),
    title: a.title,
    xp: prizeOf(index),
    secret: isSecret(index),
    permanent: isPermanent(index),
    frame: (FRAME_ACHIEVEMENTS as readonly number[]).includes(index),
    nameEffect: index === NAME_EFFECT_ACHIEVEMENT,
    requirements: requirements(index, stats),
    ratio: ratio(index, stats),
    unlockedOn,
  };
}

/** Conteúdo gravado em `ProgressEvent.payload`. */
export interface ProgressEventPayload {
  index?: number;
  level?: number;
  fromLevel?: number;
  rank?: number;
  fromRank?: number;
  promotion?: boolean;
  xp?: number;
  equipped?: boolean;
  /** Dia em que a conquista foi obtida (eventos de desbloqueio). */
  unlockedOn?: string;
}

export function toEventResponse(
  row: ProgressEventRow,
  stats: AchievementStats,
  won: ReadonlyMap<number, string>,
): ProgressEventResponse {
  const p = (row.payload ?? {}) as ProgressEventPayload;
  const index = p.index ?? null;
  return {
    id: row.id,
    kind: row.kind,
    day: row.day,
    createdAt: row.createdAt,
    seen: row.seen,
    // O evento só existe depois do desbloqueio: o segredo já foi revelado.
    achievement:
      index !== null && ACHIEVEMENTS[index]
        ? achievementView(index, stats, won.get(index) ?? null)
        : null,
    level: p.level ?? null,
    fromLevel: p.fromLevel ?? null,
    rank: p.rank ?? null,
    fromRank: p.fromRank ?? null,
    promotion: p.promotion ?? false,
    xp: p.xp ?? null,
    equipped: p.equipped ?? null,
  };
}
