import { fact, progressHarness, TODAY } from '../progress.testkit-spec.js';

/** Primeira quest do dia, prioridade única e concluída: O Despertar + Precisão Absoluta. */
const firstPriority = () => {
  const h = progressHarness();
  h.plans.list.mockResolvedValue([
    { day: TODAY, priorityIds: [1], rest: false, dailyGoalMin: 0, availableMin: 0 },
  ]);
  return h;
};
const done = fact({ id: 1, doneOn: TODAY, priority: true });
const undone = fact({ id: 1, priority: true });
const kinds = (h: ReturnType<typeof progressHarness>) => h.events.map((e) => e.kind);

describe('SyncProgressUseCase', () => {
  describe('regra 1: reconciliação', () => {
    it('unlocks O Despertar and Precisão Absoluta and the total XP becomes 110', async () => {
      const h = firstPriority();
      h.quests.facts.mockResolvedValue([done]);
      const { stats, achievements } = await h.sync.execute();
      expect(achievements.map((a) => a.index)).toEqual([0, 25]);
      expect(achievements[0]).toMatchObject({ unlockedOn: TODAY });
      expect(stats.totalXp).toBe(110);
      expect(kinds(h)).toEqual(['achievement', 'achievement']);
      expect(h.events[0].payload).toMatchObject({ index: 0, xp: 25 });
    });

    it('is idempotent: a second run with the same facts writes nothing', async () => {
      const h = firstPriority();
      h.quests.facts.mockResolvedValue([done]);
      await h.sync.execute();
      h.repo.createAchievements.mockClear();
      h.repo.createEvents.mockClear();
      h.player.saveProgress.mockClear();
      const again = await h.sync.execute();
      expect(again.stats.totalXp).toBe(110);
      expect(h.repo.createAchievements).not.toHaveBeenCalled();
      expect(h.repo.deleteAchievements).not.toHaveBeenCalled();
      expect(h.repo.createEvents).not.toHaveBeenCalled();
      expect(h.player.saveProgress).not.toHaveBeenCalled();
    });

    it('runs inside a transaction holding the progress lock', async () => {
      const h = firstPriority();
      await h.sync.execute();
      expect(h.transactions.run).toHaveBeenCalledTimes(1);
      expect(h.repo.lock).toHaveBeenCalledWith({});
      expect(h.quests.facts).toHaveBeenCalledWith({});
    });

    it('queues achievements before secrets (regra 5)', async () => {
      const h = progressHarness();
      // Concluir após 3 adiamentos em datas distintas: O Despertar + Rompedor de Correntes.
      h.quests.facts.mockResolvedValue([
        fact({
          id: 1,
          doneOn: TODAY,
          moves: [
            { from: '2026-12-01', to: '2026-12-02', kind: 'reschedule' },
            { from: '2026-12-02', to: '2026-12-03', kind: 'reschedule' },
            { from: '2026-12-03', to: '2026-12-04', kind: 'reschedule' },
          ],
        }),
      ]);
      await h.sync.execute();
      expect(kinds(h)).toEqual(['achievement', 'secret']);
      expect(h.events[1].payload).toMatchObject({ index: 30 });
    });
  });

  describe('regra 2 (D4): revogação', () => {
    it('undoing the completion revokes both, takes the XP back and records it', async () => {
      const h = firstPriority();
      h.quests.facts.mockResolvedValue([done]);
      await h.sync.execute();
      h.quests.facts.mockResolvedValue([undone]);
      const { stats, achievements } = await h.sync.execute();
      expect(achievements).toEqual([]);
      expect(stats.totalXp).toBe(0);
      expect(kinds(h).slice(2)).toEqual(['revoked', 'revoked']);
      expect(h.events[2].payload).toMatchObject({ index: 0, xp: 25 });
    });

    it('unequips the title of a revoked achievement', async () => {
      const h = firstPriority();
      h.quests.facts.mockResolvedValue([done]);
      await h.sync.execute();
      h.state.equippedTitle = 0;
      h.quests.facts.mockResolvedValue([undone]);
      await h.sync.execute();
      expect(h.state.equippedTitle).toBeNull();
      expect(kinds(h)).toContain('title');
    });

    it('keeps the title when another achievement is revoked', async () => {
      const h = firstPriority();
      h.quests.facts.mockResolvedValue([done]);
      await h.sync.execute();
      h.state.equippedTitle = 0;
      // A prioridade deixa de ser a original do dia: só Precisão Absoluta cai.
      h.plans.list.mockResolvedValue([
        { day: TODAY, priorityIds: [1, 2], rest: false, dailyGoalMin: 0, availableMin: 0 },
      ]);
      await h.sync.execute();
      expect(h.achievements.map((a) => a.index)).toEqual([0]);
      expect(h.state.equippedTitle).toBe(0);
    });

    it('turns off the exclusive frame and the name effect of a revoked feat', async () => {
      const h = progressHarness();
      h.achievements.push({ index: 35, unlockedOn: TODAY, unlockedAt: new Date() });
      Object.assign(h.state, { frame: 35, nameEffect: true, equippedTitle: 35 });
      await h.sync.execute();
      expect(h.state).toMatchObject({ frame: 0, nameEffect: false, equippedTitle: null });
    });

    it('concluding again pays the XP again and records a new unlock', async () => {
      const h = firstPriority();
      h.quests.facts.mockResolvedValue([done]);
      await h.sync.execute();
      h.quests.facts.mockResolvedValue([undone]);
      await h.sync.execute();
      h.quests.facts.mockResolvedValue([done]);
      const { stats } = await h.sync.execute();
      expect(stats.totalXp).toBe(110);
      expect(kinds(h)).toEqual([
        'achievement',
        'achievement',
        'revoked',
        'revoked',
        'achievement',
        'achievement',
      ]);
    });

    it('the Cultivation path (6–12) is never revoked: 30 min of focus, then the session is removed', async () => {
      const h = progressHarness();
      h.sessions.facts.mockResolvedValue([{ day: TODAY, seconds: 1800, category: null }]);
      await h.sync.execute();
      expect(h.achievements.map((a) => a.index)).toEqual([6]);
      h.sessions.facts.mockResolvedValue([]);
      const { achievements, stats } = await h.sync.execute();
      expect(achievements.map((a) => a.index)).toEqual([6]);
      expect(stats.totalXp).toBe(25);
      expect(kinds(h)).not.toContain('revoked');
    });
  });

  describe('regra 3 (D5): nível e Rank', () => {
    const quests = (n: number) =>
      Array.from({ length: n }, (_, i) =>
        fact({ id: i + 1, doneOn: TODAY, base: 100, delivery: true }),
      );

    it('crossing 400 XP records level_up; falling back records level_down', async () => {
      const h = progressHarness();
      // 2 × 130 + O Despertar (25) + A Primeira Obra (50) = 335
      h.quests.facts.mockResolvedValue(quests(2));
      await h.sync.execute();
      expect(kinds(h)).not.toContain('level_up');
      h.quests.facts.mockResolvedValue(quests(3));
      expect((await h.sync.execute()).stats.level).toBe(2);
      expect(h.events.at(-1)).toMatchObject({
        kind: 'level_up',
        payload: { level: 2, fromLevel: 1 },
      });
      h.quests.facts.mockResolvedValue(quests(2));
      expect((await h.sync.execute()).stats.level).toBe(1);
      expect(h.events.at(-1)).toMatchObject({
        kind: 'level_down',
        payload: { level: 1, fromLevel: 2 },
      });
      expect(h.state).toMatchObject({ syncedLevel: 1, highestLevel: 2 });
    });

    it('the first time the rank reaches D is a promotion; falling and coming back is not', async () => {
      const h = progressHarness();
      // 25 × 130 + 25 + 50 + 50 + 100 + 100 + 250 = 3825 XP (nível 10, Rank D)
      h.quests.facts.mockResolvedValue(quests(25));
      await h.sync.execute();
      const first = h.events.find((e) => e.kind === 'rank_up');
      expect(first?.payload).toMatchObject({ rank: 1, fromRank: 0, promotion: true });
      expect(h.events.at(-1)?.kind).toBe('rank_up');
      expect(h.state.highestRank).toBe(1);

      h.quests.facts.mockResolvedValue(quests(24));
      await h.sync.execute();
      expect(h.events.at(-1)).toMatchObject({
        kind: 'rank_down',
        payload: { rank: 0, fromRank: 1 },
      });

      h.quests.facts.mockResolvedValue(quests(25));
      await h.sync.execute();
      expect(h.events.at(-1)).toMatchObject({
        kind: 'rank_up',
        payload: { rank: 1, promotion: false },
      });
    });
  });
});
