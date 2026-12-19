import { customProblem, periodBounds, type PeriodRequest } from './dashboard-periods.js';

const request = (patch: Partial<PeriodRequest> = {}): PeriodRequest => ({
  period: 'week',
  match: true,
  ...patch,
});

describe('periodBounds', () => {
  // 2026-12-18 é sexta.
  it('semana atual (segunda): de segunda até hoje, comparando os mesmos dias da anterior', () => {
    expect(periodBounds(request(), '2026-12-18', 1)).toEqual({
      start: '2026-12-14',
      end: '2026-12-18',
      compareStart: '2026-12-07',
      compareEnd: '2026-12-11',
    });
  });

  it('semana atual começando no domingo muda o início', () => {
    expect(periodBounds(request(), '2026-12-18', 0)).toMatchObject({
      start: '2026-12-13',
      compareStart: '2026-12-06',
      compareEnd: '2026-12-11',
    });
  });

  it('num domingo, a semana que começa na segunda ainda é a anterior', () => {
    // 2026-12-20 é domingo.
    expect(periodBounds(request(), '2026-12-20', 1)).toMatchObject({
      start: '2026-12-14',
      end: '2026-12-20',
      compareStart: '2026-12-07',
      compareEnd: '2026-12-13',
    });
  });

  it('sem "mesmos dias", a comparação é a semana inteira anterior', () => {
    expect(periodBounds(request({ match: false }), '2026-12-18', 1)).toMatchObject({
      compareStart: '2026-12-07',
      compareEnd: '2026-12-13',
    });
  });

  it('semana anterior compara com a semana antes dela, inteira', () => {
    expect(periodBounds(request({ period: 'lastWeek' }), '2026-12-18', 1)).toEqual({
      start: '2026-12-07',
      end: '2026-12-13',
      compareStart: '2026-11-30',
      compareEnd: '2026-12-06',
    });
  });

  it('mês atual compara os mesmos dias decorridos do mês anterior', () => {
    expect(periodBounds(request({ period: 'month' }), '2026-12-18', 1)).toEqual({
      start: '2026-12-01',
      end: '2026-12-18',
      compareStart: '2026-11-01',
      compareEnd: '2026-11-18',
    });
  });

  it('B6: em 31/03 o mês atual compara 01/02 a 28/02 e não invade março', () => {
    expect(periodBounds(request({ period: 'month' }), '2026-03-31', 1)).toEqual({
      start: '2026-03-01',
      end: '2026-03-31',
      compareStart: '2026-02-01',
      compareEnd: '2026-02-28',
    });
  });

  it('B6: ano bissexto, fevereiro de 29 dias', () => {
    expect(periodBounds(request({ period: 'month' }), '2028-03-31', 1)).toMatchObject({
      compareStart: '2028-02-01',
      compareEnd: '2028-02-29',
    });
  });

  it('mês atual sem "mesmos dias" compara o mês anterior inteiro', () => {
    expect(periodBounds(request({ period: 'month', match: false }), '2026-12-18', 1)).toMatchObject(
      { compareStart: '2026-11-01', compareEnd: '2026-11-30' },
    );
  });

  it('mês anterior atravessa a virada do ano', () => {
    expect(periodBounds(request({ period: 'lastMonth' }), '2026-01-10', 1)).toEqual({
      start: '2025-12-01',
      end: '2025-12-31',
      compareStart: '2025-11-01',
      compareEnd: '2025-11-30',
    });
  });

  it('personalizado compara com o intervalo de mesmo tamanho logo antes', () => {
    expect(
      periodBounds(
        request({ period: 'custom', start: '2026-12-10', end: '2026-12-16' }),
        '2026-12-18',
        1,
      ),
    ).toEqual({
      start: '2026-12-10',
      end: '2026-12-16',
      compareStart: '2026-12-03',
      compareEnd: '2026-12-09',
    });
  });

  it('a comparação nunca passa do dia anterior ao início, em qualquer período', () => {
    for (const day of ['2026-01-31', '2026-03-31', '2026-05-31', '2026-12-31', '2028-03-31']) {
      for (const period of ['week', 'month'] as const) {
        const b = periodBounds(request({ period }), day, 1);
        expect(b.compareEnd < b.start).toBe(true);
      }
    }
  });
});

describe('customProblem', () => {
  it('aceita de 1 a 366 dias terminando até hoje', () => {
    expect(customProblem('2026-12-18', '2026-12-18', '2026-12-18')).toBeNull();
    expect(customProblem('2025-12-18', '2026-12-18', '2026-12-18')).toBeNull();
  });

  it('367 dias passa do limite', () => {
    expect(customProblem('2025-12-17', '2026-12-18', '2026-12-18')).toBe('limit');
    expect(customProblem('2025-11-14', '2026-12-18', '2026-12-18')).toBe('limit');
  });

  it('fim antes do início, data inválida ou fim no futuro são inválidos', () => {
    expect(customProblem('2026-12-18', '2026-12-10', '2026-12-18')).toBe('invalid');
    expect(customProblem('2026-02-30', '2026-12-10', '2026-12-18')).toBe('invalid');
    expect(customProblem('2026-12-10', '2026-12-19', '2026-12-18')).toBe('invalid');
  });
});
