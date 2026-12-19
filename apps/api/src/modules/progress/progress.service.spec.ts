import type { QuestFact } from '@aether/domain';
import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { DayPlansService } from '../days/day-plans.service.js';
import type { FocusSessionsService } from '../focus/focus-sessions.service.js';
import type { GoalsService } from '../goals/goals.service.js';
import type { PlayerService } from '../player/player.service.js';
import type { QuestResponse } from '../quests/dto/quest.response.js';
import type { QuestsService } from '../quests/quests.service.js';
import type { ReviewsService } from '../reviews/reviews.service.js';
import { ProgressService } from './progress.service.js';

const TODAY = '2026-12-18';

function fact(partial: Partial<QuestFact> & Pick<QuestFact, 'id'>): QuestFact {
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

function quest(partial: Partial<QuestResponse> & Pick<QuestResponse, 'id'>): QuestResponse {
  return {
    priority: false,
    cancelled: false,
    doneOn: null,
    estimateMin: null,
    ...partial,
  } as QuestResponse;
}

describe('ProgressService', () => {
  let service: ProgressService;
  let quests: Mocked<QuestsService>;
  let plans: Mocked<DayPlansService>;
  let player: Mocked<PlayerService>;
  let sessions: Mocked<FocusSessionsService>;
  let reviews: Mocked<ReviewsService>;
  let goals: Mocked<GoalsService>;

  beforeEach(() => {
    quests = {
      facts: vi.fn().mockResolvedValue([]),
      movedFrom: vi.fn().mockResolvedValue([]),
      listForDay: vi.fn().mockResolvedValue([]),
    } as unknown as Mocked<QuestsService>;
    plans = {
      list: vi.fn().mockResolvedValue([]),
      find: vi.fn().mockResolvedValue(null),
    } as unknown as Mocked<DayPlansService>;
    player = {
      get: vi.fn().mockResolvedValue({
        weekStart: 1,
        restDays: [0],
        dailyGoalMin: 0,
        availableMin: 0,
        highestLevel: 1,
        highestRank: 0,
      }),
      raiseHighest: vi.fn(),
    } as unknown as Mocked<PlayerService>;
    sessions = {
      facts: vi.fn().mockResolvedValue([]),
      sumDay: vi.fn().mockResolvedValue(0),
    } as unknown as Mocked<FocusSessionsService>;
    reviews = {
      days: vi.fn().mockResolvedValue([]),
      find: vi.fn().mockResolvedValue(null),
    } as unknown as Mocked<ReviewsService>;
    goals = { facts: vi.fn().mockResolvedValue([]) } as unknown as Mocked<GoalsService>;
    service = new ProgressService(
      quests,
      plans,
      player,
      { today: () => TODAY } as ClockService,
      sessions,
      reviews,
      goals,
    );
  });

  describe('progress', () => {
    it('starts at level 1, rank E, with no XP (D8)', async () => {
      expect(await service.progress()).toMatchObject({
        totalXp: 0,
        level: 1,
        levelXp: 0,
        xpToNextLevel: 400,
        rankName: 'E',
        xpToday: 0,
        nextRank: { name: 'D', level: 10 },
      });
    });

    it('derives XP from the facts and raises the highest level and rank seen', async () => {
      quests.facts.mockResolvedValue(
        Array.from({ length: 11 }, (_, i) =>
          fact({ id: i + 1, doneOn: TODAY, base: 40, estimateMin: 60 }),
        ),
      );
      const result = await service.progress();
      expect(result.totalXp).toBeGreaterThanOrEqual(440);
      expect(result.level).toBeGreaterThanOrEqual(2);
      expect(result.xpToday).toBeGreaterThanOrEqual(440);
      expect(player.raiseHighest).toHaveBeenCalledWith(result.level, result.rank);
    });

    it('B3/D6: the 30 XP day bonus appears when the only priority is done (60 XP for 20 base)', async () => {
      quests.facts.mockResolvedValue([fact({ id: 1, doneOn: TODAY, priority: true })]);
      plans.list.mockResolvedValue([
        { day: TODAY, priorityIds: [1], rest: false, dailyGoalMin: 0, availableMin: 0 },
      ]);
      expect((await service.progress()).xpToday).toBe(60);
    });

    it('focus sessions enter the ledger (a daily goal met makes the day count)', async () => {
      sessions.facts.mockResolvedValue([{ day: TODAY, seconds: 3600, category: null }]);
      plans.list.mockResolvedValue([
        { day: TODAY, priorityIds: [], rest: false, dailyGoalMin: 30, availableMin: 0 },
      ]);
      const stats = await service.stats();
      expect(stats.counts.focusSeconds).toBe(3600);
      expect(stats.activeDays).toContain(TODAY);
    });

    it('regra 5: a weekly goal reached pays +50 XP on the day it was reached, once', async () => {
      goals.facts.mockResolvedValue([
        { category: 3, minutes: 60, startWeek: '2026-12-14', repeat: true, endWeek: null },
      ]);
      sessions.facts.mockResolvedValue([
        { day: TODAY, seconds: 1800, category: 3 },
        { day: TODAY, seconds: 1800, category: 3 },
        { day: TODAY, seconds: 1800, category: 3 },
      ]);
      const stats = await service.stats();
      expect(stats.xpByDay[TODAY]).toBe(50);
      expect(stats.goalsMet).toEqual(['2026-12-14|3']);
    });

    it('a removed quest stops counting (it is not part of the facts)', async () => {
      quests.facts.mockResolvedValue([]);
      expect((await service.progress()).totalXp).toBe(0);
    });
  });

  describe('summary', () => {
    it('sums estimates, counts missing ones and compares with the available time', async () => {
      quests.listForDay.mockResolvedValue([
        quest({ id: 1, estimateMin: 60 }),
        quest({ id: 2, estimateMin: 30 }),
        quest({ id: 3 }),
        quest({ id: 4, estimateMin: 500, cancelled: true }),
      ]);
      player.get.mockResolvedValue({
        restDays: [0],
        dailyGoalMin: 0,
        availableMin: 120,
        weekStart: 1,
      } as never);
      expect(await service.summary(TODAY)).toMatchObject({
        questsTotal: 3,
        plannedMin: 90,
        missingEstimate: 1,
        availableMin: 120,
      });
    });

    it('without a fixed plan, counts the current priorities', async () => {
      quests.listForDay.mockResolvedValue([
        quest({ id: 1, priority: true, doneOn: TODAY }),
        quest({ id: 2, priority: true }),
        quest({ id: 3 }),
      ]);
      expect(await service.summary(TODAY)).toMatchObject({
        prioritiesTotal: 2,
        prioritiesDone: 1,
        planLocked: false,
        needsPlan: false,
      });
    });

    it('D6: with a fixed plan, counts the original priorities even if they were removed from the day', async () => {
      quests.listForDay.mockResolvedValue([quest({ id: 9, priority: true })]);
      quests.facts.mockResolvedValue([fact({ id: 1, doneOn: TODAY })]);
      plans.find.mockResolvedValue({
        day: TODAY,
        priorityIds: [1, 2],
        rest: false,
        dailyGoalMin: 0,
        availableMin: 480,
      });
      expect(await service.summary(TODAY)).toMatchObject({
        prioritiesTotal: 2,
        prioritiesDone: 1,
        planLocked: true,
        originalPriorities: 2,
        availableMin: 480,
      });
    });

    it('a plan fixed without priorities falls back to the current priorities (as in the V8)', async () => {
      quests.listForDay.mockResolvedValue([
        quest({ id: 1, priority: true, doneOn: TODAY }),
        quest({ id: 2, priority: true }),
      ]);
      plans.find.mockResolvedValue({
        day: TODAY,
        priorityIds: [],
        rest: false,
        dailyGoalMin: 0,
        availableMin: 0,
      });
      expect(await service.summary(TODAY)).toMatchObject({
        prioritiesTotal: 2,
        prioritiesDone: 1,
        planLocked: true,
        originalPriorities: 0,
      });
    });

    it('sums the recorded focus time of the day (timer and manual)', async () => {
      sessions.sumDay.mockResolvedValue(1800);
      expect(await service.summary(TODAY)).toMatchObject({ focusSeconds: 1800 });
      expect(sessions.sumDay).toHaveBeenCalledWith(TODAY);
    });

    it('asks for a priority or focus goal when the day has none', async () => {
      expect(await service.summary(TODAY)).toMatchObject({ needsPlan: true });
    });

    it('accepts the undated list and rejects a bad day', async () => {
      expect(await service.summary('undated')).toMatchObject({
        day: null,
        xp: 0,
        needsPlan: false,
      });
      await expect(service.summary('2026-13-45')).rejects.toMatchObject({
        code: 'QUEST_DATE_INVALID',
      });
    });
  });

  describe('review', () => {
    it('regra 6: a day with a review earns the 10 XP bonus once', async () => {
      reviews.days.mockResolvedValue([TODAY]);
      expect((await service.progress()).xpToday).toBe(10);
    });

    it('regra 2: lists pending quests, deliveries and what left the day', async () => {
      quests.listForDay.mockResolvedValue([
        quest({ id: 1, title: 'A', doneOn: TODAY, delivery: true }),
        quest({ id: 2, title: 'B' }),
        quest({ id: 3, title: 'C', cancelled: true }),
      ]);
      quests.movedFrom.mockResolvedValue([
        { id: 4, title: 'D', deferred: true },
        { id: 5, title: 'E', deferred: false },
      ]);
      const result = await service.dayReview(TODAY);
      expect(result.pending.map((p) => p.id)).toEqual([2]);
      expect(result.deliveries).toBe(1);
      expect(result.deferred).toBe(1);
      expect(result.quests.map((q) => q.status)).toEqual([
        'done',
        'pending',
        'cancelled',
        'deferred',
        'moved',
      ]);
      expect(result.review).toBeNull();
    });

    it('rejects a bad day', async () => {
      await expect(service.dayReview('x')).rejects.toMatchObject({ code: 'QUEST_DATE_INVALID' });
    });
  });
});
