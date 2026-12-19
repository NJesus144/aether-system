import {
  breakLimit,
  firstFree,
  focusLimit,
  freeSlot,
  isLongBreak,
  modeHint,
  overlaps,
  runElapsed,
  runPaused,
  type FocusPrefs,
} from './focus.js';

const prefs: FocusPrefs = { focusMin: 40, shortBreakMin: 7, longBreakMin: 20, longBreakEvery: 4 };

describe('focus', () => {
  it('limits each mode (Clássico 25, Deep Work 50, Imersão 90, Personalizado, livre)', () => {
    expect([0, 1, 2, 3, 4].map((m) => focusLimit(m, prefs))).toEqual([1500, 3000, 5400, 2400, 0]);
  });

  it('short breaks per mode and a manual break in the free mode', () => {
    expect([0, 1, 2, 3, 4].map((m) => breakLimit(m, 1, prefs))).toEqual([300, 600, 900, 420, 0]);
  });

  it('long break every N complete cycles (never at cycle 0)', () => {
    expect(isLongBreak(0, prefs)).toBe(false);
    expect(isLongBreak(4, prefs)).toBe(true);
    expect(breakLimit(0, 8, prefs)).toBe(1200);
    expect(breakLimit(0, 5, prefs)).toBe(300);
  });

  it('describes the modes', () => {
    expect(modeHint(0, prefs)).toBe('25 + 5 min');
    expect(modeHint(3, prefs)).toBe('40 + 7 min');
    expect(modeHint(4, prefs)).toBe('Sem limite');
  });

  it('counts time by timestamps, adding previous parts and excluding pauses', () => {
    const run = { offsetSec: 60, spentMs: 30_500, resumedAt: 1_000, pausedMs: 0, pausedAt: null };
    expect(runElapsed(run, 11_000)).toBe(60 + 40);
    const paused = { ...run, resumedAt: null, pausedMs: 2_000, pausedAt: 5_000 };
    expect(runElapsed(paused, 99_000)).toBe(90);
    expect(runPaused(paused, 8_000)).toBe(5);
  });

  it('B14: detects overlaps using the real end of each block', () => {
    expect(overlaps([[3600, 5400]], 5400, 600)).toBe(false);
    expect(overlaps([[3600, 5400]], 4500, 1800)).toBe(true);
  });

  it('pushes a session after the blocks it would touch, and gives up past the end of the day', () => {
    const blocks = [
      [25_200, 27_000],
      [27_000, 28_800],
    ] as const;
    expect(firstFree(blocks, 25_200, 1800)).toBe(28_800);
    expect(firstFree([[0, 86_000]], 0, 1000)).toBe(-1);
  });

  it('a timer session that no longer fits after its start falls back to the first free time', () => {
    expect(freeSlot([[80_000, 86_400]], 85_000, 600)).toBe(0);
    expect(freeSlot([[0, 86_400]], 1000, 60)).toBe(-1);
  });
});
