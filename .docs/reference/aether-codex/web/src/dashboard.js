export function setupDashboard(ctx) {
  function defaults() {
    return {
      period: 0,
      cat: -2,
      type: -1,
      p: false,
      del: false,
      match: true,
      start: ctx.week(ctx.today),
      end: ctx.today,
    };
  }
  function bounds() {
    let f = ctx.filters,
      p = f.period,
      w = ctx.week(ctx.today),
      m = ctx.today.slice(0, 8) + '01',
      start =
        p === 0
          ? w
          : p === 1
            ? ctx.add(w, -7)
            : p === 2
              ? m
              : p === 3
                ? ctx.add(m, -1).slice(0, 8) + '01'
                : f.start,
      end = [ctx.today, ctx.add(w, -1), ctx.today, ctx.add(m, -1), f.end][p];
    let a =
        p === 2 || p === 3
          ? ctx.add(start, -1).slice(0, 8) + '01'
          : p <= 1
            ? ctx.add(start, -7)
            : ctx.add(start, -ctx.span(start, end)),
      b =
        p === 4 || p === 1 || p === 3 || !f.match
          ? ctx.add(start, -1)
          : ctx.add(a, ctx.span(start, end) - 1);
    return [start, end, a, b];
  }
  function analytics(a, b, f = ctx.filters) {
    let inRange = (d) => d >= a && d <= b,
      ds = ctx.range(a, b);
    const match = (q, p = q.p, cat = q.cat, type = q.type) =>
      (f.cat === -2 || cat === f.cat) &&
      (f.type === -1 || type === f.type) &&
      (!f.del || q.del) &&
      (!f.p || p);
    const all = ctx.tasks(),
      ps = [],
      plan = [],
      moves = [],
      blocks = [],
      done = [],
      ss = ctx.db.time.filter(
        (s) => inRange(s.d) && match(ctx.task(s.id), ctx.task(s.id).p, s.cat, s.type),
      );
    for (let q of all) {
      let hist = q.moves.filter((m) => inRange(m.from)),
        prio =
          hist.some((m) => m.p) ||
          (inRange(q.date) && q.p) ||
          ds.some((d) => ctx.db.lock[d]?.ids.includes(q.id));
      if (!match(q, prio)) continue;
      if (inRange(q.done)) done.push(q);
      if (inRange(q.date) || hist.length) {
        let dates = ctx.uniq([...hist.map((m) => m.from), ...(inRange(q.date) ? [q.date] : [])]);
        let priority = dates.some((d) =>
          ctx.db.lock[d]
            ? ctx.original(d).includes(q.id)
            : q.date === d
              ? q.p
              : hist.some((m) => m.from === d && m.p),
        );
        plan.push({
          ...q,
          est: hist[0]?.est ?? q.est,
          p: prio,
        });
        if (priority) ps.push(q);
      }
      for (let m of hist) {
        if (m.to > m.from) moves.push(q);
        blocks.push({
          ...m,
          id: q.id,
          d: m.from,
        });
      }
    }
    for (let d of ds)
      for (let e of ctx.db.reviews[d]?.blocks || []) if (match(ctx.task(e.id))) blocks.push(e);
    const count = (l) => l.filter((q) => inRange(q.done)).length,
      logged = ctx.uniq([...ss.map((s) => s.d), ...done.map((q) => q.done)]),
      plannedDays = ds.filter((d) => !ctx.rest(d) && plan.some((q) => ctx.planned(q, d))),
      met = plannedDays.filter(
        (d) =>
          ctx.fulfilled(
            d,
            ss.filter((s) => s.d === d),
          ) &&
          (ctx.goalHit(
            d,
            ss.filter((s) => s.d === d),
          ) ||
            done.some((q) => q.done === d && ctx.original(d).includes(q.id))),
      );
    const de = ctx.uniq(moves),
      del = done.filter((q) => q.del),
      sec = ctx.sessionSum(ss),
      est = ctx.sum(plan, (q) => q.est * 60),
      pc = ps.filter((q) => inRange(q.done) && ctx.original(q.done).includes(q.id)).length,
      dc = count(plan);
    return {
      ds,
      plan,
      ps,
      ss,
      blocks,
      done,
      del,
      logged,
      plannedDays,
      met,
      de,
      sec,
      est,
      pc,
      dc,
      values: [
        sec,
        done.length,
        plan.length ? ctx.pct(dc, plan.length) : null,
        ps.length ? ctx.pct(pc, ps.length) : null,
        logged.length,
        del.length,
        de.length,
      ],
    };
  }
  const breakdown = (ss) =>
    ctx
      .uniq(ss.map((s) => s.cat))
      .map((i) =>
        ctx.line(ctx.esc(ctx.catName(i)), ctx.dur(ctx.sessionSum(ss.filter((s) => s.cat === i)))),
      )
      .join('') || ctx.mut('Sem tempo registrado.');
  const qList = (l, show = (q) => ctx.statusOf(q)) =>
    l
      .map((q) =>
        ctx.btn(
          '<span>' + ctx.esc(q.name) + '</span>' + ctx.mut(show(q)),
          () => ctx.detail(ctx.task(q.id)),
          'list',
        ),
      )
      .join('') || ctx.empty('Sem quests neste recorte.');
  const periods = ['Semana atual', 'Semana anterior', 'Mês atual', 'Mês anterior', 'Personalizado'];
  function setPeriod() {
    ctx.pop(
      'Período',
      ctx.sel('period', periods, ctx.filters.period) +
        '<div id="dates">' +
        ctx.grid(
          ctx.field('De', ctx.input('from', ctx.filters.start, 'date')),
          ctx.field('Até', ctx.input('to', ctx.filters.end, 'date', 'max="' + ctx.today + '"')),
        ) +
        '</div>' +
        ctx.check('match', 'Comparar os mesmos dias decorridos', ctx.filters.match) +
        ctx.buttons(
          ctx.primary('Aplicar', () => {
            if (
              ctx.num('period') === 4 &&
              (!ctx.validDate(ctx.val('from')) ||
                !ctx.validDate(ctx.val('to')) ||
                ctx.val('from') > ctx.val('to') ||
                ctx.val('to') > ctx.today ||
                ctx.span(ctx.val('from'), ctx.val('to')) > 366)
            )
              return ctx.fail('Escolha até 366 dias, terminando até hoje.');
            Object.assign(ctx.filters, {
              period: ctx.num('period'),
              start: ctx.val('from'),
              end: ctx.val('to'),
              match: ctx.yes('match'),
            });
            ctx.closePop();
            ctx.render();
          }),
        ),
    );
    ctx.$('period').onchange = () => (ctx.$('dates').hidden = ctx.num('period') !== 4);
    ctx.$('period').onchange();
  }
  function resetFilters() {
    ctx.filters = defaults();
    ctx.closePop();
    ctx.render();
  }
  function filterMenu() {
    ctx.pop(
      'Filtros',
      ctx.field('Categoria', ctx.sel('fc', [[-2, 'Todas'], ...ctx.catOpts(-1, true)], ctx.filters.cat)) +
        ctx.field(
          'Tipo de atividade',
          ctx.sel('ft', [[-1, 'Todos'], ...ctx.db.types.map((n, i) => [i, n])], ctx.filters.type),
        ) +
        ctx.check('fp', 'Apenas prioridades', ctx.filters.p) +
        ctx.check('fe', 'Apenas entregas', ctx.filters.del) +
        ctx.buttons(
          ctx.primary('Aplicar', () => {
            Object.assign(ctx.filters, {
              cat: ctx.num('fc'),
              type: ctx.num('ft'),
              p: ctx.yes('fp'),
              del: ctx.yes('fe'),
            });
            ctx.closePop();
            ctx.render();
          }),
          ctx.minor('Limpar', resetFilters),
        ),
    );
  }
  const names = ['Foco', 'Concluídas', 'Conclusão', 'Prioridades', 'Dias ativos', 'Entregas', 'Adiadas'];
  function value(n, i) {
    return n == null ? '—' : !i ? ctx.dur(n) : n + ([2, 3].includes(i) ? '%' : '');
  }
  function delta(a, b, i) {
    if (a == null || b == null) return '—';
    let points = i === 2 || i === 3,
      rel = [0, 1, 6].includes(i) && b;
    let d = rel ? Math.round((100 * (a - b)) / b) : a - b;
    return (d > 0 ? '+' : '') + (i === 0 && !b ? ctx.dur(d) : d) + (points ? ' p.p.' : rel ? '%' : '');
  }
  function dashboard() {
    let [a, b, x, y] = bounds(),
      A = analytics(a, b),
      B = analytics(x, y),
      f = ctx.filters,
      labels = [
        f.cat !== -2 ? ctx.catName(f.cat) : '',
        f.type !== -1 ? ctx.typeName(f.type) : '',
        f.p ? 'Prioridades' : '',
        f.del ? 'Entregas' : '',
      ].filter(Boolean);
    let top =
      ctx.row(
        '<div>' +
          ctx.head('Dashboard') +
          ctx.mut(
            ctx.fmt(a) + ' – ' + ctx.fmt(b) + ' · Comparação com ' + ctx.fmt(x) + ' – ' + ctx.fmt(y),
          ) +
          '</div>',
        ctx.buttons(
          ctx.minor(ctx.icon('calendar') + periods[f.period], setPeriod),
          ctx.minor(
            ctx.icon('filter') + 'Filtros' + (labels.length ? ' · ' + labels.length : ''),
            filterMenu,
          ),
        ),
        'titlebar',
      ) +
      (labels.length ? ctx.btn(ctx.esc(labels.join(' · ')) + ' ×', resetFilters, 'pill') : '') +
      ctx.tabs(['Visão geral', 'Execução', 'Diagnóstico'], ctx.tab, (i) => {
        ctx.tab = i;
        ctx.render();
      });
    let goals = goalsView(A);
    if (!A.plan.length && !A.ss.length && !A.done.length && !A.blocks.length)
      return (
        top +
        ctx.panel(
          '',
          ctx.empty(
            labels.length ? 'Nenhum resultado para os filtros.' : 'Sem registros neste período.',
            ctx.buttons(
              ctx.minor(
                labels.length ? 'Limpar filtros' : 'Mudar período',
                labels.length ? resetFilters : setPeriod,
              ),
              ctx.minor('Planejar hoje', () => ctx.go('Hoje')),
            ),
          ),
        ) +
        goals
      );
    if (ctx.tab === 0) {
      let measures = ctx.statStrip(
        names.map((s, i) => [
          s,
          value(A.values[i], i),
          delta(A.values[i], B.values[i], i) + ' · ant. ' + value(B.values[i], i),
        ]),
      );
      return (
        top +
        measures +
        '<div class="duo"><div class="column">' +
        ctx.panel(
          'Consistência',
          calendarView(A),
          ctx.mut(A.met.length + ' dias cumpridos'),
          'calendar',
        ) +
        ctx.panel('Tempo por categoria', distribution(A, B, 'cat'), '', 'skill') +
        '</div><div class="column">' +
        ctx.panel('Insights', insights(A, B), '', 'gem') +
        goals +
        '</div></div>'
      );
    }
    if (ctx.tab === 1)
      return (
        top +
        '<div class="duo"><div class="column">' +
        ctx.panel('Planejado × realizado', chart(A), '', 'dash') +
        ctx.panel('Conclusão', completion(A), '', 'quest') +
        ctx.panel(
          'Entregas',
          ctx.line('Concluídas · período anterior', A.del.length + ' · ' + B.del.length) +
            ctx.line(
              'Tempo em entregas',
              ctx.dur(ctx.sessionSum(A.ss.filter((s) => ctx.task(s.id).del))),
            ) +
            ctx
              .uniq(A.del.map((q) => q.cat))
              .map((i) =>
                ctx.fold(
                  ctx.esc(ctx.catName(i)) + ' · ' + A.del.filter((q) => q.cat === i).length,
                  qList(
                    A.del.filter((q) => q.cat === i).sort((a, b) => b.done.localeCompare(a.done)),
                    (q) => ctx.fmt(q.done) + ' ' + ctx.esc(q.ref),
                  ),
                ),
              )
              .join(''),
          '',
          'flag',
        ) +
        '</div><div class="column">' +
        ctx.panel('Concentração', focusData(A), '', 'timer') +
        ctx.panel('Tipos de atividade', distribution(A, B, 'type'), '', 'skill') +
        '</div></div>'
      );
    return (
      top +
      '<div class="duo"><div class="column">' +
      ctx.panel('Impedimentos', obstacles(A, B), '', 'flag') +
      ctx.panel(
        'Tarefas adiadas',
        qList(
          A.de.sort((x, y) => ctx.deferred(y).length - ctx.deferred(x).length),
          (q) =>
            (q.p ? '★ ' : '') + ctx.deferred(q).length + ' vezes · desde ' + ctx.fmt(q.moves[0]?.from),
        ),
        '',
        'calendar',
      ) +
      ctx.panel('Erros de estimativa', errors(A), '', 'timer') +
      '</div><div class="column">' +
      ctx.panel('Padrões recorrentes', insights(A, B, true), '', 'gem') +
      ctx.panel(
        'Reflexões',
        A.ds
          .slice()
          .reverse()
          .filter((d) => ctx.db.reviews[d] && (!labels.length || A.plan.some((q) => ctx.planned(q, d))))
          .map((d) =>
            ctx.fold(ctx.fmt(d, true) + ' · ' + (ctx.db.reviews[d].rating || '—') + '/5', reflection(d)),
          )
          .join('') || ctx.empty('Nenhuma reflexão no período.'),
        '',
        'book',
      ) +
      '</div></div>'
    );
  }
  function distribution(A, B, k) {
    let keys = ctx.uniq([...A.ss, ...A.plan, ...A.done].map((o) => o[k])),
      sec = (X, i) => ctx.sessionSum(X.ss.filter((s) => s[k] === i)),
      color = (i) => (k === 'cat' ? ctx.db.cats[i]?.color || ctx.colors[0] : ctx.colors[(i + 1) % 8]);
    keys.sort((i, j) => sec(A, j) - sec(A, i));
    return (
      '<div class="split">' +
      keys
        .map(
          (i) =>
            '<i style="width:' + (100 * sec(A, i)) / (A.sec || 1) + '%;background:' + color(i) + '"></i>',
        )
        .join('') +
      '</div>' +
      keys
        .map((i) => {
          let qs = A.done.filter((q) => q[k] === i),
            ss = A.ss.filter((s) => s[k] === i),
            gm = k === 'cat' ? ctx.activeGoals(ctx.week(A.ds.at(-1))).find((a) => a.cat === i) : null;
          let label = ctx.esc(k === 'cat' ? ctx.catName(i) : ctx.typeName(i));
          return ctx.btn(
            '<span><i class="dot" style="background:' +
              color(i) +
              '"></i>' +
              label +
              '</span><span>' +
              ctx.dur(sec(A, i)) +
              ' · ' +
              ctx.rate(sec(A, i), A.sec) +
              '</span>',
            () =>
              ctx.pop(
                label,
                ctx.line('Tempo anterior', ctx.dur(sec(B, i))) +
                  ctx.line(
                    'Concluídas · sessões',
                    qs.length + ' · ' + ss.filter((s) => !s.manual).length,
                  ) +
                  (gm
                    ? ctx.line(
                        'Meta da semana',
                        ctx.dur(ctx.goalTime(gm, ctx.week(A.ds.at(-1)))) + ' / ' + gm.hours + 'h',
                      )
                    : '') +
                  qList(ctx.uniq([...qs, ...ss.map((s) => ctx.task(s.id))]), (q) =>
                    ctx.dur(ctx.sessionSum(ss.filter((s) => s.id === q.id))),
                  ),
              ),
            'list',
          );
        })
        .join('')
    );
  }
  function calendarView(A) {
    const cells = (d) => {
      let sec = ctx.sessionSum(A.ss.filter((s) => s.d === d)),
        ix = [0, 3600, 7200, 14400, 21600].filter((t) => sec > t).length;
      return ctx.btn(
        d.slice(8) + (ctx.rest(d) ? ' ☾' : ''),
        () => dayDetail(d, true),
        'cell heat' + ix,
        ctx.fmt(d) + ' · ' + ctx.dur(sec),
      );
    };
    let ds = A.ds,
      a = ds[0];
    if (ctx.filters.period === 0) ds = ctx.range(a, ctx.add(a, 6));
    if (ctx.filters.period === 2) ds = ctx.range(a, ctx.add(ctx.add(a, 32).slice(0, 8) + '01', -1));
    let labels = ctx.days.map((_, i) => ctx.days[(ctx.db.cfg.start + i) % 7]);
    return (
      `<div class="heat">${labels.map((s) => ctx.mut(s)).join('')}${'<span></span>'.repeat((ctx.dow(a) - ctx.db.cfg.start + 7) % 7)}${ds.map((d) => (d > ctx.today ? ctx.mut(d.slice(8)) : cells(d))).join('')}</div><div class="legend2">${['0', '≤1h', '≤2h', '≤4h', '≤6h', '>6h'].map((s, i) => '<span class="heat' + i + '">' + s + '</span>').join('')} ☾ Descanso</div>` +
      ctx.fold(
        'Consistência em detalhes',
        ctx.line('Dias ativos · cumpridos', A.logged.length + ' · ' + A.met.length) +
          ctx.line(
            'Descansos · sem atividade fora de descansos',
            A.ds.filter(ctx.rest).length +
              ' · ' +
              A.ds.filter((d) => !ctx.rest(d) && !A.logged.includes(d)).length,
          ) +
          ctx.line(
            'Média por dia ativo',
            A.logged.length ? ctx.dur(Math.round(A.sec / A.logged.length)) : '—',
          ) +
          ctx.line(
            'Planejados com atividade',
            ctx.rate(A.plannedDays.filter((d) => A.logged.includes(d)).length, A.plannedDays.length),
          ) +
          ctx.days
            .map((n, i) => ctx.line(n, ctx.dur(ctx.sessionSum(A.ss.filter((s) => ctx.dow(s.d) === i)))))
            .join('') +
          ctx.mut('Cumprido = prioridade concluída ou meta diária de foco atingida.'),
      )
    );
  }
  function reflection(d) {
    let a = ctx.db.reviews[d];
    return a
      ? ctx.line('Avaliação', (a.rating || '—') + '/5') +
          ['good', 'hard', 'next']
            .map((k, i) =>
              a[k] ? ctx.ptext(['Funcionou', 'Dificuldade', 'Amanhã'][i] + ' · ' + ctx.esc(a[k])) : '',
            )
            .join('')
      : 'Sem revisão registrada.';
  }
  function dayDetail(d, filtered = false) {
    let a = analytics(d, d, filtered ? ctx.filters : defaults());
    ctx.pop(
      ctx.days[ctx.dow(d)] + ' · ' + ctx.fmt(d, true),
      ctx.statStrip([
        ['Foco', ctx.dur(a.sec)],
        ['Concluídas', a.dc + '/' + a.plan.length],
        ['Adiadas', a.de.length],
        ['XP do dia', '+' + (ctx.stats.xp[d] || 0)],
      ]) +
        qList(a.plan, (q) =>
          q.done === d
            ? 'Concluída'
            : q.moves.some((m) => m.from === d && m.to > d)
              ? 'Adiada'
              : q.date !== d
                ? 'Transferida'
                : q.cancel
                  ? 'Cancelada'
                  : 'Pendente',
        ) +
        ctx.fold('Foco e sessões', breakdown(a.ss) + a.ss.map(ctx.sessionRow).join('')) +
        ctx.fold(
          'Impedimentos',
          obstacles(a, analytics(ctx.add(d, -1), ctx.add(d, -1), filtered ? ctx.filters : defaults())),
        ) +
        ctx.fold('Reflexão', reflection(d)) +
        ctx.buttons(
          ctx.minor('Abrir dia', () => {
            ctx.screenId = 'Hoje';
            ctx.choose(d);
          }),
        ),
      true,
    );
  }
  function chart(A) {
    let bins = A.ds.length <= 7 ? A.ds : ctx.uniq(A.ds.map(ctx.week)),
      daily = A.ds.length <= 7;
    let points = bins.map((d) => {
        let arr = daily ? [d] : A.ds.filter((a) => ctx.week(a) === d),
          p = arr.map((day) => analytics(day, day));
        return [ctx.sum(p, (x) => x.est), ctx.sum(p, (x) => x.sec), arr];
      }),
      max = Math.max(1, ...points.flatMap((p) => p.slice(0, 2)));
    return (
      ctx.line('Previsto · realizado', ctx.dur(A.est) + ' · ' + ctx.dur(A.sec)) +
      `<div class="chart">${points.map(([a, b, arr], i) => ctx.btn('<div><i style="height:' + (a / max) * 100 + '%"></i><i style="height:' + (b / max) * 100 + '%"></i></div>' + ctx.mut(daily ? ctx.days[ctx.dow(arr[0])] : ctx.fmt(arr[0])), () => (daily ? dayDetail(arr[0], true) : ctx.pop('Semana · ' + ctx.fmt(arr[0]), arr.map((d) => ctx.btn(ctx.fmt(d) + ctx.mut(ctx.dur(analytics(d, d).sec)), () => dayDetail(d, true), 'list')).join(''))), 'col', ctx.fmt(arr[0]) + ' · ' + ctx.dur(a) + ' / ' + ctx.dur(b))).join('')}</div>` +
      ctx.mut('◼ Planejado por data  ·  <span class="cyan">◼ Realizado</span>') +
      ctx.line('Diferença total · quests únicas', ctx.dur(A.sec - A.est)) +
      ctx.line('Sem estimativa', A.plan.filter((q) => !q.est).length) +
      ctx.fold('Desvios de estimativa', errors(A))
    );
  }
  function diffTime(A, q) {
    return ctx.sessionSum(A.ss.filter((s) => s.id === q.id)) - q.est * 60;
  }
  function errors(A) {
    let qs = A.plan.filter((q) => q.est),
      over = qs.filter((q) => diffTime(A, q) > 0).sort((a, b) => diffTime(A, b) - diffTime(A, a));
    return (
      (over.length
        ? qList(over, (q) => '+' + ctx.dur(diffTime(A, q)))
        : ctx.mut('Sem estimativas excedidas.')) +
      ctx.fold(
        'Diferença por categoria',
        ctx
          .uniq(qs.map((q) => q.cat))
          .map((i) => [
            ctx.esc(ctx.catName(i)),
            ctx.sum(
              qs.filter((q) => q.cat === i),
              (q) => diffTime(A, q),
            ),
          ])
          .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
          .map(([c, v]) => ctx.line(c, ctx.dur(v)))
          .join(''),
      )
    );
  }
  function completion(A) {
    return (
      ctx.line('Planejadas · concluídas', A.plan.length + ' · ' + A.dc) +
      ctx.line(
        'Pendentes · canceladas',
        A.plan.filter((q) => !q.cancel && !q.done && !A.de.some((t) => t.id === q.id)).length +
          ' · ' +
          A.plan.filter((q) => q.cancel).length,
      ) +
      ctx.line('Reagendadas', A.de.length) +
      ctx.line('Prioridades', A.pc + ' / ' + A.ps.length) +
      ctx.line('Conclusão geral', ctx.rate(A.dc, A.plan.length)) +
      ctx.fold(
        'Por categoria',
        ctx
          .uniq(A.plan.map((q) => q.cat))
          .map((i) => {
            let l = A.plan.filter((q) => q.cat === i);
            return ctx.line(
              ctx.esc(ctx.catName(i)),
              ctx.rate(l.filter((q) => A.ds.includes(q.done)).length, l.length),
            );
          })
          .join(''),
      ) +
      ctx.fold('Ver quests', qList(A.plan))
    );
  }
  function focusData(A) {
    let l = A.ss.filter((s) => !s.manual),
      slots = Array.from(
        {
          length: 8,
        },
        (_, i) => l.filter((s) => Math.floor(s.start / 10800) === i),
      );
    return (
      ctx.line(
        'Sessões · média',
        l.length + ' · ' + (l.length ? ctx.dur(Math.round(ctx.sessionSum(l) / l.length)) : '—'),
      ) +
      ctx.line('Foco médio por dia', ctx.dur(Math.round(A.sec / A.ds.length))) +
      ctx.line(
        'Interrompidas · pausas',
        l.filter((s) => s.early).length + ' · ' + ctx.sum(l, (s) => s.pauses),
      ) +
      ctx.line('Tempo manual', ctx.dur(A.sec - ctx.sessionSum(l))) +
      ctx.fold(
        'Distribuição por início da sessão',
        slots
          .map(
            (s, i) =>
              ctx.line(
                ctx.pad(i * 3) + 'h – ' + ctx.pad(i * 3 + 3) + 'h',
                s.length + ' · ' + ctx.dur(ctx.sessionSum(s)),
              ) + ctx.bar(ctx.pct(ctx.sessionSum(s), ctx.sessionSum(l))),
          )
          .join(''),
        true,
      ) +
      ctx.fold('Sessões e registros manuais', A.ss.slice().reverse().map(ctx.sessionRow).join(''))
    );
  }
  function obstacles(A, B) {
    let keys = ctx
      .uniq(A.blocks.map((a) => a.reason || ''))
      .sort(
        (a, b) =>
          A.blocks.filter((x) => x.reason === b).length - A.blocks.filter((x) => x.reason === a).length,
      );
    return (
      (keys.length && !keys.includes('') ? ctx.mut('Sem motivo informado · 0') : '') +
        keys
          .map((key) => {
            let l = A.blocks.filter((x) => (x.reason || '') === key);
            return ctx.fold(
              ctx.esc(key || 'Sem motivo informado') +
                ' · ' +
                l.length +
                ' (' +
                ctx.rate(l.length, A.blocks.length) +
                ')',
              ctx.line(
                'Anterior · semanas afetadas',
                B.blocks.filter((x) => x.reason === key).length +
                  ' · ' +
                  ctx.uniq(l.map((x) => ctx.week(x.d))).length,
              ) +
                l
                  .map((e) =>
                    ctx.btn(
                      ctx.esc(ctx.task(e.id)?.name) + ctx.mut(ctx.fmt(e.d) + ' · ' + ctx.esc(e.note)),
                      () => ctx.detail(ctx.task(e.id)),
                      'list',
                    ),
                  )
                  .join(''),
            );
          })
          .join('') || ctx.empty('Sem impedimentos registrados.')
    );
  }
  function goalsView(A) {
    let w = ctx.week(A.ds.at(-1)),
      goals = ctx.activeGoals(w).filter((a) => ctx.filters.cat === -2 || a.cat === ctx.filters.cat);
    return ctx.panel(
      'Metas semanais',
      ctx.mut('Semana de ' + ctx.fmt(w) + ' · totais da categoria') +
        goals.map(goalBar).join('') +
        (goals.length
          ? ''
          : ctx.empty(
              'Nenhuma meta neste recorte.',
              ctx.minor('Criar meta', () => ctx.goalEdit(null, w)),
            )),
      ctx.btn('Gerenciar', () => ctx.settings(3), 'link'),
      'flag',
    );
    function goalBar(a) {
      let n = ctx.goalTime(a, w),
        target = a.hours * 3600;
      return ctx.btn(
        '<div>' +
          ctx.line(ctx.esc(ctx.catName(a.cat)), ctx.rate(n, target)) +
          ctx.bar(ctx.pct(n, target), ctx.db.cats[a.cat].color) +
          ctx.mut(
            ctx.dur(n) +
              ' / ' +
              a.hours +
              'h · ' +
              (n >= target ? 'Atingida' : 'Faltam ' + ctx.dur(target - n)),
          ) +
          '</div>',
        () => ctx.goalHistory(a),
        'badgeRow',
      );
    }
  }
  function insights(A, B, all = false) {
    let pos = [],
      att = [],
      count = (key) => A.blocks.filter((m) => m.reason === key).length;
    for (let i of [2, 3, 5])
      if (A.values[i] > B.values[i] && B.values[i] != null && B.plan.length)
        pos.push([
          names[i] + ' · +' + delta(A.values[i], B.values[i], i).replace('+', ''),
          () =>
            ctx.line('Atual · anterior', value(A.values[i], i) + ' · ' + value(B.values[i], i)) +
            qList(i === 5 ? A.del : i === 3 ? A.ps : A.plan),
        ]);
    let delayed = A.de.filter((q) => ctx.deferred(q).length >= 3);
    if (delayed.length)
      att.push([
        delayed.length +
          (delayed.length === 1
            ? ' quest adiada três vezes ou mais'
            : ' quests adiadas três vezes ou mais'),
        () => qList(delayed),
        'Divida “' + ctx.esc(delayed[0].name) + '” em uma primeira etapa de 15 minutos.',
      ]);
    for (let k of ctx.uniq(A.blocks.map((x) => x.reason)).filter((k) => k && count(k) > 1))
      att.push([
        ctx.esc(k) + ' · ' + count(k) + ' ocorrências',
        () => obstacles(A, B),
        'Revise os impedimentos antes de planejar a próxima semana.',
      ]);
    let over = A.plan.filter((q) => q.est && diffTime(A, q) > 0);
    if (over.length > 1)
      att.push([
        over.length + ' estimativas excedidas',
        () => errors(A),
        'Use o tempo realizado como referência para tarefas semelhantes.',
      ]);
    let heavy = A.ds.filter(
      (d) => !ctx.rest(d) && ctx.db.lock[d]?.cap && analytics(d, d).est > ctx.db.lock[d].cap * 60,
    );
    if (heavy.length > 1)
      att.push([
        'Carga acima do disponível em ' + heavy.length + ' dias',
        () => heavy.map((d) => ctx.line(ctx.fmt(d), ctx.dur(analytics(d, d).est))).join(''),
        'Reduza a carga planejada nos próximos dias.',
      ]);
    if (A.ps.length >= 3 && A.pc / A.ps.length < 0.5)
      att.push([
        'Menos da metade das prioridades concluída',
        () => qList(A.ps),
        'Comece o dia com uma prioridade.',
      ]);
    let w = ctx.week(A.ds.at(-1));
    for (let a of ctx.activeGoals(w).filter((a) => ctx.filters.cat === -2 || ctx.filters.cat === a.cat)) {
      let practice = (X) => X.ss.filter((s) => s.cat === a.cat && s.type === 1),
        cur = ctx.sessionSum(practice(A)),
        past = ctx.sessionSum(practice(B));
      if (past > cur && A.plan.some((q) => q.cat === a.cat && q.type === 1 && q.p))
        att.push([
          'Menos prática em ' + ctx.esc(ctx.catName(a.cat)),
          () =>
            ctx.line('Atual · anterior', ctx.dur(cur) + ' · ' + ctx.dur(past)) +
            qList(A.plan.filter((q) => q.cat === a.cat && q.type === 1)),
          'Reserve um bloco para a prática prioritária da categoria.',
        ]);
      let n = ctx.goalTime(a, w),
        k = ctx.esc(ctx.catName(a.cat)),
        show = () =>
          ctx.line(k, ctx.dur(n) + ' / ' + a.hours + 'h') +
          qList(
            ctx.uniq(
              ctx.db.time
                .filter((s) => s.cat === a.cat && ctx.week(s.d) === w)
                .map((s) => ctx.task(s.id)),
            ),
          );
      if (n >= a.hours * 3600) pos.push(['Meta de ' + k + ' atingida', show]);
      else if (n === 0 || (ctx.add(w, 6) < ctx.today && n < a.hours * 2520))
        att.push([
          k + ' · ' + ctx.rate(n, a.hours * 3600) + ' da meta',
          show,
          'Reserve um bloco para ' + k + ' na próxima semana.',
        ]);
    }
    const section = (title, list) =>
      list.length
        ? '<h3>' +
          title +
          '</h3>' +
          list
            .slice(0, all ? list.length : 3)
            .map(([s, f, hint]) =>
              ctx.btn(
                s + ctx.icon('next'),
                () => ctx.pop('Evidências', ctx.ptext(s) + f() + (hint ? ctx.ptext(hint) : ''), true),
                'list',
              ),
            )
            .join('')
        : '';
    return (
      section('Pontos positivos', pos) +
      section('Pontos de atenção', att) +
      (att.length
        ? '<h3>Sugestão</h3>' + ctx.ptext(att[0][2])
        : pos.length
          ? ''
          : ctx.empty('Ainda não há evidências suficientes para uma comparação.'))
    );
  }
  return { defaults, analytics, breakdown, dashboard, dayDetail };
}
