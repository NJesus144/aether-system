import type { Mocked } from 'vitest';
import type { DayPlansService } from '../days/day-plans.service.js';
import type { FocusSessionsService } from '../focus/focus-sessions.service.js';
import type { GoalsService } from '../goals/goals.service.js';
import type { PlayerService } from '../player/player.service.js';
import type { QuestResponse } from '../quests/dto/quest.response.js';
import type { QuestsService } from '../quests/quests.service.js';
import type { ReviewsService } from '../reviews/reviews.service.js';
import { ProgressService } from './progress.service.js';
import { fact, progressHarness, TODAY } from './progress.testkit-spec.js';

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
  let harness: ReturnType<typeof progressHarness>;

  beforeEach(() => {
    harness = progressHarness();
    ({ service, quests, plans, player, sessions, reviews, goals } = harness);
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
        achievements: [],
        attributes: { STR: 0, INT: 0, FE: 0 },
      });
    });

    it('derives XP from the facts and raises the highest level and rank seen', async () => {
      quests.facts.mockResolvedValue(
        Array.from({ length: 11 }, (_, i) =>
          fact({ id: i + 1, doneOn: TODAY, base: 40, estimateMin: 60 }),
        ),
      );
      const result = await service.progress();
      // 11 × 40 + O Despertar (25) + Aprendiz da Guilda (50)
      expect(result.totalXp).toBe(515);
      expect(result.level).toBe(2);
      expect(result.xpToday).toBe(515);
      expect(harness.state).toMatchObject({ highestLevel: 2, syncedLevel: 2 });
    });

    it('B3/D6: the 30 XP day bonus appears when the only priority is done (110 XP with the two achievements)', async () => {
      // Antes da etapa 7 eram 60 XP; agora O Despertar e Precisão Absoluta pagam +25 cada.
      quests.facts.mockResolvedValue([fact({ id: 1, doneOn: TODAY, priority: true })]);
      plans.list.mockResolvedValue([
        { day: TODAY, priorityIds: [1], rest: false, dailyGoalMin: 0, availableMin: 0 },
      ]);
      expect((await service.progress()).xpToday).toBe(110);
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
      // +50 da meta e +25 de Primeiro Cultivo (30 min de foco), já reconciliada no cálculo.
      expect(stats.xpByDay[TODAY]).toBe(75);
      expect(stats.goalsMet).toEqual(['2026-12-14|3']);
    });

    it('a removed quest stops counting (it is not part of the facts)', async () => {
      quests.facts.mockResolvedValue([]);
      expect((await service.progress()).totalXp).toBe(0);
    });

    it('regra 10: returns the STR, INT and FÉ totals', async () => {
      quests.attributeTotals.mockResolvedValue({ STR: 2, INT: 5, FE: 1 });
      expect((await service.progress()).attributes).toEqual({ STR: 2, INT: 5, FE: 1 });
    });

    it('lists the won achievements with the day, the next three and the latest', async () => {
      quests.facts.mockResolvedValue([fact({ id: 1, doneOn: TODAY })]);
      const result = await service.progress();
      expect(result.achievements).toEqual([
        expect.objectContaining({ index: 0, name: 'O Despertar', unlockedOn: TODAY }),
      ]);
      expect(result.recent.map((a) => a.index)).toEqual([0]);
      expect(result.next).toHaveLength(3);
      expect(result.next.every((a) => !a.secret && a.unlockedOn === null)).toBe(true);
    });

    it('regra 7: a secret not obtained never shows up in the response', async () => {
      quests.facts.mockResolvedValue([fact({ id: 1, doneOn: TODAY, delivery: true })]);
      const text = JSON.stringify(await service.progress());
      expect(text).not.toContain('Rompedor de Correntes');
      expect(text).not.toContain('adiá-la em 3 datas');
    });
  });

  describe('events', () => {
    it('sync returns the unseen events with the achievement ready for the dialog', async () => {
      quests.facts.mockResolvedValue([fact({ id: 1, doneOn: TODAY })]);
      const result = await service.sync();
      expect(result.totalXp).toBe(45);
      expect(result.events).toEqual([
        expect.objectContaining({
          kind: 'achievement',
          achievement: expect.objectContaining({
            name: 'O Despertar',
            rarity: 'Comum',
            xp: 25,
            title: 'O Desperto',
            requirements: [{ kind: 'quests', need: 1, value: 1 }],
          }),
        }),
      ]);
    });

    it('events marked as seen do not come back', async () => {
      quests.facts.mockResolvedValue([fact({ id: 1, doneOn: TODAY })]);
      const { events } = await service.sync();
      await service.markSeen(events.map((e) => e.id));
      expect((await service.sync()).events).toEqual([]);
    });
  });

  describe('regra 8: títulos', () => {
    beforeEach(async () => {
      quests.facts.mockResolvedValue([fact({ id: 1, doneOn: TODAY })]);
      await service.sync();
    });

    it('equips the title of an obtained achievement and records it as seen', async () => {
      await service.equipTitle(0);
      expect(harness.state.equippedTitle).toBe(0);
      expect(harness.events.at(-1)).toMatchObject({
        kind: 'title',
        seen: true,
        payload: { index: 0, equipped: true },
      });
    });

    it('removes the title with null', async () => {
      await service.equipTitle(0);
      await service.equipTitle(null);
      expect(harness.state.equippedTitle).toBeNull();
      expect(harness.events.at(-1)?.payload).toMatchObject({ index: 0, equipped: false });
    });

    it('rejects the title of an achievement not obtained (TITLE_NOT_UNLOCKED)', async () => {
      await expect(service.equipTitle(3)).rejects.toMatchObject({ code: 'TITLE_NOT_UNLOCKED' });
      expect(player.saveProgress).not.toHaveBeenCalledWith({ equippedTitle: 3 }, expect.anything());
    });

    it('answers the same for a secret not obtained (nothing is revealed)', async () => {
      await expect(service.equipTitle(30)).rejects.toMatchObject({ code: 'TITLE_NOT_UNLOCKED' });
    });

    it('rejects an obtained achievement without a title', async () => {
      harness.achievements.push({ index: 1, unlockedOn: TODAY, unlockedAt: new Date() });
      await expect(service.equipTitle(1)).rejects.toMatchObject({ code: 'TITLE_NOT_AVAILABLE' });
    });

    it('checks the title under the progress lock', async () => {
      await service.equipTitle(0);
      expect(harness.repo.lock).toHaveBeenCalled();
      expect(harness.repo.isUnlocked).toHaveBeenCalledWith(0, {});
    });
  });

  describe('cosméticos', () => {
    it('rejects a frame or name effect not unlocked', async () => {
      await expect(service.setCosmetics({ frame: 34, nameEffect: false })).rejects.toMatchObject({
        code: 'FRAME_NOT_UNLOCKED',
      });
      await expect(service.setCosmetics({ frame: 0, nameEffect: true })).rejects.toMatchObject({
        code: 'NAME_EFFECT_NOT_UNLOCKED',
      });
    });

    it('applies the frame and the effect of an obtained feat', async () => {
      harness.achievements.push({ index: 35, unlockedOn: TODAY, unlockedAt: new Date() });
      await service.setCosmetics({ frame: 35, nameEffect: true });
      expect(harness.state).toMatchObject({ frame: 35, nameEffect: true });
    });
  });

  describe('stats', () => {
    it('counts the achievements the reconciliation will write (reads stay consistent with sync)', async () => {
      quests.facts.mockResolvedValue([fact({ id: 1, doneOn: TODAY })]);
      expect((await service.stats()).totalXp).toBe(45);
      expect(harness.repo.createAchievements).not.toHaveBeenCalled();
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
