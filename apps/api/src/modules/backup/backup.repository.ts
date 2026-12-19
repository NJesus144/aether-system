import { Injectable } from '@nestjs/common';
import { LOCKS } from '../../database/locks.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { BackupData } from './backup-format.js';

const PLAYER_ID = 1;
const RUN_ID = 1;

/** Tabelas do jogador, todas de uma vez (as cópias de antes da restauração ficam de fora). */
const PLAYER_TABLES = [
  'players',
  'categories',
  'activity_types',
  'impediment_reasons',
  'series',
  'quests',
  'quest_moves',
  'day_plans',
  'focus_sessions',
  'active_runs',
  'daily_reviews',
  'review_items',
  'weekly_goals',
  'achievements',
  'progress_events',
] as const;

/** Tabelas com id automático: a sequência continua depois do maior id restaurado. */
const SERIAL_TABLES = [
  'categories',
  'activity_types',
  'impediment_reasons',
  'series',
  'quests',
  'quest_moves',
  'focus_sessions',
  'review_items',
  'weekly_goals',
  'progress_events',
] as const;

const byId = { id: 'asc' } as const;

const playerSelect = {
  name: true,
  onboarded: true,
  since: true,
  lastDay: true,
  highestLevel: true,
  highestRank: true,
  syncedLevel: true,
  syncedRank: true,
  equippedTitle: true,
  frame: true,
  nameEffect: true,
  focusMode: true,
  focusMin: true,
  shortBreakMin: true,
  longBreakMin: true,
  longBreakEvery: true,
  focusCycle: true,
  focusCycleDay: true,
  availableMin: true,
  dailyGoalMin: true,
  restDays: true,
  weekStart: true,
  soundOn: true,
  volume: true,
  soundPrefs: true,
  reducedMotion: true,
  background: true,
  lastBackupAt: true,
  createdAt: true,
} satisfies Prisma.PlayerSelect;

const categorySelect = {
  id: true,
  name: true,
  color: true,
  icon: true,
  archived: true,
  position: true,
  createdAt: true,
} satisfies Prisma.CategorySelect;

const dictionarySelect = {
  id: true,
  name: true,
  archived: true,
  position: true,
  createdAt: true,
} satisfies Prisma.ActivityTypeSelect;

const seriesSelect = {
  id: true,
  frequency: true,
  weekdays: true,
  first: true,
  until: true,
  skip: true,
  title: true,
  description: true,
  reference: true,
  estimateMin: true,
  categoryId: true,
  typeId: true,
  priority: true,
  delivery: true,
  attribute: true,
  createdAt: true,
} satisfies Prisma.SeriesSelect;

const questSelect = {
  id: true,
  title: true,
  description: true,
  reference: true,
  date: true,
  estimateMin: true,
  categoryId: true,
  typeId: true,
  priority: true,
  delivery: true,
  attribute: true,
  earnedAttribute: true,
  doneOn: true,
  doneAt: true,
  cancelled: true,
  removedAt: true,
  xpBase: true,
  position: true,
  createdOn: true,
  seriesId: true,
  occasion: true,
  createdAt: true,
} satisfies Prisma.QuestSelect;

const questMoveSelect = {
  id: true,
  questId: true,
  from: true,
  to: true,
  on: true,
  estimateMin: true,
  priority: true,
  reasonId: true,
  note: true,
  kind: true,
  createdAt: true,
} satisfies Prisma.QuestMoveSelect;

const dayPlanSelect = {
  day: true,
  priorityIds: true,
  rest: true,
  dailyGoalMin: true,
  availableMin: true,
  lockedAt: true,
} satisfies Prisma.DayPlanSelect;

const focusSessionSelect = {
  id: true,
  questId: true,
  day: true,
  startedAt: true,
  endedAt: true,
  plannedSec: true,
  effectiveSec: true,
  pausedSec: true,
  pauses: true,
  manual: true,
  interrupted: true,
  note: true,
  categoryId: true,
  typeId: true,
  createdAt: true,
} satisfies Prisma.FocusSessionSelect;

const activeRunSelect = {
  questId: true,
  day: true,
  mode: true,
  isBreak: true,
  limitSec: true,
  startedAt: true,
  resumedAt: true,
  spentMs: true,
  pausedMs: true,
  pauses: true,
  pausedAt: true,
  offsetSec: true,
  checkpointAt: true,
  createdAt: true,
} satisfies Prisma.ActiveRunSelect;

const dailyReviewSelect = {
  day: true,
  rating: true,
  wentWell: true,
  hindered: true,
  changeTomorrow: true,
  closedAt: true,
} satisfies Prisma.DailyReviewSelect;

const reviewItemSelect = {
  id: true,
  reviewDay: true,
  questId: true,
  action: true,
  targetDay: true,
  reasonId: true,
  note: true,
  createdAt: true,
} satisfies Prisma.ReviewItemSelect;

const weeklyGoalSelect = {
  id: true,
  categoryId: true,
  minutes: true,
  startWeek: true,
  repeat: true,
  endWeek: true,
  createdAt: true,
} satisfies Prisma.WeeklyGoalSelect;

const achievementSelect = {
  index: true,
  unlockedOn: true,
  unlockedAt: true,
} satisfies Prisma.AchievementSelect;

const progressEventSelect = {
  id: true,
  kind: true,
  payload: true,
  day: true,
  seen: true,
  createdAt: true,
} satisfies Prisma.ProgressEventSelect;

@Injectable()
export class BackupRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Trava as operações que mexem em vários registros ao mesmo tempo: o cronômetro (uma sessão de
   * foco em curso não grava no meio da restauração) e a reconciliação do progresso. Duas
   * restaurações juntas também passam uma depois da outra. Mesma ordem das outras transações.
   */
  async lock(tx: Prisma.TransactionClient): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCKS.run}::bigint)`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCKS.progress}::bigint)`;
  }

  /**
   * Lê todas as tabelas do jogador no formato do arquivo; nulo sem jogador. Os textos de valor fixo (atributo,
   * frequência, moldura) vêm do banco, gravados pela própria API dentro desses valores.
   */
  async readAll(tx?: Prisma.TransactionClient): Promise<BackupData | null> {
    const db = tx ?? this.prisma;
    const player = await db.player.findUnique({ where: { id: PLAYER_ID }, select: playerSelect });
    // Antes do primeiro acesso ainda não há jogador (nem perfil para copiar).
    if (!player) return null;
    const data = {
      player,
      categories: await db.category.findMany({ select: categorySelect, orderBy: byId }),
      activityTypes: await db.activityType.findMany({ select: dictionarySelect, orderBy: byId }),
      impedimentReasons: await db.impedimentReason.findMany({
        select: dictionarySelect,
        orderBy: byId,
      }),
      series: await db.series.findMany({ select: seriesSelect, orderBy: byId }),
      quests: await db.quest.findMany({ select: questSelect, orderBy: byId }),
      questMoves: await db.questMove.findMany({ select: questMoveSelect, orderBy: byId }),
      dayPlans: await db.dayPlan.findMany({ select: dayPlanSelect, orderBy: { day: 'asc' } }),
      focusSessions: await db.focusSession.findMany({ select: focusSessionSelect, orderBy: byId }),
      activeRun: await db.activeRun.findUnique({ where: { id: RUN_ID }, select: activeRunSelect }),
      dailyReviews: await db.dailyReview.findMany({
        select: dailyReviewSelect,
        orderBy: { day: 'asc' },
      }),
      reviewItems: await db.reviewItem.findMany({ select: reviewItemSelect, orderBy: byId }),
      weeklyGoals: await db.weeklyGoal.findMany({ select: weeklyGoalSelect, orderBy: byId }),
      achievements: await db.achievement.findMany({
        select: achievementSelect,
        orderBy: { index: 'asc' },
      }),
      progressEvents: await db.progressEvent.findMany({
        select: progressEventSelect,
        orderBy: byId,
      }),
    };
    return data as BackupData;
  }

  /**
   * Troca todas as tabelas do jogador pelo conteúdo do arquivo (já validado). Só dentro de uma
   * transação: o TRUNCATE trava as tabelas até o commit, e qualquer falha desfaz tudo.
   */
  async replaceAll(data: BackupData, tx: Prisma.TransactionClient): Promise<void> {
    await tx.$executeRawUnsafe(
      `TRUNCATE TABLE ${PLAYER_TABLES.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY`,
    );
    await tx.player.create({ data: { id: PLAYER_ID, ...data.player } });
    await tx.category.createMany({ data: data.categories });
    await tx.activityType.createMany({ data: data.activityTypes });
    await tx.impedimentReason.createMany({ data: data.impedimentReasons });
    await tx.series.createMany({ data: data.series });
    await tx.quest.createMany({ data: data.quests });
    await tx.questMove.createMany({ data: data.questMoves });
    await tx.dayPlan.createMany({ data: data.dayPlans });
    await tx.focusSession.createMany({ data: data.focusSessions });
    if (data.activeRun) await tx.activeRun.create({ data: { id: RUN_ID, ...data.activeRun } });
    await tx.dailyReview.createMany({ data: data.dailyReviews });
    await tx.reviewItem.createMany({ data: data.reviewItems });
    await tx.weeklyGoal.createMany({ data: data.weeklyGoals });
    await tx.achievement.createMany({ data: data.achievements });
    await tx.progressEvent.createMany({ data: data.progressEvents });
    for (const table of SERIAL_TABLES) {
      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 0) + 1, false)`,
      );
    }
  }

  async touchLastBackup(at: Date): Promise<void> {
    await this.prisma.player.update({
      where: { id: PLAYER_ID },
      data: { lastBackupAt: at },
    });
  }

  async lastBackupAt(): Promise<Date | null> {
    const player = await this.prisma.player.findUnique({
      where: { id: PLAYER_ID },
      select: { lastBackupAt: true },
    });
    return player?.lastBackupAt ?? null;
  }

  async createSnapshot(data: Prisma.InputJsonObject, tx: Prisma.TransactionClient): Promise<void> {
    await tx.backupSnapshot.create({ data: { data } });
  }

  /** Apaga as cópias mais antigas, deixando só as `keep` mais recentes (B12). */
  async pruneSnapshots(keep: number, tx: Prisma.TransactionClient): Promise<void> {
    const kept = await tx.backupSnapshot.findMany({
      select: { id: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: keep,
    });
    await tx.backupSnapshot.deleteMany({ where: { id: { notIn: kept.map((s) => s.id) } } });
  }

  countSnapshots(): Promise<number> {
    return this.prisma.backupSnapshot.count();
  }
}
