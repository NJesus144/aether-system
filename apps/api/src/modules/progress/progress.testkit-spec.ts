/**
 * Dublês dos testes unitários do progresso (fora do build: termina em `spec.ts`). O repository
 * guarda conquistas e eventos em memória e o jogador guarda o estado do progresso, para os testes
 * conferirem várias reconciliações seguidas (idempotência, revogar e reconquistar).
 */
import type { QuestFact } from '@aether/domain';
import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { TransactionService } from '../../database/transaction.service.js';
import type { DayPlansService } from '../days/day-plans.service.js';
import type { FocusSessionsService } from '../focus/focus-sessions.service.js';
import type { GoalsService } from '../goals/goals.service.js';
import type { PlayerProgressState, PlayerService } from '../player/player.service.js';
import type { QuestsService } from '../quests/quests.service.js';
import type { ReviewsService } from '../reviews/reviews.service.js';
import { ProgressFactsService } from './progress-facts.service.js';
import type {
  AchievementRow,
  ProgressEventDraft,
  ProgressEventRow,
  ProgressRepository,
} from './progress.repository.js';
import { ProgressService } from './progress.service.js';
import { SyncProgressUseCase } from './use-cases/sync-progress.use-case.js';

export const TODAY = '2026-12-18';

export function fact(partial: Partial<QuestFact> & Pick<QuestFact, 'id'>): QuestFact {
  return {
    day: TODAY,
    doneOn: null,
    cancelled: false,
    removed: false,
    priority: false,
    delivery: false,
    base: null,
    estimateMin: null,
    category: null,
    typeIndex: 5,
    moves: [],
    ...partial,
  };
}

export function fakeProgressRepository() {
  const achievements: AchievementRow[] = [];
  const events: ProgressEventRow[] = [];
  let id = 0;
  const repo = {
    lock: vi.fn().mockResolvedValue(undefined),
    listAchievements: vi.fn(async () => [...achievements].sort((a, b) => a.index - b.index)),
    isUnlocked: vi.fn(async (index: number) => achievements.some((a) => a.index === index)),
    createAchievements: vi.fn(async (rows: AchievementRow[]) => {
      achievements.push(...rows);
    }),
    deleteAchievements: vi.fn(async (indexes: number[]) => {
      for (const index of indexes) {
        achievements.splice(
          achievements.findIndex((a) => a.index === index),
          1,
        );
      }
    }),
    createEvents: vi.fn(async (drafts: ProgressEventDraft[]) => {
      for (const d of drafts) {
        events.push({
          id: ++id,
          kind: d.kind,
          payload: d.payload as ProgressEventRow['payload'],
          day: d.day,
          seen: d.seen ?? false,
          createdAt: new Date(),
        });
      }
    }),
    listUnseen: vi.fn(async () => events.filter((e) => !e.seen)),
    markSeen: vi.fn(async (ids: number[]) => {
      for (const e of events) if (ids.includes(e.id)) e.seen = true;
    }),
    listEvents: vi.fn(async (page: number, pageSize: number) => ({
      items: [...events].reverse().slice((page - 1) * pageSize, page * pageSize),
      total: events.length,
      page,
      pageSize,
    })),
  };
  return { repo: repo as unknown as Mocked<ProgressRepository>, achievements, events };
}

export function progressHarness() {
  const state: PlayerProgressState = {
    weekStart: 1,
    highestLevel: 1,
    highestRank: 0,
    syncedLevel: 1,
    syncedRank: 0,
    equippedTitle: null,
    frame: 0,
    nameEffect: false,
  };
  const quests = {
    facts: vi.fn().mockResolvedValue([]),
    movedFrom: vi.fn().mockResolvedValue([]),
    listForDay: vi.fn().mockResolvedValue([]),
    attributeTotals: vi.fn().mockResolvedValue({ STR: 0, INT: 0, FE: 0 }),
  } as unknown as Mocked<QuestsService>;
  const plans = {
    list: vi.fn().mockResolvedValue([]),
    find: vi.fn().mockResolvedValue(null),
  } as unknown as Mocked<DayPlansService>;
  const player = {
    get: vi.fn().mockResolvedValue({
      weekStart: 1,
      restDays: [0],
      dailyGoalMin: 0,
      availableMin: 0,
    }),
    progressState: vi.fn(async () => ({ ...state })),
    saveProgress: vi.fn(async (patch: Partial<PlayerProgressState>) => {
      Object.assign(state, patch);
      return { ...state };
    }),
  } as unknown as Mocked<PlayerService>;
  const sessions = {
    facts: vi.fn().mockResolvedValue([]),
    sumDay: vi.fn().mockResolvedValue(0),
  } as unknown as Mocked<FocusSessionsService>;
  const reviews = {
    days: vi.fn().mockResolvedValue([]),
    find: vi.fn().mockResolvedValue(null),
  } as unknown as Mocked<ReviewsService>;
  const goals = { facts: vi.fn().mockResolvedValue([]) } as unknown as Mocked<GoalsService>;
  const clock = {
    today: () => TODAY,
    now: () => new Date('2026-12-18T15:00:00Z'),
  } as ClockService;
  const transactions = {
    run: vi.fn((fn: (tx: object) => unknown) => fn({})),
  } as unknown as TransactionService;
  const { repo, achievements, events } = fakeProgressRepository();
  const facts = new ProgressFactsService(
    quests,
    plans,
    player,
    clock,
    sessions,
    reviews,
    goals,
    repo,
  );
  const sync = new SyncProgressUseCase(transactions, facts, repo, player, clock);
  const service = new ProgressService(
    quests,
    plans,
    player,
    clock,
    sessions,
    reviews,
    facts,
    sync,
    repo,
    transactions,
  );
  return {
    service,
    sync,
    state,
    quests,
    plans,
    player,
    sessions,
    reviews,
    goals,
    repo,
    achievements,
    events,
    transactions,
  };
}
