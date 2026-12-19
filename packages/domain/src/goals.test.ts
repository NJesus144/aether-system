import { goalActiveIn, goalIsDead, goalSeconds, goalsOverlap } from './goals.js';

const goal = (startWeek: string, endWeek: string | null = null, repeat = true) => ({
  startWeek,
  endWeek,
  repeat,
});

describe('goalActiveIn (regra 3)', () => {
  it('repeats from the start week until the end week (exclusive)', () => {
    const g = goal('2026-11-02', '2026-11-16');
    expect(goalActiveIn(g, '2026-10-26')).toBe(false);
    expect(goalActiveIn(g, '2026-11-02')).toBe(true);
    expect(goalActiveIn(g, '2026-11-09')).toBe(true);
    expect(goalActiveIn(g, '2026-11-16')).toBe(false);
  });

  it('a one-week goal only counts in its week', () => {
    const g = goal('2026-11-02', null, false);
    expect(goalActiveIn(g, '2026-11-02')).toBe(true);
    expect(goalActiveIn(g, '2026-11-09')).toBe(false);
  });
});

describe('goalsOverlap', () => {
  it('ignores dead goals and finds repeating goals that are still open', () => {
    expect(
      goalsOverlap(goal('2026-11-02', '2026-11-02'), { startWeek: '2026-11-02', repeat: true }),
    ).toBe(false);
    expect(goalsOverlap(goal('2026-11-02'), { startWeek: '2026-11-09', repeat: true })).toBe(true);
  });

  it('a finished goal does not collide with a later one', () => {
    expect(
      goalsOverlap(goal('2026-10-05', '2026-11-02'), { startWeek: '2026-11-02', repeat: true }),
    ).toBe(false);
  });

  it('two one-week goals collide only in the same week', () => {
    const one = goal('2026-11-02', null, false);
    expect(goalsOverlap(one, { startWeek: '2026-11-02', repeat: false })).toBe(true);
    expect(goalsOverlap(one, { startWeek: '2026-11-09', repeat: false })).toBe(false);
  });
});

describe('goalIsDead', () => {
  it('is true when it ends in the week it starts', () => {
    expect(goalIsDead(goal('2026-11-02', '2026-11-02'))).toBe(true);
    expect(goalIsDead(goal('2026-11-02', '2026-11-09'))).toBe(false);
  });
});

describe('goalSeconds', () => {
  it('sums the category time inside the week only', () => {
    const sessions = [
      { day: '2026-11-01', seconds: 100, category: 1 },
      { day: '2026-11-02', seconds: 200, category: 1 },
      { day: '2026-11-08', seconds: 300, category: 1 },
      { day: '2026-11-03', seconds: 400, category: 2 },
      { day: '2026-11-09', seconds: 500, category: 1 },
    ];
    expect(goalSeconds(sessions, 1, '2026-11-02', '2026-11-08')).toBe(500);
  });
});
