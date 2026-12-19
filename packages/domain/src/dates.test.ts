import { add, dow, isValidDate, range, span, todayIn, weekStart } from './dates.js';

describe('dates', () => {
  it('adds days across months and years', () => {
    expect(add('2026-12-31', 1)).toBe('2027-01-01');
    expect(add('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('returns the weekday (0 = Sunday)', () => {
    expect(dow('2026-12-20')).toBe(0);
    expect(dow('2026-12-16')).toBe(3);
  });

  it('counts both ends in span and range', () => {
    expect(span('2026-12-18', '2026-12-18')).toBe(1);
    expect(span('2026-12-01', '2026-12-10')).toBe(10);
    expect(range('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(range('2026-12-02', '2026-12-01')).toEqual([]);
  });

  it('finds the start of the week for the configured first day', () => {
    // 2026-12-18 é sexta-feira.
    expect(weekStart('2026-12-18', 1)).toBe('2026-12-14');
    expect(weekStart('2026-12-18', 0)).toBe('2026-12-13');
    expect(weekStart('2026-12-14', 1)).toBe('2026-12-14');
    expect(weekStart('2026-12-20', 1)).toBe('2026-12-14');
  });

  it('validates calendar dates', () => {
    expect(isValidDate('2026-02-28')).toBe(true);
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(isValidDate('2026-2-3')).toBe(false);
    expect(isValidDate('1999-01-01')).toBe(false);
  });

  it('gives the local day in the time zone, not in UTC', () => {
    const now = new Date('2026-12-19T02:30:00Z');
    expect(todayIn('America/Sao_Paulo', now)).toBe('2026-12-18');
    expect(todayIn('UTC', now)).toBe('2026-12-19');
    expect(todayIn('Asia/Tokyo', new Date('2026-12-31T15:30:00Z'))).toBe('2027-01-01');
  });
});
