import { clock, dur, fmt, pct, rate } from './format.js';

describe('format', () => {
  it('formats days as dd/mm or dd/mm/aaaa', () => {
    expect(fmt('2026-12-08')).toBe('08/12');
    expect(fmt('2026-12-08', true)).toBe('08/12/2026');
    expect(fmt(null)).toBe('Sem data');
    expect(fmt('')).toBe('Sem data');
  });

  it('formats the clock as mm:ss or h:mm:ss', () => {
    expect(clock(0)).toBe('00:00');
    expect(clock(1500)).toBe('25:00');
    expect(clock(3725)).toBe('1:02:05');
  });

  it('formats durations without extra spaces (B18)', () => {
    expect(dur(3605)).toBe('1h 5s');
    expect(dur(3600)).toBe('1h');
    expect(dur(0)).toBe('0min');
    expect(dur(45)).toBe('45s');
    expect(dur(60)).toBe('1min');
    expect(dur(125)).toBe('2min 5s');
    expect(dur(3725)).toBe('1h 2min 5s');
    expect(dur(-125)).toBe('−2min 5s');
    for (const s of [1, 59, 61, 3599, 3601, 7260, 90061]) {
      expect(dur(s)).not.toMatch(/ {2}|^ | $/);
    }
  });

  it('rounds percentages and shows a dash without a base', () => {
    expect(pct(1, 3)).toBe(33);
    expect(pct(2, 3)).toBe(67);
    expect(pct(5, 0)).toBe(0);
    expect(rate(1, 2)).toBe('50%');
    expect(rate(1, 0)).toBe('—');
  });
});
