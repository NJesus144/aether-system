/**
 * Arquivo de backup de exemplo para os testes unitários (fora do build: termina em `spec.ts`).
 * Em JSON puro, como chega do navegador: datas e horas em texto ISO.
 */
export const T = '2026-12-10T13:00:00.000Z';

export interface RawBackup {
  app: unknown;
  version: unknown;
  exportedAt: unknown;
  data: Record<string, unknown> & {
    player: Record<string, unknown>;
    quests: Array<Record<string, unknown>>;
    focusSessions: Array<Record<string, unknown>>;
    [table: string]: unknown;
  };
  [key: string]: unknown;
}

export function rawQuest(id: number, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id,
    title: `Quest ${id}`,
    description: '',
    reference: '',
    date: '2026-12-10',
    estimateMin: 30,
    categoryId: 1,
    typeId: 1,
    priority: false,
    delivery: false,
    attribute: 'auto',
    earnedAttribute: null,
    doneOn: null,
    doneAt: null,
    cancelled: false,
    removedAt: null,
    xpBase: null,
    position: id,
    createdOn: '2026-12-10',
    seriesId: null,
    occasion: null,
    createdAt: T,
    ...extra,
  };
}

export function rawSession(
  id: number,
  questId: number | null,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id,
    questId,
    day: '2026-12-10',
    startedAt: '2026-12-10T12:00:00.000Z',
    endedAt: '2026-12-10T12:25:00.000Z',
    plannedSec: 1500,
    effectiveSec: 1500,
    pausedSec: 0,
    pauses: 0,
    manual: false,
    interrupted: false,
    note: '',
    categoryId: 1,
    typeId: 1,
    createdAt: T,
    ...extra,
  };
}

export function rawBackup(): RawBackup {
  return {
    app: 'Aether System',
    version: 1,
    exportedAt: '2026-12-11T10:00:00.000Z',
    data: {
      player: {
        name: 'Caio',
        onboarded: true,
        since: '2026-12-01',
        lastDay: '2026-12-10',
        highestLevel: 1,
        highestRank: 0,
        syncedLevel: 1,
        syncedRank: 0,
        equippedTitle: null,
        frame: 0,
        nameEffect: false,
        focusMode: 0,
        focusMin: 25,
        shortBreakMin: 5,
        longBreakMin: 20,
        longBreakEvery: 4,
        focusCycle: 0,
        focusCycleDay: null,
        availableMin: 0,
        dailyGoalMin: 0,
        restDays: [0],
        weekStart: 1,
        soundOn: false,
        volume: 65,
        soundPrefs: {},
        reducedMotion: false,
        background: 0,
        lastBackupAt: null,
        createdAt: T,
      },
      categories: [
        {
          id: 1,
          name: 'Estudos',
          color: '#6cefff',
          icon: 'book',
          archived: false,
          position: 0,
          createdAt: T,
        },
      ],
      activityTypes: [{ id: 1, name: 'Prática', archived: false, position: 1, createdAt: T }],
      impedimentReasons: [
        { id: 1, name: 'Imprevisto', archived: false, position: 0, createdAt: T },
      ],
      series: [],
      quests: [
        rawQuest(1, { doneOn: '2026-12-10', doneAt: T, xpBase: 20, earnedAttribute: 'INT' }),
        rawQuest(2),
        rawQuest(3, { removedAt: T }),
      ],
      questMoves: [
        {
          id: 1,
          questId: 1,
          from: '2026-12-10',
          to: '2026-12-10',
          on: '2026-12-10',
          estimateMin: 30,
          priority: false,
          reasonId: null,
          note: '',
          kind: 'completion',
          createdAt: T,
        },
      ],
      dayPlans: [
        {
          day: '2026-12-10',
          priorityIds: [1],
          rest: false,
          dailyGoalMin: 0,
          availableMin: 0,
          lockedAt: T,
        },
      ],
      focusSessions: [
        rawSession(1, 1),
        rawSession(2, null, { startedAt: '2026-12-10T14:00:00.000Z' }),
      ],
      activeRun: null,
      dailyReviews: [
        {
          day: '2026-12-10',
          rating: 4,
          wentWell: 'Foco cedo',
          hindered: '',
          changeTomorrow: 'Dormir mais',
          closedAt: T,
        },
      ],
      reviewItems: [
        {
          id: 1,
          reviewDay: '2026-12-10',
          questId: 2,
          action: 'tomorrow',
          targetDay: null,
          reasonId: 1,
          note: '',
          createdAt: T,
        },
      ],
      weeklyGoals: [
        {
          id: 1,
          categoryId: 1,
          minutes: 60,
          startWeek: '2026-12-07',
          repeat: true,
          endWeek: null,
          createdAt: T,
        },
      ],
      achievements: [],
      progressEvents: [
        {
          id: 1,
          kind: 'level_up',
          payload: { level: 2, fromLevel: 1, xp: 100 },
          day: '2026-12-10',
          seen: false,
          createdAt: T,
        },
      ],
    },
  };
}
