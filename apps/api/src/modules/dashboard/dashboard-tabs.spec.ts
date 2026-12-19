import {
  analyze,
  categoryDetail,
  estimateErrors,
  Ledger,
  NO_FILTERS,
  obstacles,
  type DashboardData,
  type Filters,
  type MoveData,
  type QuestData,
  type ReviewData,
  type SessionData,
} from './dashboard-analytics.js';
import {
  chartWithErrors,
  completion,
  concentration,
  deferredTasks,
  deliveries,
  reflections,
  typeDetail,
  typeShares,
} from './dashboard-tabs.js';

// 2026-12-18 é sexta; com a semana na segunda, a semana atual é 14/12 a 20/12.
const TODAY = '2026-12-18';
const WEEK = '2026-12-14';
const LAST_WEEK = '2026-12-07';

let seq = 0;
const quest = (patch: Partial<QuestData> = {}): QuestData => ({
  id: ++seq,
  title: `Quest ${seq}`,
  date: TODAY,
  estimateMin: null,
  categoryId: 1,
  typeId: null,
  priority: false,
  delivery: false,
  reference: '',
  doneOn: null,
  cancelled: false,
  removed: false,
  started: false,
  moves: [],
  ...patch,
});
const move = (patch: Partial<MoveData> = {}): MoveData => ({
  from: '2026-12-15',
  to: '2026-12-16',
  kind: 'reschedule',
  priority: false,
  estimateMin: null,
  reasonId: null,
  note: '',
  ...patch,
});
const session = (day: string, seconds: number, patch: Partial<SessionData> = {}): SessionData => ({
  id: ++seq,
  questId: null,
  day,
  seconds,
  categoryId: 1,
  typeId: null,
  manual: false,
  startSec: 36000,
  interrupted: false,
  pauses: 0,
  ...patch,
});
const review = (day: string, patch: Partial<ReviewData> = {}): ReviewData => ({
  day,
  rating: 4,
  wentWell: '',
  hindered: '',
  changeTomorrow: '',
  items: [],
  ...patch,
});

function build(patch: Partial<DashboardData> = {}): Ledger {
  return new Ledger({
    today: TODAY,
    weekStart: 1,
    restDays: [0],
    dailyGoalMin: 0,
    quests: [],
    sessions: [],
    plans: [],
    reviews: [],
    goals: [],
    categories: [
      { id: 1, name: 'Engenharia de IA', color: '#6ccfff' },
      { id: 2, name: 'AWS', color: '#f5be68' },
    ],
    reasons: [
      { id: 1, name: 'Falta de tempo' },
      { id: 2, name: 'Cansaço' },
    ],
    typePositions: { 1: 0, 2: 1 },
    types: [
      { id: 1, name: 'Estudo teórico', position: 0 },
      { id: 2, name: 'Prática', position: 1 },
    ],
    ...patch,
  });
}

const run = (ledger: Ledger, from = WEEK, to = TODAY, filters: Filters = NO_FILTERS) =>
  analyze(ledger, from, to, filters);

describe('plannedActual (chart)', () => {
  it('uma barra por dia no período de até 7 dias, com o previsto e o realizado de cada um', () => {
    const q = quest({ estimateMin: 60, date: '2026-12-15' });
    const ledger = build({
      quests: [q],
      sessions: [session('2026-12-15', 1800, { questId: q.id })],
    });
    const chart = chartWithErrors(ledger, run(ledger), NO_FILTERS);
    expect(chart.daily).toBe(true);
    expect(chart.bins).toHaveLength(5);
    expect(chart.bins[1]).toMatchObject({
      day: '2026-12-15',
      plannedSeconds: 3600,
      actualSeconds: 1800,
    });
    expect(chart).toMatchObject({
      plannedSeconds: 3600,
      actualSeconds: 1800,
      differenceSeconds: -1800,
      withoutEstimate: 0,
    });
  });

  it('período maior que 7 dias agrupa por semana e guarda os dias de cada barra', () => {
    const ledger = build({ sessions: [session('2026-12-09', 600), session('2026-12-16', 300)] });
    const chart = chartWithErrors(ledger, run(ledger, '2026-12-07', TODAY), NO_FILTERS);
    expect(chart.daily).toBe(false);
    expect(chart.bins.map((b) => [b.day, b.actualSeconds, b.days.length])).toEqual([
      [LAST_WEEK, 600, 7],
      [WEEK, 300, 5],
    ]);
  });

  it('conta as quests sem estimativa e avisa quando tudo o que tinha estimativa foi concluído', () => {
    const fast = quest({ estimateMin: 60, doneOn: TODAY });
    const none = quest();
    const ledger = build({
      quests: [fast, none],
      sessions: [session(TODAY, 1200, { questId: fast.id })],
    });
    const chart = chartWithErrors(ledger, run(ledger), NO_FILTERS);
    expect(chart.withoutEstimate).toBe(1);
    expect(chart.differenceSeconds).toBe(1200 - 3600);
    expect(chart.allEstimatedDone).toBe(true);
    const open = build({ quests: [quest({ estimateMin: 60 })] });
    expect(chartWithErrors(open, run(open), NO_FILTERS).allEstimatedDone).toBe(false);
    const nothing = build();
    expect(chartWithErrors(nothing, run(nothing), NO_FILTERS).allEstimatedDone).toBe(false);
  });
});

describe('estimateErrors', () => {
  it('30 min estimados com 1h de foco: +30min para a quest, e a diferença da categoria', () => {
    const q = quest({ estimateMin: 30, doneOn: TODAY, title: 'Avaliar o retriever' });
    const ledger = build({ quests: [q], sessions: [session(TODAY, 3600, { questId: q.id })] });
    const result = estimateErrors(ledger, run(ledger));
    expect(result.items).toEqual([{ id: q.id, title: 'Avaliar o retriever', note: '+30min' }]);
    expect(result.groups[0].lines).toEqual([{ label: 'Engenharia de IA', value: '30min' }]);
  });

  it('feito em menos tempo não é excesso: mostra o aviso', () => {
    const q = quest({ estimateMin: 60, doneOn: TODAY });
    const ledger = build({ quests: [q], sessions: [session(TODAY, 600, { questId: q.id })] });
    expect(estimateErrors(ledger, run(ledger)).notes).toEqual(['Sem estimativas excedidas.']);
  });
});

describe('completion', () => {
  it('conta planejadas, concluídas, pendentes, canceladas, reagendadas e prioridades', () => {
    const done = quest({ doneOn: TODAY, priority: true, categoryId: 1 });
    const pending = quest({ categoryId: 2 });
    const cancelled = quest({ cancelled: true, categoryId: 2 });
    const deferred = quest({
      date: '2026-12-19',
      categoryId: 2,
      moves: [move({ from: TODAY, to: '2026-12-19' })],
    });
    const ledger = build({ quests: [done, pending, cancelled, deferred] });
    const result = completion(ledger, run(ledger));
    expect(result).toMatchObject({
      planned: 4,
      done: 1,
      pending: 1,
      cancelled: 1,
      deferred: 1,
      priorities: 1,
      prioritiesDone: 1,
      rate: 25,
    });
    expect(result.byCategory).toEqual([
      { name: 'Engenharia de IA', rate: 100 },
      { name: 'AWS', rate: 0 },
    ]);
    expect(result.quests).toHaveLength(4);
  });

  it('sem quests no plano a taxa é nula ("—"), nunca 0%', () => {
    const ledger = build();
    expect(completion(ledger, run(ledger))).toMatchObject({ planned: 0, rate: null });
  });
});

describe('deliveries', () => {
  it('compara com o período anterior, soma o tempo e lista por categoria, da mais recente', () => {
    const a1 = quest({ delivery: true, doneOn: '2026-12-15', reference: 'PR 12' });
    const a2 = quest({ delivery: true, doneOn: TODAY, reference: '' });
    const b1 = quest({ delivery: true, doneOn: '2026-12-08', date: '2026-12-08' });
    const plain = quest({ doneOn: TODAY });
    const ledger = build({
      quests: [a1, a2, b1, plain],
      sessions: [
        session(TODAY, 1800, { questId: a2.id }),
        session(TODAY, 600, { questId: plain.id }),
      ],
    });
    const result = deliveries(ledger, run(ledger), run(ledger, LAST_WEEK, '2026-12-11'));
    expect(result).toMatchObject({ done: 2, previous: 1, seconds: 1800 });
    expect(result.categories).toHaveLength(1);
    expect(result.categories[0].items.map((i) => i.note)).toEqual(['18/12', '15/12 PR 12']);
  });
});

describe('concentration', () => {
  it('uma sessão às 10h cai na faixa 09h–12h', () => {
    const ledger = build({
      sessions: [
        session(TODAY, 1800, { startSec: 10 * 3600 }),
        session(TODAY, 600, { startSec: 7 * 3600 }),
      ],
    });
    const c = concentration(run(ledger));
    expect(c.slots).toHaveLength(8);
    expect(c.slots[3]).toMatchObject({ from: 9, count: 1, seconds: 1800, share: 75 });
    expect(c.slots[2]).toMatchObject({ from: 6, count: 1, seconds: 600, share: 25 });
    expect(c.slots[0]).toMatchObject({ count: 0, seconds: 0 });
  });

  it('as bordas das faixas: 09:00 entra na 09–12 e 08:59:59 na 06–09; 23h entra na 21–24', () => {
    const ledger = build({
      sessions: [
        session(TODAY, 60, { startSec: 9 * 3600 }),
        session(TODAY, 60, { startSec: 9 * 3600 - 1 }),
        session(TODAY, 60, { startSec: 23 * 3600 }),
        session(TODAY, 60, { startSec: 0 }),
      ],
    });
    const c = concentration(run(ledger));
    expect(c.slots.map((s) => s.count)).toEqual([1, 0, 1, 1, 0, 0, 0, 1]);
  });

  it('o registro manual é tempo manual, fora das sessões, médias, faixas e pausas', () => {
    const ledger = build({
      sessions: [
        session(TODAY, 1800, { interrupted: true, pauses: 2 }),
        session(TODAY, 600, { pauses: 1 }),
        session(TODAY, 900, { manual: true, startSec: 3600, pauses: 7 }),
      ],
    });
    const c = concentration(run(ledger));
    expect(c).toMatchObject({
      sessions: 2,
      averageSeconds: 1200,
      interrupted: 1,
      pauses: 3,
      manualSeconds: 900,
    });
    expect(c.slots.reduce((n, s) => n + s.count, 0)).toBe(2);
    expect(c.perDaySeconds).toBe(Math.round(3300 / 5));
    expect(c.recordIds).toHaveLength(3);
  });

  it('sem sessões a média é nula e as participações são zero', () => {
    const ledger = build();
    const c = concentration(run(ledger));
    expect(c.averageSeconds).toBeNull();
    expect(c.slots.every((s) => s.share === 0)).toBe(true);
    expect(c.manualSeconds).toBe(0);
  });
});

describe('tipos de atividade', () => {
  it('ordena pelo tempo, com a cor pela posição e a participação; sem tempo é nula', () => {
    const ledger = build({
      sessions: [
        session(TODAY, 300, { typeId: 1 }),
        session(TODAY, 900, { typeId: 2 }),
        session(TODAY, 300, { typeId: null }),
      ],
    });
    const shares = typeShares(ledger, run(ledger));
    expect(shares.map((s) => [s.name, s.share])).toEqual([
      ['Prática', 60],
      ['Estudo teórico', 20],
      ['Sem tipo', 20],
    ]);
    expect(shares[0].color).toBe('#6ccfff');
    expect(shares[1].color).toBe('#71f6af');
    const idle = build({ quests: [quest({ typeId: 1 })] });
    expect(typeShares(idle, run(idle))[0].share).toBeNull();
  });

  it('respeita o filtro de categoria', () => {
    const ledger = build({
      sessions: [
        session(TODAY, 300, { typeId: 1, categoryId: 1 }),
        session(TODAY, 900, { typeId: 2, categoryId: 2 }),
      ],
    });
    const filters: Filters = { ...NO_FILTERS, category: 2 };
    expect(typeShares(ledger, run(ledger, WEEK, TODAY, filters)).map((s) => s.name)).toEqual([
      'Prática',
    ]);
  });

  it('detalhe do tipo: tempo anterior, concluídas, sessões e o tempo de cada quest', () => {
    const q = quest({ typeId: 2, doneOn: TODAY });
    const ledger = build({
      quests: [q],
      sessions: [
        session(TODAY, 600, { questId: q.id, typeId: 2 }),
        session(TODAY, 300, { questId: q.id, typeId: 2, manual: true }),
        session('2026-12-09', 900, { questId: q.id, typeId: 2 }),
      ],
    });
    const detail = typeDetail(ledger, run(ledger), run(ledger, LAST_WEEK, '2026-12-11'), 2);
    expect(detail).toMatchObject({
      name: 'Prática',
      previousSeconds: 900,
      completed: 1,
      sessions: 1,
    });
    expect(detail.items).toEqual([{ id: q.id, title: q.title, note: '15min' }]);
  });
});

describe('sessões sem quest (sugestão 1 da etapa 9)', () => {
  it('formam um item próprio "Quest removida" com o tempo delas, sem se misturar às quests', () => {
    const q = quest({ doneOn: TODAY });
    const ledger = build({
      quests: [q],
      sessions: [
        session(TODAY, 600, { questId: q.id }),
        session(TODAY, 120, { questId: null }),
        session(TODAY, 180, { questId: null }),
      ],
    });
    const detail = categoryDetail(ledger, run(ledger), run(ledger, LAST_WEEK, '2026-12-11'), 1);
    expect(detail.items).toEqual([
      { id: q.id, title: q.title, note: '10min' },
      { id: null, title: 'Quest removida', note: '5min' },
    ]);
  });
});

describe('obstacles (Diagnóstico)', () => {
  const sleepy = (name: string) =>
    quest({
      title: name,
      date: '2026-12-17',
      moves: [move({ from: '2026-12-17', to: TODAY, reasonId: 2 })],
    });

  it('duas pendências enviadas para amanhã com "Cansaço": 2 ocorrências, 100%, e as duas quests', () => {
    const q1 = sleepy('Primeira');
    const q2 = sleepy('Segunda');
    const ledger = build({ quests: [q1, q2] });
    const result = obstacles(ledger, run(ledger), run(ledger, LAST_WEEK, '2026-12-11'));
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0].title).toBe('Cansaço · 2 (100%)');
    expect(result.groups[0].items.map((i) => i.title)).toEqual(['Primeira', 'Segunda']);
  });

  it('pendência mantida sem motivo entra em "Sem motivo informado"', () => {
    const kept = quest({ title: 'Mantida' });
    const ledger = build({
      quests: [kept],
      reviews: [
        review('2026-12-17', {
          items: [{ questId: kept.id, action: 'keep', reasonId: null, note: '' }],
        }),
      ],
    });
    const result = obstacles(ledger, run(ledger), run(ledger, LAST_WEEK, '2026-12-11'));
    expect(result.groups[0].title).toBe('Sem motivo informado · 1 (100%)');
    expect(result.groups[0].items).toEqual([{ id: kept.id, title: 'Mantida', note: '17/12' }]);
    expect(result.notes).toEqual([]);
  });
});

describe('deferredTasks', () => {
  it('lista as reagendadas das mais para as menos adiadas, com ★ e o primeiro planejamento', () => {
    const often = quest({
      title: 'Publicar artigo',
      priority: true,
      moves: [
        move({ from: '2026-12-14', to: '2026-12-15' }),
        move({ from: '2026-12-15', to: '2026-12-16' }),
        move({ from: '2026-12-16', to: '2026-12-17' }),
      ],
    });
    const once = quest({
      title: 'Uma vez',
      moves: [move({ from: '2026-12-16', to: '2026-12-17' })],
    });
    const ledger = build({ quests: [once, often] });
    expect(deferredTasks(ledger, run(ledger))).toEqual([
      { id: often.id, title: 'Publicar artigo', note: '★ 3 vezes · desde 14/12' },
      { id: once.id, title: 'Uma vez', note: '1 vezes · desde 16/12' },
    ]);
  });

  it('concluir atrasada não é adiamento (B3): a lista fica vazia', () => {
    const late = quest({
      doneOn: TODAY,
      moves: [move({ kind: 'completion', from: '2026-12-15', to: TODAY })],
    });
    const ledger = build({ quests: [late] });
    expect(deferredTasks(ledger, run(ledger))).toEqual([]);
  });
});

describe('reflections', () => {
  it('do dia mais recente ao mais antigo, só dias com revisão; sem revisão a lista é vazia', () => {
    const ledger = build({
      reviews: [
        review('2026-12-15', { rating: 4, wentWell: 'Foco' }),
        review('2026-12-17', { rating: null, hindered: 'Barulho', changeTomorrow: 'Acordar cedo' }),
      ],
    });
    const list = reflections(ledger, run(ledger), NO_FILTERS);
    expect(list.map((r) => [r.day, r.rating])).toEqual([
      ['2026-12-17', null],
      ['2026-12-15', 4],
    ]);
    expect(list[0]).toMatchObject({ hindered: 'Barulho', changeTomorrow: 'Acordar cedo' });
    const empty = build();
    expect(reflections(empty, run(empty), NO_FILTERS)).toEqual([]);
  });

  it('com filtros, só os dias em que o recorte foi planejado', () => {
    const q = quest({ date: '2026-12-15', categoryId: 2 });
    const ledger = build({
      quests: [q],
      reviews: [review('2026-12-15'), review('2026-12-17')],
    });
    const filters: Filters = { ...NO_FILTERS, category: 2 };
    const list = reflections(ledger, run(ledger, WEEK, TODAY, filters), filters);
    expect(list.map((r) => r.day)).toEqual(['2026-12-15']);
  });
});
