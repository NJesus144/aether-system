import { RANKS } from './tables.js';
import { levelExcess, levelOf, rankOf, xpBase, xpQuest } from './xp.js';

describe('xp', () => {
  it('derives the base XP from the estimate', () => {
    expect([null, 0, 15, 16, 30, 31, 60, 61, 90, 91, 120, 121].map(xpBase)).toEqual([
      20, 20, 10, 20, 20, 40, 40, 60, 60, 80, 80, 100,
    ]);
  });

  it('adds priority and delivery bonuses to the frozen base', () => {
    expect(xpQuest({ base: 40, estimateMin: 120, priority: true, delivery: true })).toBe(80);
    expect(xpQuest({ base: null, estimateMin: 0, priority: false, delivery: false })).toBe(20);
    expect(xpQuest({ base: null, estimateMin: 90, priority: true, delivery: false })).toBe(70);
  });

  it('uses 400 XP per level and keeps the excess', () => {
    expect(levelOf(0)).toBe(1);
    expect(levelOf(399)).toBe(1);
    expect(levelOf(400)).toBe(2);
    expect(levelExcess(400)).toBe(0);
    expect(levelExcess(3625)).toBe(25);
  });

  it('maps levels to ranks', () => {
    expect(RANKS[rankOf(1)]).toBe('E');
    expect(RANKS[rankOf(9)]).toBe('E');
    expect(RANKS[rankOf(10)]).toBe('D');
    expect(RANKS[rankOf(30)]).toBe('B');
    expect(RANKS[rankOf(75)]).toBe('SS');
    expect(RANKS[rankOf(150)]).toBe('SSS');
  });
});
