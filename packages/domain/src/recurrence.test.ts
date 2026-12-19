import { add } from './dates.js';
import { occurrencesBetween, occursOn, type SeriesRule } from './recurrence.js';

// 2026-12-16 é quarta-feira.
const wednesday = '2026-12-16';
const rule = (partial: Partial<SeriesRule>): SeriesRule => ({
  freq: 'daily',
  first: wednesday,
  until: null,
  skip: [],
  days: [],
  ...partial,
});

describe('recurrence', () => {
  it('weekly from a Wednesday occurs only on Wednesdays, from first, before until and outside skip', () => {
    const series = rule({
      freq: 'weekly',
      skip: [add(wednesday, 14)],
      until: add(wednesday, 28),
    });
    expect(occursOn(series, add(wednesday, -7))).toBe(false);
    expect(occursOn(series, wednesday)).toBe(true);
    expect(occursOn(series, add(wednesday, 1))).toBe(false);
    expect(occursOn(series, add(wednesday, 7))).toBe(true);
    expect(occursOn(series, add(wednesday, 14))).toBe(false);
    expect(occursOn(series, add(wednesday, 21))).toBe(true);
    expect(occursOn(series, add(wednesday, 28))).toBe(false);
    expect(occurrencesBetween(series, add(wednesday, -10), add(wednesday, 40))).toEqual([
      wednesday,
      add(wednesday, 7),
      add(wednesday, 21),
    ]);
  });

  it('daily occurs every day from first', () => {
    expect(occurrencesBetween(rule({}), add(wednesday, -1), add(wednesday, 2))).toHaveLength(3);
  });

  it('workdays skips Saturday and Sunday', () => {
    expect(occurrencesBetween(rule({ freq: 'workdays' }), wednesday, add(wednesday, 6))).toEqual([
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-21',
      '2026-12-22',
    ]);
  });

  it('days occurs on the chosen weekdays', () => {
    const series = rule({ freq: 'days', days: [1, 5] });
    expect(occurrencesBetween(series, wednesday, add(wednesday, 6))).toEqual([
      '2026-12-18',
      '2026-12-21',
    ]);
  });
});
