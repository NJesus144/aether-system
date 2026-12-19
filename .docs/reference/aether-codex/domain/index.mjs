export function createDomain(db, today) {
  const badges = [
    [
      'O Despertar',
      '1 quest',
      'O sistema reconheceu sua presença. Sua primeira missão ficou registrada.',
      'Comum',
      'O Desperto',
    ],
    ['Aprendiz da Guilda', '10 quests', 'Seu nome apareceu no registro da guilda.', 'Incomum', '—'],
    [
      'Caçador de Missões',
      '50 quests',
      'A guilda já sabe a quem confiar uma missão difícil.',
      'Rara',
      '—',
    ],
    [
      'Guerreiro Veterano',
      '100 quests',
      'Cem batalhas deixaram marcas na sua lâmina.',
      'Rara',
      'Guerreiro Veterano',
    ],
    ['Executor Implacável', '500 quests', 'Quinhentas missões levam o seu selo.', 'Épica', '—'],
    [
      'Senhor das Mil Batalhas',
      '1.000 quests',
      'Os cronistas reservaram um volume inteiro para seus feitos.',
      'Lendária',
      'Senhor das Mil Batalhas',
    ],
    ['Primeiro Cultivo', '30 minutos', 'Por alguns instantes, o mundo silenciou.', 'Comum', '—'],
    ['Percepção do Qi', '5 horas', 'Você sentiu a primeira corrente de energia.', 'Incomum', '—'],
    [
      'Fundação Espiritual',
      '25 horas',
      'Pedra por pedra, você firmou os alicerces do cultivo.',
      'Rara',
      '—',
    ],
    [
      'Formação do Núcleo Dourado',
      '100 horas',
      'A energia de cada sessão se condensou num núcleo dourado.',
      'Épica',
      'Cultivador do Núcleo Dourado',
    ],
    [
      'Nascimento da Alma',
      '250 horas',
      'Uma nova consciência desperta no centro do núcleo.',
      'Épica',
      '—',
    ],
    [
      'Tribulação Celestial',
      '500 horas',
      'Os céus reconheceram seu avanço. A tempestade chegou.',
      'Lendária',
      '—',
    ],
    [
      'Ascensão Imortal',
      '1.000 horas',
      'Você cruzou a última fronteira do reino mortal.',
      'Mítica',
      'Imortal',
    ],
    ['Chama Persistente', '1 semana', 'A primeira chama resistiu ao vento.', 'Incomum', '—'],
    ['Coração de Ferro', '4 semanas', 'A repetição começou a temperar sua vontade.', 'Rara', '—'],
    [
      'Espírito Indomável',
      '8 semanas',
      'Mesmo nos dias difíceis, você reencontrou o caminho.',
      'Rara',
      'Espírito Indomável',
    ],
    ['Juramento Inquebrável', '12 semanas', 'Sua palavra ganhou o peso de um juramento.', 'Épica', '—'],
    [
      'Coração do Dragão',
      '26 semanas',
      'A chama que você alimentou agora pulsa no peito de um dragão.',
      'Lendária',
      '—',
    ],
    [
      'O Inabalável',
      '52 semanas',
      'As estações mudaram e você continuou voltando ao caminho.',
      'Mítica',
      'O Inabalável',
    ],
    ['A Primeira Obra', '1 entrega', 'Uma ideia ganhou forma em suas mãos.', 'Incomum', '—'],
    [
      'Forjador de Destinos',
      '5 entregas',
      'Cada golpe na forja abriu uma nova possibilidade.',
      'Rara',
      '—',
    ],
    [
      'Mestre da Forja',
      '10 entregas',
      'Suas obras carregam uma assinatura reconhecível.',
      'Rara',
      'Mestre da Forja',
    ],
    [
      'Arquiteto de Sonhos',
      '25 entregas',
      'Onde havia esboços, agora se ergue uma cidade.',
      'Épica',
      '—',
    ],
    [
      'Criador de Relíquias',
      '50 entregas',
      'As obras saídas da sua forja atravessam gerações.',
      'Lendária',
      '—',
    ],
    [
      'Forjador de Mundos',
      '100 entregas',
      'Cem obras depois, você já pode traçar o mapa de um mundo.',
      'Mítica',
      'Forjador de Mundos',
    ],
    ['Precisão Absoluta', '1 dia', 'Você escolheu o alvo e cumpriu sua missão.', 'Comum', '—'],
    ['Estrategista', '10 dias', 'Você aprendeu a reconhecer a batalha decisiva.', 'Rara', '—'],
    ['General Invicto', '50 dias', 'Cada movimento do seu exército tem um propósito.', 'Épica', '—'],
    [
      'Monarca da Ordem',
      '100 dias',
      'Mesmo em meio ao caos, você sabe o que vem primeiro.',
      'Lendária',
      'Monarca da Ordem',
    ],
    [
      'O Retorno do Herói',
      'Concluir uma quest após 7 dias completos sem atividade registrada, havendo atividade anterior.',
      'A guilda guardou o seu lugar.',
      'Incomum',
      '—',
    ],
    [
      'Rompedor de Correntes',
      'Concluir a mesma quest após adiá-la em 3 datas distintas.',
      'O último elo caiu. Uma missão antiga chegou ao fim.',
      'Rara',
      'Rompedor de Correntes',
    ],
    [
      'Do Conhecimento à Realidade',
      'Na mesma semana e categoria, concluir um estudo teórico, uma prática e uma entrega.',
      'O saber deixou as páginas do manuscrito e ganhou forma.',
      'Rara',
      '—',
    ],
    [
      'Ressurgido das Cinzas',
      'Após 2 semanas planejadas seguidas abaixo de 50% de dias cumpridos, alcançar 2 semanas consistentes seguidas.',
      'Sob as cinzas ainda havia uma centelha.',
      'Épica',
      'Ressurgido das Cinzas',
    ],
    [
      'Anomalia do Sistema',
      'Por 4 semanas seguidas, atingir todas as metas semanais previamente definidas (mínimo 1 por semana), cumprir todas as prioridades em pelo menos 80% dos dias planejados e concluir ao menos 1 entrega por semana.',
      'O sistema solicitou uma reavaliação da sua classificação.',
      'Épica',
      'Anomalia do Sistema',
    ],
    [
      'O Monarca sem Coroa',
      '250 h de foco, 500 quests, 15 entregas e 12 semanas consistentes.',
      'A guilda reconheceu seu reinado antes mesmo da coroação.',
      'Lendária',
      'Monarca sem Coroa',
    ],
    [
      'Aquele que Desafiou os Céus',
      '1.000 h de foco, 1.000 quests, 50 entregas, 52 semanas consistentes e 100 dias com todas as prioridades cumpridas.',
      'Os céus traçaram um limite. Você escreveu o próximo capítulo.',
      'Mítica',
      'Aquele que Desafiou os Céus',
    ],
  ];
  const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    types0 = ['Estudo teórico', 'Prática', 'Projeto', 'Revisão', 'Produção', 'Outros'],
    issues0 = [
      'Distração',
      'Procrastinação',
      'Cansaço',
      'Falta de tempo',
      'Planejamento excessivo',
      'Dificuldade técnica',
      'Falta de conhecimento',
      'Imprevisto',
      'Mudança de prioridade',
      'Dependência externa',
      'Erro de estimativa',
      'Outros',
    ];
  const modeNames = [
      'Clássico',
      'Deep Work',
      'Imersão',
      'Personalizado',
      'Cronômetro livre',
      'Teste · 10 s',
    ],
    ranks = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'],
    limits = [1, 10, 20, 30, 40, 50, 75, 100],
    classes = [
      'Desperto',
      'Aprendiz',
      'Veterano',
      'Elite',
      'Mestre',
      'Ascendente',
      'Monarca',
      'Transcendente',
    ],
    colors = ['#c9d6ed', '#71f6af', '#6ccfff', '#cda4ff', '#ff808c', '#ffdb77', '#88efff', '#f1fcff'],
    rare = ['Comum', 'Incomum', 'Rara', 'Épica', 'Lendária', 'Mítica'],
    prizes = [25, 50, 100, 250, 500, 1000],
    groups = [
      'Caminho do Caçador',
      'Caminho do Cultivo',
      'Caminho da Vontade',
      'Caminho da Criação',
      'Caminho do Estrategista',
      'Conquistas secretas',
      'Feitos lendários',
    ];
  const cut = [0, 6, 13, 19, 25, 29, 34, 36],
    needs = [
      1, 10, 50, 100, 500, 1000, 1800, 18000, 90000, 360000, 900000, 1800000, 3600000, 1, 4, 8, 12, 26,
      52, 1, 5, 10, 25, 50, 100, 1, 10, 50, 100,
    ];
  const date = (d) => new Date(d + 'T12:00:00Z'),
    add = (d, n) => new Date(+date(d) + 86400000 * n).toISOString().slice(0, 10),
    dow = (d) => date(d).getUTCDay(),
    week = (d) => add(d, -((dow(d) - db.cfg.start + 7) % 7)),
    span = (a, b) => Math.round((date(b) - date(a)) / 86400000) + 1;
  function range(a, b) {
    return Array.from(
      {
        length: Math.max(0, span(a, b)),
      },
      (_, i) => add(a, i),
    );
  }
  const fmt = (d, y = false) =>
      d
        ? d
            .slice(0, y ? 10 : 10)
            .split('-')
            .slice(y ? 0 : 1)
            .reverse()
            .join('/')
        : 'Sem data',
    pad = (n) => String(n).padStart(2, '0'),
    clock = (n) =>
      [Math.floor(n / 3600) || '', pad(Math.floor((n % 3600) / 60)), pad(n % 60)]
        .filter(Boolean)
        .join(':'),
    dur = (s) =>
      s < 0
        ? '−' + dur(-s)
        : s < 60
          ? s + 's'
          : (s >= 3600 ? Math.floor(s / 3600) + 'h ' : '') +
              (Math.floor(s / 60) % 60 ? (Math.floor(s / 60) % 60) + 'min' : '') +
              (s % 60 ? ' ' + (s % 60) + 's' : '') || '0min',
    sum = (list, f = (x) => x) => list.reduce((v, x) => v + f(x), 0),
    pct = (a, b) => (b ? Math.round((100 * a) / b) : 0),
    rate = (a, b) => (b ? pct(a, b) + '%' : '—'),
    uniq = (a) => [...new Set(a)],
    esc = (v) =>
      String(v ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
  const task = (id) => db.tasks.find((q) => q.id == id),
    tasks = () => db.tasks.filter((q) => !q.removed),
    onDay = (d) => tasks().filter((q) => q.date === d),
    original = (d) =>
      db.lock[d]?.ids ??
      onDay(d)
        .filter((q) => q.p && !q.cancel)
        .map((q) => q.id),
    rest = (d) => db.lock[d]?.rest ?? db.cfg.rest.includes(dow(d)),
    daily = (d) => db.lock[d]?.goal ?? db.cfg.daily;
  const catName = (i) => db.cats[i]?.name || 'Não categorizado',
    typeName = (i) => db.types[i] || 'Outros',
    sessionSum = (list) => sum(list, (s) => s.sec),
    sessions = (id) => db.time.filter((s) => s.id === id),
    timeOf = (q) => sessionSum(sessions(q.id)),
    xpBase = (m) =>
      !m ? 20 : m <= 15 ? 10 : m <= 30 ? 20 : m <= 60 ? 40 : m <= 90 ? 60 : m <= 120 ? 80 : 100,
    xpQuest = (q) => (q.base ?? xpBase(q.est)) + (q.p ? 10 : 0) + (q.del ? 30 : 0);
  function make(name, d, cat = -1, type = 5, est = 0, p = false, del = false) {
    let q = {
      id: ++db.seq,
      name,
      date: d,
      cat,
      type,
      est,
      p,
      del,
      created: d && d < today ? d : today,
      desc: '',
      ref: '',
      moves: [],
      done: '',
      cancel: false,
      series: 0,
      order: db.seq,
    };
    db.tasks.push(q);
    return q;
  }
  function lock(d) {
    db.lock[d] ??= {
      ids: original(d),
      rest: rest(d),
      goal: daily(d),
      cap: db.cfg.cap,
    };
  }
  function record(q, d, sec, more = {}) {
    lock(d);
    q.base ??= xpBase(q.est);
    db.time.push({
      uid: ++db.seq,
      id: q.id,
      d,
      sec,
      cat: q.cat,
      type: q.type,
      start: 8 * 3600,
      planned: sec,
      pauses: 0,
      paused: 0,
      manual: false,
      early: false,
      ...more,
    });
  }
  function move(q, d, reason = '', note = '', at = today) {
    if (q.date === d) return;
    q.moves.push({
      from: q.date,
      to: d,
      at,
      p: q.p,
      est: q.est,
      reason,
      note,
    });
    if (q.p && (!d || onDay(d).filter((x) => x.p && !x.cancel).length >= 3)) q.p = false;
    q.date = d;
  }
  const deferred = (q) => q.moves.filter((m) => m.from && m.to > m.from),
    full = (d) => original(d).length > 0 && original(d).every((id) => task(id)?.done === d),
    goalHit = (d, ss) => !!daily(d) && sessionSum(ss) >= daily(d) * 60,
    fulfilled = (d, ss) => !rest(d) && (original(d).some((id) => task(id)?.done === d) || goalHit(d, ss));
  function activeGoals(w) {
    return db.goals.filter((a) => a.start <= w && (!a.end || a.end > w) && (a.repeat || a.start === w));
  }
  function goalTime(a, w, ss = db.time) {
    return sessionSum(ss.filter((s) => s.cat === a.cat && s.d >= w && s.d <= add(w, 6)));
  }
  function planned(q, d) {
    return q.date === d || q.moves.some((m) => m.from === d);
  }
  function ledger(cutoff = today) {
    const goalsMet = [];
    let done = tasks().filter((q) => q.done),
      ss = db.time,
      dates = uniq([
        ...Object.keys(db.lock),
        ...ss.map((s) => s.d),
        ...done.map((q) => q.done),
        ...Object.keys(db.reviews),
      ]).sort(),
      xp = {},
      active = uniq([...done.map((q) => q.done), ...ss.map((s) => s.d)]).sort(),
      weeks = [],
      trio = false;
    function plus(d, x) {
      xp[d] = (xp[d] || 0) + x;
    }
    done.forEach((q) => plus(q.done, xpQuest(q)));
    for (let d of dates) {
      if (full(d)) plus(d, 30);
      if (db.reviews[d]) plus(d, 10);
    }
    let start = week(dates[0] || today);
    for (let w = start; w <= today; w = add(w, 7)) {
      let end = add(w, 6),
        ds = range(w, end),
        gs = activeGoals(w),
        win = gs.length > 0;
      for (let a of gs) {
        let n = 0,
          hit;
        for (let s of ss
          .filter((s) => s.cat === a.cat && ds.includes(s.d))
          .sort((a, b) => a.d.localeCompare(b.d))) {
          n += s.sec;
          if (n >= a.hours * 3600) {
            hit = s.d;
            break;
          }
        }
        if (hit) {
          plus(hit, 50);
          goalsMet.push(w + '|' + a.cat);
        } else win = false;
      }
      const qs = done.filter((q) => ds.includes(q.done));
      for (let i of uniq(qs.map((q) => q.cat)).filter((i) => i >= 0)) {
        let c = qs.filter((q) => q.cat === i);
        if (c.some((q) => q.type === 0) && c.some((q) => q.type === 1) && c.some((q) => q.del))
          trio = true;
      }
      if (end > cutoff || (end === today && !db.reviews[end])) continue;
      let plans = ds.filter((d) => db.lock[d] && !rest(d) && (original(d).length || daily(d))),
        n = plans.length,
        met = plans.filter((d) =>
          fulfilled(
            d,
            ss.filter((s) => s.d === d),
          ),
        ).length;
      weeks.push({
        w,
        n,
        met,
        pass: n >= 3 && met / n >= 0.8,
        bad: n > 0 && met / n < 0.5,
        special: win && n > 0 && plans.filter(full).length / n >= 0.8 && qs.some((q) => q.del),
      });
    }
    for (let [i, d] of Object.entries(db.won)) plus(d, prizes[rare.indexOf(badges[i][3])]);
    let total = sum(Object.values(xp)),
      lv = 1 + Math.floor(total / 400),
      rank = limits.findLastIndex((n) => n <= lv);
    let counts = [
      done.length,
      sessionSum(ss),
      weeks.filter((w) => w.pass).length,
      done.filter((q) => q.del).length,
      dates.filter(full).length,
    ];
    let secrets = [
      active.some((d, i) => i && span(active[i - 1], d) >= 9 && done.some((q) => q.done === d)),
      done.some((q) => uniq(deferred(q).map((x) => x.from)).length >= 3),
      trio,
      weeks.some((w, i) => i >= 3 && w.pass && weeks[i - 1].pass && weeks[i - 2].bad && weeks[i - 3].bad),
      weeks.some((w, i) => i >= 3 && weeks.slice(i - 3, i + 1).every((x) => x.special)),
    ];
    return {
      xp,
      active,
      lv,
      total,
      rank,
      counts,
      secrets,
      weeks,
      goalsMet,
    };
  }
  const group = (i) => cut.findLastIndex((a) => i >= a),
    units = ['quests', 'foco', 'semanas', 'entregas', 'dias'];
  function getRequirements(i, stats) {
    let j = group(i),
      req =
        j < 5
          ? [[j, needs[i]]]
          : j === 5
            ? [[5, 1]]
            : i === 34
              ? [
                  [1, 900000],
                  [0, 500],
                  [3, 15],
                  [2, 12],
                ]
              : [
                  [1, 3600000],
                  [0, 1000],
                  [3, 50],
                  [2, 52],
                  [4, 100],
                ];
    return req.map(([k, n]) => ({
      k,
      n,
      v: k === 5 ? +stats.secrets[i - 29] : stats.counts[k],
    }));
  }
  const attrs = [
    ['STR', 'Força', 'Treinos, artes marciais, corrida e cardio.', '#ffac76'],
    ['INT', 'Inteligência', 'Estudo, leitura, prática e projetos.', '#77dcff'],
    ['FE', 'Espiritualidade', 'Devocional, oração e leitura bíblica.', '#e3b1ff'],
  ];
  const labelAttr = (k) => (k === 'FE' ? 'FÉ' : k);
  const normAttr = (s) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  function recommend(q) {
    const name = normAttr(q.name || ''),
      cat = normAttr(catName(q.cat));
    function guess(s) {
      if (
        /\b(devociona(is|l)|biblia|biblic[oa]s?|oracao|oracoes|orar|rezar|culto|igreja|salmos?|evangelho|espiritualidade|fe|jejum espiritual)\b/.test(
          s,
        )
      )
        return 'FE';
      if (
        /\b(academia|correr|corrida|caminhada|bike|ciclismo|pedalar|musculacao|cardio|aerobico|esteira|trote|futebol|pilates|esportes|luta|lutas|mma|natacao|nadar|treino|treinar|artes? marcia(is|l)|jiu[ -]?jitsu|muay thai|judo|karate|boxe|crossfit|esporte|yoga|atividade fisica|calistenia|alongamento)\b/.test(
          s,
        )
      )
        return 'STR';
      if (
        /\b(ler|leitura|estudos?|estudar|aprender|aulas?|cursos?|simulados?|revisar|revisao|certificacao|programar|codigo|ingles|projetos?|flashcards?|aws|rag|algoritmos?|ia|desenvolvimento|matematica|prova|pesquisa|implementar|escrever|livro|faculdade)\b/.test(
          s,
        )
      )
        return 'INT';
      return '';
    }
    return (
      (/trein(ar|o) (de )?(ingles|ia|programacao|modelo|algoritmos|redacao|pronuncia)/.test(name)
        ? 'INT'
        : guess(name)) ||
      guess(cat) ||
      (cat === 'saude' ? 'STR' : [0, 2, 3].includes(q.type) ? 'INT' : '')
    );
  }
  function attribute(q) {
    if (q.attr === 'none') return '';
    if (attrs.some((a) => a[0] === q.attr)) return q.attr;
    return q.done && q.earned != null ? q.earned : recommend(q);
  }
  function ensure(d) {
    if (!d) return;
    for (let s of db.series) {
      if (
        d < s.first ||
        (s.until && d >= s.until) ||
        s.skip.includes(d) ||
        db.tasks.some((q) => q.series === s.id && q.occasion === d)
      )
        continue;
      if (
        (s.freq === 'work' && [6, 0].includes(dow(d))) ||
        (s.freq === 'week' && dow(d) !== dow(s.first)) ||
        (s.freq === 'days' && !s.days.includes(dow(d)))
      )
        continue;
      let q = make(s.template.name, d);
      Object.assign(q, s.template, {
        series: s.id,
        occasion: d,
        created: s.first,
      });
      if (q.p && !priorityOK(q, d)) q.p = false;
    }
  }
  function priorityOK(q, d) {
    return onDay(d).filter((a) => a !== q && !a.cancel && a.p).length < 3;
  }
  function catchUp() {
    const last = db.lastDay || today;
    if (last < today) {
      for (let day = last; day < today; day = add(day, 1)) {
        ensure(day);
        if (!db.lock[day] && onDay(day).some((q) => !q.cancel)) lock(day);
      }
    }
    db.lastDay = today;
    ensure(today);
  }
  function newPlayer() {
    return {
      seq: 0,
      name: 'Jogador',
      onboarded: false,
      title: null,
      frame: 0,
      effect: false,
      high: 1,
      highRank: 0,
      lock: {},
      tasks: [],
      time: [],
      goals: [],
      reviews: {},
      won: {},
      log: [],
      series: [],
      cats: [
        'Engenharia de IA',
        'AWS',
        'Desenvolvimento',
        'Inglês',
        'Carreira',
        'Leitura',
        'Pessoal',
        'Saúde',
        'Fé',
      ].map((name, i) => ({
        name,
        color: [
          '#64dcff',
          '#f5be68',
          '#ba9eff',
          '#6ce1ac',
          '#f795c5',
          '#e6d489',
          '#95b5ff',
          '#fc9079',
          '#e3b1ff',
        ][i],
        icon: ['skill', 'cloud', 'code', 'book', 'bag', 'book', 'home', 'heart', 'FE'][i],
      })),
      types: [...types0],
      issues: [...issues0],
      cfg: {
        mode: 0,
        focus: 25,
        short: 5,
        long: 20,
        every: 4,
        cap: 0,
        daily: 0,
        rest: [0],
        start: 1,
        sound: false,
        volume: 65,
        motion: 0,
        bg: 0,
      },
      since: today,
    };
  }
  function validDate(s) {
    return /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(s) && Number.isFinite(+date(s)) && add(s, 0) === s;
  }
  return {
    badges,
    days,
    types0,
    issues0,
    modeNames,
    ranks,
    limits,
    classes,
    colors,
    rare,
    prizes,
    groups,
    cut,
    needs,
    date,
    add,
    dow,
    week,
    span,
    range,
    fmt,
    pad,
    clock,
    dur,
    sum,
    pct,
    rate,
    uniq,
    esc,
    task,
    tasks,
    onDay,
    original,
    rest,
    daily,
    catName,
    typeName,
    sessionSum,
    sessions,
    timeOf,
    xpBase,
    xpQuest,
    make,
    lock,
    record,
    move,
    deferred,
    full,
    goalHit,
    fulfilled,
    activeGoals,
    goalTime,
    planned,
    ledger,
    group,
    units,
    getRequirements,
    attrs,
    labelAttr,
    normAttr,
    recommend,
    attribute,
    ensure,
    priorityOK,
    catchUp,
    newPlayer,
    validDate,
  };
}
