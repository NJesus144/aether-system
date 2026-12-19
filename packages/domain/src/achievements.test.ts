import {
  nextAchievements,
  ratio,
  reconcileAchievements,
  requirements,
  type AchievementStats,
} from './achievements.js';
import { add } from './dates.js';
import { ledger, type AchievementFact, type LedgerFacts } from './ledger.js';
import { facts, quest } from './test-facts.js';

const today = '2026-12-18';
const options = { today, weekStart: 1 };
const DESPERTAR = 0;
const PRIMEIRO_CULTIVO = 6;
const PRECISAO_ABSOLUTA = 25;
const ROMPEDOR = 30;

/** Aplica o reconcile como o chamador fará: calcula, reconcilia e recalcula com as conquistas novas. */
function settle(base: LedgerFacts) {
  const before = ledger(base, options);
  const result = reconcileAchievements(before, base.achievements, today);
  const after = ledger({ ...base, achievements: result.achievements }, options);
  return { result, stats: after, achievements: result.achievements };
}

function priorityDay(done: boolean, achievements: AchievementFact[] = []): LedgerFacts {
  return facts({
    quests: [quest({ id: 1, day: today, doneOn: done ? today : null, priority: true })],
    dayPlans: [{ day: today, priorityIds: [1], rest: false, dailyGoalMin: 0 }],
    achievements,
  });
}

function emptyStats(): AchievementStats {
  return {
    counts: { quests: 0, focusSeconds: 0, consistentWeeks: 0, deliveries: 0, fullDays: 0 },
    secrets: [false, false, false, false, false],
  };
}

describe('achievements', () => {
  describe('reconcileAchievements (D4, D5)', () => {
    it('unlocks O Despertar and Precisão Absoluta for the first priority: 110 XP', () => {
      const { result, stats } = settle(priorityDay(true));
      expect(result.unlock).toEqual([DESPERTAR, PRECISAO_ABSOLUTA]);
      expect(result.revoke).toEqual([]);
      expect(stats.totalXp).toBe(20 + 10 + 30 + 25 + 25);
    });

    it('revokes both when the completion is undone, back to 0 XP and level 1', () => {
      const first = settle(priorityDay(true));
      const undone = settle(priorityDay(false, first.achievements));
      expect(undone.result.unlock).toEqual([]);
      expect(undone.result.revoke).toEqual([DESPERTAR, PRECISAO_ABSOLUTA]);
      expect(undone.achievements).toEqual([]);
      expect(undone.stats).toMatchObject({ totalXp: 0, level: 1, rank: 0 });
    });

    it('unlocks both again when redone, back to 110 XP', () => {
      const first = settle(priorityDay(true));
      const undone = settle(priorityDay(false, first.achievements));
      const redone = settle(priorityDay(true, undone.achievements));
      expect(redone.result.unlock).toEqual([DESPERTAR, PRECISAO_ABSOLUTA]);
      expect(redone.stats.totalXp).toBe(110);
    });

    it('keeps Primeiro Cultivo after a session is removed (permanent)', () => {
      const sessions = [
        { day: today, seconds: 1200, category: null },
        { day: today, seconds: 900, category: null },
      ];
      const first = settle(facts({ sessions }));
      expect(first.result.unlock).toEqual([PRIMEIRO_CULTIVO]);
      const after = settle(
        facts({ sessions: sessions.slice(0, 1), achievements: first.achievements }),
      );
      expect(after.result.revoke).toEqual([]);
      expect(after.achievements).toEqual([{ index: PRIMEIRO_CULTIVO, day: today }]);
      expect(after.stats.totalXp).toBe(25);
    });

    it('revokes a secret when its condition no longer holds', () => {
      const moves = [0, 1, 2].map((i) => ({
        from: add(today, i - 3),
        to: add(today, i - 2),
        kind: 'reschedule' as const,
      }));
      const done = settle(facts({ quests: [quest({ id: 1, day: today, doneOn: today, moves })] }));
      expect(done.result.unlock).toContain(ROMPEDOR);
      const undone = settle(
        facts({ quests: [quest({ id: 1, day: today, moves })], achievements: done.achievements }),
      );
      expect(undone.result.revoke).toContain(ROMPEDOR);
    });

    it('needs a single pass: achievement XP changes no requirement', () => {
      const base = priorityDay(true);
      const once = settle(base);
      const again = reconcileAchievements(
        ledger({ ...base, achievements: once.achievements }, options),
        once.achievements,
        today,
      );
      expect(again.unlock).toEqual([]);
      expect(again.revoke).toEqual([]);
    });

    it('keeps the original unlock day of achievements that still hold', () => {
      const earlier = add(today, -3);
      const { achievements } = settle(priorityDay(true, [{ index: DESPERTAR, day: earlier }]));
      expect(achievements).toEqual([
        { index: DESPERTAR, day: earlier },
        { index: PRECISAO_ABSOLUTA, day: today },
      ]);
    });
  });

  describe('requirements', () => {
    it('has one bar for path achievements, in the path unit', () => {
      const stats = emptyStats();
      stats.counts.focusSeconds = 900;
      expect(requirements(PRIMEIRO_CULTIVO, stats)).toEqual([
        { kind: 'focusSeconds', need: 1800, value: 900 },
      ]);
      expect(ratio(PRIMEIRO_CULTIVO, stats)).toBe(0.5);
    });

    it('reads secrets as 0 or 1', () => {
      const stats = emptyStats();
      stats.secrets[1] = true;
      expect(requirements(ROMPEDOR, stats)).toEqual([{ kind: 'secret', need: 1, value: 1 }]);
    });

    it('has one bar per requirement in the legendary feats, ratio by the lowest', () => {
      const stats = emptyStats();
      stats.counts = {
        quests: 1000,
        focusSeconds: 3600000,
        consistentWeeks: 52,
        deliveries: 50,
        fullDays: 50,
      };
      expect(requirements(34, stats).map((r) => r.kind)).toEqual([
        'focusSeconds',
        'quests',
        'deliveries',
        'consistentWeeks',
      ]);
      expect(requirements(35, stats)).toHaveLength(5);
      expect(ratio(34, stats)).toBe(1);
      expect(ratio(35, stats)).toBe(0.5);
    });
  });

  describe('nextAchievements', () => {
    it('lists public achievements not won, by progress, without secrets', () => {
      const stats = emptyStats();
      stats.counts.quests = 5;
      stats.counts.focusSeconds = 1700;
      stats.secrets = [true, true, true, true, true];
      expect(nextAchievements(stats, [DESPERTAR], 3)).toEqual([PRIMEIRO_CULTIVO, 1, 2]);
    });
  });
});
