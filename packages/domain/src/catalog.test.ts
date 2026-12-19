import { ACHIEVEMENTS, group, isPermanent, titles } from './catalog.js';
import { FOCUS_MODE_NAMES, GROUPS, GROUP_CUTS, NEEDS, RARITY_PRIZES } from './tables.js';

describe('catalog', () => {
  it('has 36 achievements, 7 groups and 15 titles', () => {
    expect(ACHIEVEMENTS).toHaveLength(36);
    expect(GROUPS).toHaveLength(7);
    expect(GROUP_CUTS.at(-1)).toBe(36);
    expect(titles()).toHaveLength(15);
    expect(NEEDS).toHaveLength(29);
    expect(RARITY_PRIZES).toEqual([25, 50, 100, 250, 500, 1000]);
  });

  it('keeps the V8 texts and links each title to its achievement', () => {
    expect(ACHIEVEMENTS[0]).toEqual({
      name: 'O Despertar',
      requirement: '1 quest',
      story: 'O sistema reconheceu sua presença. Sua primeira missão ficou registrada.',
      rarity: 'Comum',
      title: 'O Desperto',
    });
    expect(ACHIEVEMENTS[1].title).toBeNull();
    expect(titles()[0]).toEqual({ title: 'O Desperto', achievement: 0 });
    expect(titles().at(-1)).toEqual({ title: 'Aquele que Desafiou os Céus', achievement: 35 });
    expect(ACHIEVEMENTS[30].name).toBe('Rompedor de Correntes');
  });

  it('groups achievements by the V8 cuts', () => {
    expect([0, 5, 6, 12, 13, 18, 19, 24, 25, 28, 29, 33, 34, 35].map(group)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
    ]);
  });

  it('marks only the cultivation path as permanent (D4)', () => {
    const permanent = ACHIEVEMENTS.map((_, i) => i).filter(isPermanent);
    expect(permanent).toEqual([6, 7, 8, 9, 10, 11, 12]);
  });

  it('has no test focus mode (D8)', () => {
    expect(FOCUS_MODE_NAMES).toEqual([
      'Clássico',
      'Deep Work',
      'Imersão',
      'Personalizado',
      'Cronômetro livre',
    ]);
  });
});
