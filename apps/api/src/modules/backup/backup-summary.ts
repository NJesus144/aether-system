/**
 * Resumo do arquivo antes de restaurar (regra 4): o progresso é derivado dos fatos do arquivo pelo
 * mesmo `ledger` da API, com as conquistas já reconciliadas (D4) — é o que a restauração vai mostrar.
 */
import {
  RANKS,
  ledger,
  reconcileAchievements,
  type LedgerFacts,
  type LedgerStats,
} from '@aether/domain';
import type { BackupData, BackupFile } from './backup-format.js';

export interface BackupSummary {
  name: string;
  quests: number;
  sessions: number;
  achievements: number;
  xp: number;
  level: number;
  rank: string;
  exportedAt: Date;
}

/** Fatos do `ledger`, montados como o `ProgressFactsService` monta a partir do banco. */
export function factsOf(data: BackupData): LedgerFacts {
  const typePosition = new Map(data.activityTypes.map((t) => [t.id, t.position]));
  const movesByQuest = new Map<number, BackupData['questMoves']>();
  for (const move of [...data.questMoves].sort((a, b) => a.id - b.id)) {
    movesByQuest.set(move.questId, [...(movesByQuest.get(move.questId) ?? []), move]);
  }
  return {
    quests: data.quests
      .filter((q) => q.removedAt === null)
      .map((q) => ({
        id: q.id,
        day: q.date,
        doneOn: q.doneOn,
        cancelled: q.cancelled,
        removed: false,
        priority: q.priority,
        delivery: q.delivery,
        base: q.xpBase,
        estimateMin: q.estimateMin,
        category: q.categoryId,
        typeIndex: q.typeId === null ? null : (typePosition.get(q.typeId) ?? null),
        moves: (movesByQuest.get(q.id) ?? []).map((m) => ({
          from: m.from,
          to: m.to,
          kind: m.kind,
        })),
      })),
    sessions: data.focusSessions.map((s) => ({
      day: s.day,
      seconds: s.effectiveSec,
      category: s.categoryId,
    })),
    dayPlans: data.dayPlans.map((p) => ({
      day: p.day,
      priorityIds: p.priorityIds,
      rest: p.rest,
      dailyGoalMin: p.dailyGoalMin,
    })),
    reviews: data.dailyReviews.map((r) => r.day).sort(),
    goals: data.weeklyGoals.map((g) => ({
      category: g.categoryId,
      minutes: g.minutes,
      startWeek: g.startWeek,
      repeat: g.repeat,
      endWeek: g.endWeek,
    })),
    achievements: data.achievements.map((a) => ({ index: a.index, day: a.unlockedOn })),
  };
}

/** XP, nível e Rank do arquivo com as conquistas reconciliadas em `today`. */
export function statsOf(
  data: BackupData,
  today: string,
): { stats: LedgerStats; achievements: number } {
  const facts = factsOf(data);
  const options = { today, weekStart: data.player.weekStart };
  const plan = reconcileAchievements(ledger(facts, options), facts.achievements, today);
  return {
    stats: ledger({ ...facts, achievements: plan.achievements }, options),
    achievements: plan.achievements.length,
  };
}

export function summarize(file: BackupFile, today: string): BackupSummary {
  const { data } = file;
  const { stats, achievements } = statsOf(data, today);
  return {
    name: data.player.name,
    quests: data.quests.filter((q) => q.removedAt === null).length,
    sessions: data.focusSessions.length,
    achievements,
    xp: stats.totalXp,
    level: stats.level,
    rank: RANKS[stats.rank],
    exportedAt: file.exportedAt,
  };
}
