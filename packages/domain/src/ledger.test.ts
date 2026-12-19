import { add, weekStart } from './dates.js';
import { deferrals, ledger } from './ledger.js';
import { facts, quest } from './test-facts.js';

const today = '2026-12-18';
const options = { today, weekStart: 1 };

describe('ledger', () => {
  it('starts empty at level 1, rank E', () => {
    const stats = ledger(facts(), options);
    expect(stats).toMatchObject({ totalXp: 0, level: 1, levelXp: 0, rank: 0, weeks: [] });
    expect(stats.secrets).toEqual([false, false, false, false, false]);
  });

  it('pays base + priority + full plan for the only priority done on a planned day', () => {
    const stats = ledger(
      facts({
        quests: [quest({ id: 1, day: today, doneOn: today, priority: true })],
        dayPlans: [{ day: today, priorityIds: [1], rest: false, dailyGoalMin: 0 }],
      }),
      options,
    );
    expect(stats.xpByDay).toEqual({ [today]: 60 });
    expect(stats.counts).toMatchObject({ quests: 1, fullDays: 1 });
  });

  it('pays delivery, review and frozen base, and ignores removed quests', () => {
    const stats = ledger(
      facts({
        quests: [
          quest({ id: 1, day: today, doneOn: today, base: 40, estimateMin: 120, delivery: true }),
          quest({ id: 2, day: today, doneOn: today, removed: true }),
        ],
        reviews: [today],
      }),
      options,
    );
    expect(stats.totalXp).toBe(40 + 30 + 10);
    expect(stats.counts).toMatchObject({ quests: 1, deliveries: 1 });
  });

  it('does not count a full day when an original priority was cancelled (D6)', () => {
    const stats = ledger(
      facts({
        quests: [
          quest({ id: 1, day: today, doneOn: today, priority: true }),
          quest({ id: 2, day: today, priority: true, cancelled: true }),
        ],
        dayPlans: [{ day: today, priorityIds: [1, 2], rest: false, dailyGoalMin: 0 }],
      }),
      options,
    );
    expect(stats.totalXp).toBe(30);
    expect(stats.counts.fullDays).toBe(0);
  });

  it('does not count a full day when an original priority was removed or deferred (D6)', () => {
    const tomorrow = add(today, 1);
    const stats = ledger(
      facts({
        quests: [
          quest({ id: 1, day: today, doneOn: today, priority: true }),
          quest({ id: 2, day: today, doneOn: today, priority: true, removed: true }),
          quest({
            id: 3,
            day: tomorrow,
            priority: true,
            moves: [{ from: today, to: tomorrow, kind: 'reschedule' }],
          }),
        ],
        dayPlans: [{ day: today, priorityIds: [1, 2, 3], rest: false, dailyGoalMin: 0 }],
      }),
      options,
    );
    expect(stats.counts.fullDays).toBe(0);
  });

  it('pays a weekly goal once per category and week', () => {
    const week = weekStart(today, 1);
    const stats = ledger(
      facts({
        sessions: [
          { day: week, seconds: 3599, category: 'a' },
          { day: add(week, 1), seconds: 1, category: 'a' },
          { day: add(week, 2), seconds: 3600, category: 'a' },
        ],
        goals: [{ category: 'a', minutes: 60, startWeek: week, repeat: true, endWeek: null }],
      }),
      options,
    );
    expect(stats.totalXp).toBe(50);
    expect(stats.xpByDay[add(week, 1)]).toBe(50);
    expect(stats.goalsMet).toEqual([`${week}|a`]);
  });

  it('counts a consistent week with four of five planned days fulfilled', () => {
    const start = weekStart(add(today, -7), 1);
    const quests = [0, 1, 2, 3, 4].map((i) =>
      quest({
        id: i,
        day: add(start, i),
        doneOn: i < 4 ? add(start, i) : null,
        priority: true,
        estimateMin: 15,
      }),
    );
    const dayPlans = quests.map((q) => ({
      day: q.day ?? '',
      priorityIds: [q.id],
      rest: false,
      dailyGoalMin: 0,
    }));
    const stats = ledger(facts({ quests, dayPlans }), options);
    expect(stats.weeks[0]).toMatchObject({ week: start, planned: 5, met: 4, pass: true });
    expect(stats.counts.consistentWeeks).toBe(1);
  });

  describe('deferrals (B3)', () => {
    it('does not count a late quest completed today as deferred', () => {
      const late = quest({
        id: 1,
        day: today,
        doneOn: today,
        moves: [{ from: add(today, -5), to: today, kind: 'completion' }],
      });
      expect(deferrals(late)).toEqual([]);
      expect(ledger(facts({ quests: [late] }), options).secrets[1]).toBe(false);
    });

    it('does not let completion moves add up to the chain breaker secret', () => {
      const q = quest({
        id: 1,
        day: today,
        doneOn: today,
        moves: [
          { from: add(today, -9), to: add(today, -8), kind: 'reschedule' },
          { from: add(today, -8), to: add(today, -7), kind: 'reschedule' },
          { from: add(today, -7), to: today, kind: 'completion' },
        ],
      });
      expect(deferrals(q)).toHaveLength(2);
      expect(ledger(facts({ quests: [q] }), options).secrets[1]).toBe(false);
    });

    it('satisfies the chain breaker after deferring from 3 distinct dates and completing', () => {
      const start = add(today, -3);
      const moves = [0, 1, 2].map((i) => ({
        from: add(start, i),
        to: add(start, i + 1),
        kind: 'reschedule' as const,
      }));
      const pending = quest({ id: 1, day: today, moves });
      expect(ledger(facts({ quests: [pending] }), options).secrets[1]).toBe(false);
      const done = { ...pending, doneOn: today };
      expect(ledger(facts({ quests: [done] }), options).secrets[1]).toBe(true);
    });
  });

  it('detects the hero return after 7 full days without activity', () => {
    const q = (id: number, day: string) => quest({ id, day, doneOn: day });
    expect(ledger(facts({ quests: [q(1, add(today, -8)), q(2, today)] }), options).secrets[0]).toBe(
      true,
    );
    expect(ledger(facts({ quests: [q(1, add(today, -7)), q(2, today)] }), options).secrets[0]).toBe(
      false,
    );
  });

  it('detects theory, practice and delivery in the same week and category', () => {
    const quests = [
      quest({ id: 1, doneOn: today, category: 'c', typeIndex: 0 }),
      quest({ id: 2, doneOn: today, category: 'c', typeIndex: 1 }),
      quest({ id: 3, doneOn: today, category: 'c', typeIndex: 2, delivery: true }),
    ];
    expect(ledger(facts({ quests }), options).secrets[2]).toBe(true);
    const other = quests.map((q, i) => (i === 2 ? { ...q, category: 'd' } : q));
    expect(ledger(facts({ quests: other }), options).secrets[2]).toBe(false);
  });

  it('adds achievement XP by rarity', () => {
    const stats = ledger(
      facts({
        achievements: [
          { index: 0, day: today },
          { index: 35, day: today },
        ],
      }),
      options,
    );
    expect(stats.totalXp).toBe(25 + 1000);
  });

  it('reaches level 10 and rank D with 3625 XP, keeping the excess', () => {
    const quests = Array.from({ length: 36 }, (_, id) =>
      quest({ id, day: today, doneOn: today, estimateMin: 130 }),
    );
    const stats = ledger(facts({ quests, achievements: [{ index: 0, day: today }] }), options);
    expect(stats).toMatchObject({ totalXp: 3625, level: 10, levelXp: 25, rank: 1 });
  });
});
