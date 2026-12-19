import {
  analyze,
  buildInsights,
  calendar,
  categoryDetail,
  categoryShares,
  dayDetail,
  goalsView,
  heatLevel,
  indicators,
  insightEvidence,
  insightsSummary,
  isEmpty,
  Ledger,
  NO_FILTERS,
  obstacles,
  type DashboardData,
  type Filters,
  type GoalData,
  type MoveData,
  type PlanData,
  type QuestData,
  type SessionData,
} from './dashboard-analytics.js';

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
const plan = (day: string, patch: Partial<PlanData> = {}): PlanData => ({
  day,
  priorityIds: [],
  rest: false,
  dailyGoalMin: 0,
  availableMin: 0,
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

describe('analyze', () => {
  it('soma o foco do período e compara com o anterior (2h agora, 1h antes)', () => {
    const ledger = build({
      sessions: [
        session('2026-12-15', 3600),
        session('2026-12-17', 3600),
        session('2026-12-08', 3600),
      ],
    });
    const a = run(ledger);
    const b = run(ledger, LAST_WEEK, '2026-12-11');
    expect(indicators(a, b)[0]).toEqual({ key: 'focus', value: 7200, previous: 3600 });
  });

  it('uma quest adiada três vezes dentro do período conta uma vez', () => {
    const q = quest({
      date: '2026-12-18',
      moves: [
        move({ from: '2026-12-14', to: '2026-12-15' }),
        move({ from: '2026-12-15', to: '2026-12-16' }),
        move({ from: '2026-12-16', to: '2026-12-18' }),
      ],
    });
    const a = run(build({ quests: [q] }));
    expect(a.deferred).toHaveLength(1);
    expect(a.values[6]).toBe(1);
  });

  it('B3: concluir uma quest atrasada não é adiamento nem impedimento', () => {
    const q = quest({
      date: TODAY,
      doneOn: TODAY,
      moves: [move({ from: '2026-12-14', to: TODAY, kind: 'completion' })],
    });
    const a = run(build({ quests: [q] }));
    expect(a.deferred).toHaveLength(0);
    expect(a.blocks).toHaveLength(0);
    expect(a.values[1]).toBe(1);
  });

  it('adiar para uma data anterior ou sem data não é adiamento', () => {
    const q = quest({
      date: null,
      moves: [
        move({ from: '2026-12-15', to: null }),
        move({ from: '2026-12-16', to: '2026-12-14' }),
      ],
    });
    expect(run(build({ quests: [q] })).deferred).toHaveLength(0);
  });

  it('reagendar não altera o resultado passado: a quest continua no plano do dia de origem', () => {
    const q = quest({
      date: '2026-12-22',
      moves: [move({ from: '2026-12-15', to: '2026-12-22' })],
    });
    const ledger = build({ quests: [q] });
    expect(run(ledger, '2026-12-15', '2026-12-15').plan).toHaveLength(1);
    expect(run(ledger, '2026-12-22', '2026-12-22').plan).toHaveLength(1);
    expect(run(ledger, '2026-12-16', '2026-12-18').plan).toHaveLength(0);
  });

  it('a estimativa do período é a que valia quando a quest saiu da data', () => {
    const q = quest({
      date: '2026-12-22',
      estimateMin: 90,
      moves: [move({ from: '2026-12-15', to: '2026-12-22', estimateMin: 30 })],
    });
    expect(run(build({ quests: [q] }), '2026-12-15', '2026-12-15').estimateSeconds).toBe(1800);
  });

  it('período sem plano devolve "—" (nulo) nas taxas, nunca 0%', () => {
    const a = run(build());
    expect(a.values).toEqual([0, 0, null, null, 0, 0, 0]);
    expect(isEmpty(a)).toBe(true);
  });

  it('com quests mas sem prioridades, Prioridades é nulo e Conclusão tem valor', () => {
    const q = quest({ doneOn: TODAY });
    const a = run(build({ quests: [q] }));
    expect(a.values[2]).toBe(100);
    expect(a.values[3]).toBeNull();
  });

  it('prioridade original concluída no dia conta; prioridade que saiu do plano não', () => {
    const done = quest({ priority: true, doneOn: TODAY });
    const dropped = quest({ priority: true, date: TODAY });
    const ledger = build({
      quests: [done, dropped],
      plans: [plan(TODAY, { priorityIds: [done.id, dropped.id] })],
    });
    const a = run(ledger);
    expect(a.priorities).toHaveLength(2);
    expect(a.prioritiesDone).toBe(1);
    expect(a.values[3]).toBe(50);
  });

  it('quest removida sai do plano, mas o tempo registrado continua', () => {
    const q = quest({ removed: true });
    const ledger = build({
      quests: [q],
      sessions: [session(TODAY, 1800, { questId: q.id })],
    });
    const a = run(ledger);
    expect(a.plan).toHaveLength(0);
    expect(a.seconds).toBe(1800);
  });

  it('dias ativos juntam dias com foco e dias com conclusão', () => {
    const q = quest({ doneOn: '2026-12-15' });
    const a = run(
      build({ quests: [q], sessions: [session('2026-12-15', 60), session('2026-12-16', 60)] }),
    );
    expect(a.logged.sort()).toEqual(['2026-12-15', '2026-12-16']);
  });

  it('dia cumprido: prioridade concluída ou meta diária atingida; descanso nunca', () => {
    const p = quest({ priority: true, date: '2026-12-15', doneOn: '2026-12-15' });
    const g = quest({ date: '2026-12-16' });
    const r = quest({ date: '2026-12-21', priority: true, doneOn: '2026-12-21' });
    const ledger = build({
      quests: [p, g, r],
      plans: [
        plan('2026-12-15', { priorityIds: [p.id] }),
        plan('2026-12-16', { dailyGoalMin: 30 }),
        plan('2026-12-21', { priorityIds: [r.id], rest: true }),
      ],
      sessions: [session('2026-12-16', 1800)],
    });
    const a = run(ledger, WEEK, '2026-12-21');
    expect(a.met.sort()).toEqual(['2026-12-15', '2026-12-16']);
    expect(a.plannedDays).not.toContain('2026-12-21');
  });

  describe('filtros', () => {
    const ledger = () => {
      const ai = quest({ categoryId: 1, typeId: 1, priority: true, delivery: true, doneOn: TODAY });
      const aws = quest({ categoryId: 2, typeId: 2, doneOn: TODAY });
      const free = quest({ categoryId: null, typeId: null });
      return {
        ai,
        aws,
        free,
        ledger: build({
          quests: [ai, aws, free],
          sessions: [
            session(TODAY, 600, { questId: ai.id, categoryId: 1, typeId: 1 }),
            session(TODAY, 300, { questId: aws.id, categoryId: 2, typeId: 2 }),
            session(TODAY, 100, { questId: free.id, categoryId: null, typeId: null }),
          ],
        }),
      };
    };

    it('por categoria, valem para o tempo e para as quests', () => {
      const { ledger: l, aws } = ledger();
      const a = run(l, WEEK, TODAY, { ...NO_FILTERS, category: 2 });
      expect(a.seconds).toBe(300);
      expect(a.plan.map((q) => q.id)).toEqual([aws.id]);
    });

    it('"Não categorizado" filtra as quests sem categoria', () => {
      const { ledger: l, free } = ledger();
      const a = run(l, WEEK, TODAY, { ...NO_FILTERS, category: 'none' });
      expect(a.seconds).toBe(100);
      expect(a.plan.map((q) => q.id)).toEqual([free.id]);
    });

    it('por tipo, só prioridades e só entregas', () => {
      const { ledger: l, ai } = ledger();
      expect(run(l, WEEK, TODAY, { ...NO_FILTERS, type: 2 }).seconds).toBe(300);
      expect(run(l, WEEK, TODAY, { ...NO_FILTERS, priority: true }).plan.map((q) => q.id)).toEqual([
        ai.id,
      ]);
      const deliveries = run(l, WEEK, TODAY, { ...NO_FILTERS, delivery: true });
      expect(deliveries.seconds).toBe(600);
      expect(deliveries.values[5]).toBe(1);
    });

    it('filtro sem resultado deixa o período vazio', () => {
      const { ledger: l } = ledger();
      expect(isEmpty(run(l, WEEK, TODAY, { ...NO_FILTERS, category: 99 }))).toBe(true);
    });
  });
});

describe('calendar', () => {
  it('faixas de intensidade pelo tempo de foco', () => {
    expect([0, 1, 3600, 3601, 7200, 14400, 21600, 21601].map(heatLevel)).toEqual([
      0, 1, 1, 2, 2, 3, 4, 5,
    ]);
  });

  it('a semana atual aparece inteira, com os dias futuros marcados', () => {
    const ledger = build({ sessions: [session('2026-12-15', 4000)] });
    const result = calendar(ledger, run(ledger), 'week');
    expect(result.days.map((d) => d.day)).toHaveLength(7);
    expect(result.days[0].day).toBe(WEEK);
    expect(result.days.find((d) => d.day === '2026-12-15')?.level).toBe(2);
    expect(result.days.filter((d) => d.future).map((d) => d.day)).toEqual([
      '2026-12-19',
      '2026-12-20',
    ]);
    expect(result.blanks).toBe(0);
    expect(result.weekdays).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('semana que começa no domingo: colunas e células vazias mudam', () => {
    const ledger = build({ weekStart: 0, restDays: [] });
    const a = analyze(ledger, '2026-12-13', TODAY, NO_FILTERS);
    const result = calendar(ledger, a, 'week');
    expect(result.weekdays).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(result.blanks).toBe(0);
    // Mês anterior (novembro de 2026 começa num domingo → 0 células vazias com semana no domingo).
    const nov = analyze(ledger, '2026-11-01', '2026-11-30', NO_FILTERS);
    expect(calendar(ledger, nov, 'lastMonth').blanks).toBe(0);
    // Com a semana na segunda, o domingo 01/11 fica na última coluna: 6 células vazias.
    const monday = build({ weekStart: 1 });
    expect(
      calendar(monday, analyze(monday, '2026-11-01', '2026-11-30', NO_FILTERS), 'lastMonth').blanks,
    ).toBe(6);
  });

  it('o mês atual aparece inteiro (fevereiro de 28 dias)', () => {
    const ledger = build({ today: '2027-02-10' });
    const a = analyze(ledger, '2027-02-01', '2027-02-10', NO_FILTERS);
    const result = calendar(ledger, a, 'month');
    expect(result.days).toHaveLength(28);
    expect(result.days[27].day).toBe('2027-02-28');
    expect(result.days.filter((d) => d.future)).toHaveLength(18);
  });

  it('o mês atual de 31 dias vai até o dia 31 (31/03)', () => {
    const ledger = build({ today: '2026-03-31' });
    const a = analyze(ledger, '2026-03-01', '2026-03-31', NO_FILTERS);
    expect(calendar(ledger, a, 'month').days).toHaveLength(31);
  });

  it('consistência: médias e taxas sem dias viram nulas', () => {
    const empty = calendar(build(), run(build()), 'week').consistency;
    expect(empty.averageSeconds).toBeNull();
    expect(empty.plannedActiveRate).toBeNull();
    const ledger = build({ sessions: [session('2026-12-15', 3600), session('2026-12-16', 1800)] });
    const full = calendar(ledger, run(ledger), 'week').consistency;
    expect(full.activeDays).toBe(2);
    expect(full.averageSeconds).toBe(2700);
    expect(full.weekdaySeconds[2]).toBe(3600);
    expect(full.restDays).toBe(0);
  });

  it('descanso planejado é marcado e fora dos dias sem atividade', () => {
    const ledger = build({ plans: [plan('2026-12-17', { rest: true })] });
    const result = calendar(ledger, run(ledger), 'week');
    expect(result.days.find((d) => d.day === '2026-12-17')?.rest).toBe(true);
    expect(result.consistency.restDays).toBe(1);
    expect(result.consistency.idleDays).toBe(4);
  });
});

describe('categorias e metas', () => {
  it('ordena pelo tempo e calcula a participação; sem tempo a participação é nula', () => {
    const ledger = build({
      sessions: [
        session(TODAY, 1800, { categoryId: 2 }),
        session(TODAY, 5400, { categoryId: 1 }),
        session(TODAY, 1800, { categoryId: null }),
      ],
    });
    const shares = categoryShares(ledger, run(ledger));
    expect(shares.map((s) => [s.name, s.share])).toEqual([
      ['Engenharia de IA', 60],
      ['AWS', 20],
      ['Não categorizado', 20],
    ]);
    expect(shares[2].color).toBe('#c9d6ed');
    const none = quest({ categoryId: 1 });
    const noTime = build({ quests: [none] });
    expect(categoryShares(noTime, run(noTime))[0].share).toBeNull();
  });

  it('detalhe da categoria: tempo anterior, concluídas, sessões e quests', () => {
    const q = quest({ categoryId: 1, doneOn: TODAY });
    const removed = quest({ categoryId: 1, removed: true });
    const ledger = build({
      quests: [q, removed],
      sessions: [
        session(TODAY, 600, { questId: q.id }),
        session(TODAY, 300, { questId: q.id, manual: true }),
        session(TODAY, 120, { questId: removed.id }),
        session('2026-12-09', 900, { questId: q.id }),
      ],
    });
    const detail = categoryDetail(ledger, run(ledger), run(ledger, LAST_WEEK, '2026-12-11'), 1);
    expect(detail).toMatchObject({ previousSeconds: 900, completed: 1, sessions: 2, goal: null });
    expect(detail.items.map((i) => [i.title, i.note])).toEqual([
      [q.title, '15min'],
      ['Quest removida', '2min'],
    ]);
    expect(detail.items[1].id).toBeNull();
  });

  it('metas da semana do fim do período, com o filtro de categoria', () => {
    const goals: GoalData[] = [
      { id: 1, categoryId: 1, minutes: 600, startWeek: LAST_WEEK, repeat: true, endWeek: null },
      { id: 2, categoryId: 2, minutes: 120, startWeek: LAST_WEEK, repeat: true, endWeek: null },
      { id: 3, categoryId: 2, minutes: 60, startWeek: '2027-01-04', repeat: true, endWeek: null },
    ];
    const ledger = build({
      goals,
      sessions: [
        session('2026-12-15', 3300, { categoryId: 1 }),
        session('2026-12-10', 900, { categoryId: 1 }),
      ],
    });
    const view = goalsView(ledger, run(ledger), NO_FILTERS);
    expect(view.week).toBe(WEEK);
    expect(view.items.map((i) => [i.id, i.seconds])).toEqual([
      [1, 3300],
      [2, 0],
    ]);
    expect(goalsView(ledger, run(ledger), { ...NO_FILTERS, category: 2 }).items).toHaveLength(1);
    expect(goalsView(ledger, run(ledger, LAST_WEEK, '2026-12-13'), NO_FILTERS).week).toBe(
      LAST_WEEK,
    );
  });
});

describe('obstacles', () => {
  it('agrupa por motivo, do mais frequente ao menos, com a revisão do dia', () => {
    const a1 = quest({
      moves: [move({ reasonId: 1, note: 'reunião' }), move({ reasonId: 1, from: '2026-12-16' })],
    });
    const a2 = quest({ date: TODAY, moves: [move({ reasonId: 2, from: '2026-12-16' })] });
    const kept = quest();
    const ledger = build({
      quests: [a1, a2, kept],
      reviews: [
        {
          day: '2026-12-17',
          rating: 3,
          wentWell: '',
          hindered: '',
          changeTomorrow: '',
          items: [
            { questId: kept.id, action: 'keep', reasonId: 2, note: '' },
            { questId: kept.id, action: 'tomorrow', reasonId: 2, note: '' },
          ],
        },
      ],
    });
    const result = obstacles(ledger, run(ledger), run(ledger, LAST_WEEK, '2026-12-11'));
    expect(result.groups.map((g) => g.title)).toEqual([
      'Falta de tempo · 2 (50%)',
      'Cansaço · 2 (50%)',
    ]);
    expect(result.groups[0].items).toHaveLength(2);
    expect(result.notes).toEqual(['Sem motivo informado · 0']);
  });

  it('sem impedimentos mostra o aviso', () => {
    const result = obstacles(build(), run(build()), run(build()));
    expect(result.notes).toEqual(['Sem impedimentos registrados.']);
    expect(result.groups).toEqual([]);
  });
});

describe('insights', () => {
  const lists = (ledger: Ledger, filters: Filters = NO_FILTERS) =>
    buildInsights(
      ledger,
      run(ledger, WEEK, TODAY, filters),
      run(ledger, LAST_WEEK, '2026-12-11', filters),
      filters,
    );

  it('sem plano no período anterior não há comparação, então não há ponto positivo', () => {
    const ledger = build({ quests: [quest({ doneOn: TODAY, delivery: true })] });
    expect(lists(ledger).positive).toEqual([]);
    expect(insightsSummary(lists(ledger))).toEqual({
      positive: [],
      attention: [],
      suggestion: null,
    });
  });

  it('melhora na conclusão e nas entregas gera pontos positivos com evidências', () => {
    const before = quest({ date: '2026-12-08' });
    const now = quest({ date: TODAY, doneOn: TODAY, delivery: true });
    const ledger = build({ quests: [before, now] });
    const found = lists(ledger).positive.map((i) => i.title);
    expect(found).toEqual(['Conclusão · +100 p.p.', 'Entregas · +1']);
    const evidence = insightEvidence(lists(ledger), 'positive:completion');
    expect(evidence?.lines).toEqual([{ label: 'Atual · anterior', value: '100% · 0%' }]);
    expect(evidence?.items.map((i) => i.title)).toEqual([now.title]);
  });

  it('quest adiada três vezes ou mais vira ponto de atenção com sugestão', () => {
    const q = quest({
      title: 'Publicar artigo',
      date: TODAY,
      moves: [
        move({ from: '2026-12-14', to: '2026-12-15' }),
        move({ from: '2026-12-15', to: '2026-12-16' }),
        move({ from: '2026-12-16', to: TODAY }),
      ],
    });
    const result = lists(build({ quests: [q] }));
    expect(result.attention[0].title).toBe('1 quest adiada três vezes ou mais');
    expect(insightsSummary(result).suggestion).toBe(
      'Divida “Publicar artigo” em uma primeira etapa de 15 minutos.',
    );
    expect(insightEvidence(result, 'attention:delayed')?.items[0]).toMatchObject({
      id: q.id,
      note: 'Pendente',
    });
  });

  it('o mesmo motivo mais de uma vez vira atenção', () => {
    const q = quest({
      moves: [move({ reasonId: 1 }), move({ reasonId: 1, from: '2026-12-16', to: '2026-12-17' })],
    });
    const result = lists(build({ quests: [q] }));
    expect(result.attention.map((i) => i.title)).toContain('Falta de tempo · 2 ocorrências');
  });

  it('estimativas excedidas só contam a partir de duas quests', () => {
    const one = quest({ estimateMin: 10 });
    const two = quest({ estimateMin: 10 });
    const ledger = (qs: QuestData[]) =>
      build({
        quests: qs,
        sessions: qs.map((q) => session(TODAY, 1200, { questId: q.id })),
      });
    expect(lists(ledger([one])).attention).toEqual([]);
    const found = lists(ledger([one, two]));
    expect(found.attention[0].title).toBe('2 estimativas excedidas');
    const evidence = insightEvidence(found, 'attention:estimates');
    expect(evidence?.items.map((i) => i.note)).toEqual(['+10min', '+10min']);
    expect(evidence?.groups[0].lines).toEqual([{ label: 'Engenharia de IA', value: '20min' }]);
  });

  it('carga acima do disponível ignora dias de descanso', () => {
    const qs = ['2026-12-14', '2026-12-15', '2026-12-16'].map((date) =>
      quest({ date, estimateMin: 120 }),
    );
    const plans = [
      plan('2026-12-14', { availableMin: 60 }),
      plan('2026-12-15', { availableMin: 60, rest: true }),
      plan('2026-12-16', { availableMin: 60, rest: true }),
    ];
    const key = (ledger: Ledger) =>
      lists(ledger).attention.find((i) => i.key === 'attention:load')?.title;
    // Só um dia pesado fora do descanso: não vira insight.
    expect(key(build({ quests: qs, plans }))).toBeUndefined();
    const open = plans.map((p) => ({ ...p, rest: false }));
    expect(key(build({ quests: qs, plans: open }))).toBe('Carga acima do disponível em 3 dias');
  });

  it('menos da metade das prioridades concluída (a partir de 3)', () => {
    const qs = [1, 2, 3].map(() => quest({ priority: true }));
    const ledger = build({
      quests: qs,
      plans: [plan(TODAY, { priorityIds: qs.map((q) => q.id) })],
    });
    expect(lists(ledger).attention.map((i) => i.title)).toContain(
      'Menos da metade das prioridades concluída',
    );
    const two = build({
      quests: qs.slice(0, 2),
      plans: [plan(TODAY, { priorityIds: [qs[0].id, qs[1].id] })],
    });
    expect(lists(two).attention.map((i) => i.title)).not.toContain(
      'Menos da metade das prioridades concluída',
    );
  });

  it('meta atingida é positiva; meta zerada, ou abaixo de 70% depois da semana, é atenção', () => {
    const goal = (categoryId: number, minutes: number): GoalData => ({
      id: categoryId,
      categoryId,
      minutes,
      startWeek: LAST_WEEK,
      repeat: true,
      endWeek: null,
    });
    const ledger = build({
      goals: [goal(1, 60), goal(2, 60)],
      sessions: [session('2026-12-15', 3600, { categoryId: 1 })],
    });
    const result = lists(ledger);
    expect(result.positive.map((i) => i.title)).toContain('Meta de Engenharia de IA atingida');
    expect(result.attention.map((i) => i.title)).toContain('AWS · 0% da meta');

    // Semana encerrada (hoje é 21/12): abaixo de 70% da meta é atenção; 70% ou mais, não.
    const closed = (seconds: number) => {
      const l = build({
        today: '2026-12-21',
        goals: [goal(1, 100)],
        sessions: [session('2026-12-15', seconds, { categoryId: 1 })],
      });
      return buildInsights(
        l,
        analyze(l, WEEK, '2026-12-20', NO_FILTERS),
        analyze(l, LAST_WEEK, '2026-12-13', NO_FILTERS),
        NO_FILTERS,
      ).attention.map((i) => i.title);
    };
    expect(closed(3600)).toEqual(['Engenharia de IA · 60% da meta']);
    expect(closed(4199)).toHaveLength(1);
    expect(closed(4200)).toEqual([]);
  });

  it('limita a visão geral a 3 positivos e 3 de atenção, e a chave desconhecida não tem evidência', () => {
    const qs = [1, 2, 3, 4].map((n) =>
      quest({
        title: `q${n}`,
        moves: [
          move({ reasonId: n % 2 === 0 ? 1 : 2 }),
          move({ reasonId: n % 2 === 0 ? 1 : 2, from: '2026-12-16', to: '2026-12-17' }),
        ],
      }),
    );
    const l = lists(build({ quests: qs }));
    expect(insightsSummary(l).attention.length).toBeLessThanOrEqual(3);
    expect(insightEvidence(l, 'attention:nada')).toBeNull();
  });
});

describe('dayDetail', () => {
  it('estado de cada quest, números do dia, foco por categoria e reflexão', () => {
    const done = quest({ date: TODAY, doneOn: TODAY });
    const pending = quest({ date: TODAY });
    const deferred = quest({
      date: '2026-12-21',
      moves: [move({ from: TODAY, to: '2026-12-21', reasonId: 1, note: 'sem tempo' })],
    });
    const late = quest({
      date: '2026-12-21',
      doneOn: '2026-12-21',
      moves: [move({ from: TODAY, to: '2026-12-21', kind: 'completion' })],
    });
    const ledger = build({
      quests: [done, pending, deferred, late],
      sessions: [session(TODAY, 600, { questId: done.id, categoryId: 2 })],
      reviews: [
        { day: TODAY, rating: 4, wentWell: 'foco', hindered: '', changeTomorrow: '', items: [] },
      ],
    });
    const detail = dayDetail(ledger, TODAY, NO_FILTERS, 60);
    expect(detail.quests.map((q) => q.status)).toEqual([
      'Concluída',
      'Pendente',
      'Adiada',
      'Transferida',
    ]);
    expect(detail).toMatchObject({
      focusSeconds: 600,
      planned: 4,
      completed: 1,
      deferred: 1,
      xp: 60,
    });
    expect(detail.focusByCategory).toEqual([{ categoryId: 2, name: 'AWS', seconds: 600 }]);
    expect(detail.reflection).toMatchObject({ rating: 4, wentWell: 'foco' });
    expect(detail.obstacles.groups[0].title).toBe('Falta de tempo · 1 (100%)');
    expect(detail.sessionIds).toHaveLength(1);
  });

  it('dia sem revisão não tem reflexão; filtros reduzem o dia', () => {
    const a = quest({ categoryId: 1 });
    const b = quest({ categoryId: 2 });
    const ledger = build({ quests: [a, b] });
    expect(dayDetail(ledger, TODAY, NO_FILTERS, 0).reflection).toBeNull();
    expect(dayDetail(ledger, TODAY, { ...NO_FILTERS, category: 2 }, 0).planned).toBe(1);
  });
});
