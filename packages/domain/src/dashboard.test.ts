import { indicatorDelta, indicatorNote, indicatorValue } from './dashboard.js';

describe('indicatorValue', () => {
  it('mostra "—" quando não há valor, nunca 0%', () => {
    expect(indicatorValue(null, 'completion')).toBe('—');
    expect(indicatorValue(null, 'focus')).toBe('—');
  });

  it('formata tempo, taxas e contagens', () => {
    expect(indicatorValue(7200, 'focus')).toBe('2h');
    expect(indicatorValue(0, 'focus')).toBe('0min');
    expect(indicatorValue(76, 'completion')).toBe('76%');
    expect(indicatorValue(0, 'priorities')).toBe('0%');
    expect(indicatorValue(5, 'activeDays')).toBe('5');
  });
});

describe('indicatorDelta', () => {
  it('Foco: 2h contra 1h é +100%', () => {
    expect(indicatorDelta(7200, 3600, 'focus')).toBe('+100%');
    expect(indicatorNote(7200, 3600, 'focus')).toBe('+100% · ant. 1h');
  });

  it('Foco sem valor anterior mostra a diferença em tempo', () => {
    expect(indicatorDelta(3600, 0, 'focus')).toBe('+1h');
  });

  it('taxas variam em pontos percentuais', () => {
    expect(indicatorDelta(76, 81, 'completion')).toBe('-5 p.p.');
    expect(indicatorDelta(90, 82, 'priorities')).toBe('+8 p.p.');
  });

  it('Concluídas sem mudança é 0% e sem valor anterior é a diferença simples', () => {
    expect(indicatorDelta(13, 13, 'done')).toBe('0%');
    expect(indicatorDelta(4, 0, 'done')).toBe('+4');
    expect(indicatorDelta(2, 5, 'deferred')).toBe('-60%');
  });

  it('contagens sem taxa usam a diferença', () => {
    expect(indicatorDelta(5, 5, 'activeDays')).toBe('0');
    expect(indicatorDelta(3, 1, 'deliveries')).toBe('+2');
  });

  it('sem um dos valores é "—"', () => {
    expect(indicatorDelta(null, 50, 'completion')).toBe('—');
    expect(indicatorDelta(50, null, 'completion')).toBe('—');
    expect(indicatorNote(50, null, 'completion')).toBe('— · ant. —');
  });
});
