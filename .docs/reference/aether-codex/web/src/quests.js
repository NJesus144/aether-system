export function setupQuests(ctx) {
  function catOpts(id = -1, all = false) {
    return [
      [-1, 'Não categorizado'],
      ...ctx.db.cats.flatMap((c, i) => (!c.archived || id === i || all ? [[i, c.name]] : [])),
    ];
  }
  function reasons(id, v = '') {
    return ctx.sel(id, [['', 'Sem motivo informado'], ...ctx.db.issues.map((s) => [s, s])], v);
  }
  function dayChecks(prefix, values) {
    return (
      '<div class="dayChecks">' +
      ctx.days.map((s, i) => ctx.check(prefix + i, s, values.includes(i))).join('') +
      '</div>'
    );
  }
  function editQuest(q = null, d = ctx.view, scope = 'single') {
    const x = q || {
        date: d,
        p: false,
        cat: -1,
        type: 5,
      },
      s = ctx.db.series.find((a) => a.id === x.series);
    let more =
      ctx.grid(
        ctx.field('Data', ctx.input('date', x.date, 'date')),
        ctx.field('Estimativa · min', ctx.input('est', x.est || '', 'number', 'min="1" max="1440"')),
        ctx.field('Categoria', ctx.sel('cat', catOpts(x.cat), x.cat)),
        ctx.field('Tipo de atividade', ctx.sel('type', ctx.db.types, x.type)),
      ) +
      ctx.field('Descrição', ctx.input('desc', x.desc)) +
      ctx.field('Link ou referência', ctx.input('ref', x.ref)) +
      (!s || scope === 'future'
        ? ctx.field(
            'Repetição',
            ctx.sel(
              'freq',
              [
                ['', 'Não repetir'],
                ['daily', 'Diariamente'],
                ['work', 'Segunda a sexta'],
                ['week', 'Semanalmente'],
                ['days', 'Dias específicos'],
              ],
              s?.freq || '',
            ),
          ) +
          '<div id="weekday">' +
          dayChecks('dow', s?.days || [ctx.dow(x.date || ctx.today)]) +
          '</div>'
        : '') +
      ctx.mut('Apague a data para enviar às pendências sem data.');
    ctx.pop(
      q ? 'Editar quest' : 'Nova quest',
      '<form id="questform">' +
        ctx.field(
          'Título',
          ctx.input(
            'name',
            x.name,
            'text',
            'autofocus required maxlength="140" placeholder="O que você quer realizar?"',
          ),
        ) +
        ctx.row(ctx.check('p', 'Prioridade', x.p), ctx.check('del', 'Entrega', x.del)) +
        ctx.attrSelect(x) +
        ctx.fold('Detalhes e recorrência', more, !!q) +
        ctx.buttons(
          '<button class="primary" type="submit">Salvar quest</button>',
          ctx.minor('Cancelar', ctx.closePop),
        ) +
        '</form>',
      true,
    );
    ctx.setupAttr(x);
    if (ctx.$('freq')) {
      let f = () => (ctx.$('weekday').hidden = ctx.val('freq') !== 'days');
      ctx.$('freq').onchange = f;
      f();
    }
    ctx.$('questform').onsubmit = (e) => {
      e.preventDefault();
      let d = ctx.val('date'),
        freq = ctx.$('freq') ? ctx.val('freq') : '',
        ds = ctx.days.map((_, i) => i).filter((i) => ctx.$('dow' + i)?.checked);
      if (d && !ctx.validDate(d)) return ctx.fail('Data fora do intervalo de 2000 a 2099.');
      if (ctx.val('name').length > 140) return ctx.fail('Use até 140 caracteres.');
      if (!ctx.val('name')) return ctx.fail('Informe um título.');
      if (ctx.yes('p') && d && !ctx.priorityOK(q, d)) return ctx.fail('O dia já tem três prioridades.');
      if (freq && !d) return ctx.fail('Selecione a primeira data da série.');
      if (freq === 'days' && !ds.length) return ctx.fail('Selecione ao menos um dia da semana.');
      if (
        (freq === 'days' && !ds.includes(ctx.dow(d))) ||
        (freq === 'work' && [0, 6].includes(ctx.dow(d)))
      )
        return ctx.fail('A primeira data precisa coincidir com a frequência.');
      if (q && d !== q.date && (q.done || ctx.run?.id === q.id))
        return ctx.fail('Encerre o foco ou desfaça a conclusão antes de mudar a data.');
      if (ctx.yes('p') && !d) return ctx.fail('Informe uma data para reservar uma prioridade.');
      let data = {
        attr: ctx.val('qAttr') || 'auto',
        name: ctx.val('name'),
        desc: ctx.val('desc'),
        cat: ctx.num('cat'),
        type: ctx.num('type'),
        est: ctx.num('est'),
        p: ctx.yes('p') && !!d,
        del: ctx.yes('del'),
        ref: ctx.val('ref'),
      };
      let a = q || ctx.make(data.name, d);
      if (s && scope === 'future') {
        stopSeries(q);
        q.series = 0;
      }
      if (a.date !== d) ctx.move(a, d);
      Object.assign(a, data);
      if (a.done) {
        delete a.earned;
        a.earned = ctx.attribute(a);
      }
      if (freq) {
        a.series = ++ctx.db.seq;
        a.occasion = d;
        ctx.db.series.push({
          id: a.series,
          first: d,
          until: '',
          days: ds,
          template: data,
          freq,
          skip: [],
        });
      }
      if (ctx.screenId === 'Hoje' && (!q || q.date !== ctx.view)) ctx.view = d;
      ctx.refresh('Quest salva');
    };
  }
  function stopSeries(q) {
    let s = ctx.db.series.find((a) => a.id === q.series);
    if (!s) return;
    s.until = q.occasion;
    for (let x of ctx.tasks())
      if (x.series === s.id && x.occasion > q.occasion && !x.done && !ctx.timeOf(x)) x.removed = true;
  }
  const statusOf = (q) =>
    q.removed
      ? 'Excluída'
      : q.cancel
        ? 'Cancelada'
        : q.done
          ? 'Concluída'
          : q.base != null || ctx.run?.id === q.id
            ? 'Em andamento'
            : 'Pendente';
  function detail(q) {
    if (!q) return;
    let list = ctx
        .onDay(q.date)
        .filter((x) => !!x.p === !!q.p)
        .sort((a, b) => a.order - b.order),
      n = list.indexOf(q);
    const change = (i) => {
      let other = list[n + i];
      if (other) {
        [other.order, q.order] = [q.order, other.order];
        ctx.render();
        detail(q);
      }
    };
    let times = ctx.sessions(q.id),
      active = ctx.run?.id === q.id;
    ctx.pop(
      'Detalhes da quest',
      ctx.head(ctx.esc(q.name)) +
        ctx.ptext(ctx.esc(q.desc)) +
        ctx.line(ctx.esc(ctx.catName(q.cat)), ctx.esc(ctx.typeName(q.type))) +
        ctx.line(statusOf(q), ctx.fmt(q.date, true)) +
        ctx.line('Estimativa · foco', ctx.dur(q.est * 60) + ' · ' + ctx.dur(ctx.timeOf(q))) +
        (q.p ? ctx.line('Prioridade', 'Sim') : '') +
        (q.del ? ctx.line('Entrega', 'Sim') : '') +
        ctx.line('XP ' + (q.done ? 'recebido' : 'previsto'), ctx.xpQuest(q)) +
        ctx.line('Atributo', ctx.attrChip(q) || 'Sem atributo') +
        (q.ref ? ctx.ptext('Referência · ' + ctx.esc(q.ref)) : '') +
        (q.removed
          ? ''
          : ctx.buttons(
              q.cancel
                ? ctx.minor('Reabrir', () => ctx.reopen(q))
                : ctx.primary(q.done ? 'Desfazer conclusão' : 'Concluir', () => ctx.complete(q)),
              ctx.minor('Editar', () => editQuest(q)),
              ctx.minor('Tempo manual', () => manual(q)),
            ) +
            ctx.buttons(
              !q.done && !q.cancel ? ctx.minor('Reagendar', () => reschedule(q)) : '',
              ctx.minor(q.del ? 'Remover entrega' : 'Marcar entrega', () => {
                q.del = !q.del;
                ctx.refresh('Entrega atualizada');
              }),
              ctx.minor('Duplicar', () => {
                let x = ctx.make(q.name, q.date, q.cat, q.type, q.est, false, q.del);
                x.desc = q.desc;
                x.ref = q.ref;
                x.attr = q.attr;
                ctx.refresh('Quest duplicada');
              }),
            ) +
            ctx.fold(
              'Organizar e gerenciar',
              ctx.buttons(
                n > 0 ? ctx.minor('Subir', () => change(-1)) : '',
                n < list.length - 1 ? ctx.minor('Descer', () => change(1)) : '',
                !q.done && !q.cancel
                  ? ctx.minor('Cancelar quest', () => {
                      if (ctx.run?.id === q.id && ctx.stopRun() === null) return;
                      q.cancel = true;
                      ctx.refresh();
                    })
                  : '',
                ctx.btn(
                  'Excluir',
                  () =>
                    ctx.pop(
                      'Excluir quest?',
                      ctx.ptext(
                        'A quest sairá do plano. O tempo registrado será preservado. A experiência de conclusão será revertida.',
                      ) +
                        ctx.buttons(
                          ctx.primary('Confirmar exclusão', () => {
                            if (ctx.run?.id === q.id && ctx.stopRun() === null) return;
                            q.done = '';
                            q.removed = true;
                            ctx.refresh();
                          }),
                          ctx.minor('Voltar', () => detail(q)),
                        ),
                    ),
                  'minor danger',
                ),
              ),
            ) +
            (q.series
              ? ctx.fold(
                  'Recorrência',
                  ctx.buttons(
                    ctx.minor('Só esta ocorrência', () => editQuest(q)),
                    ctx.minor('Esta e futuras', () => editQuest(q, q.date, 'future')),
                    !q.done && !active
                      ? ctx.minor('Pular ocorrência', () => {
                          q.removed = true;
                          ctx.refresh();
                        })
                      : '',
                    ctx.minor('Encerrar série', () => {
                      stopSeries(q);
                      ctx.refresh('As próximas ocorrências foram removidas');
                    }),
                  ),
                )
              : '')) +
        ctx.fold(
          'Histórico · ' + ctx.deferred(q).length + ' adiamentos',
          ctx.line('Criada', ctx.fmt(q.created, true)) +
            q.moves
              .map((m) =>
                ctx.ptext(
                  ctx.fmt(m.from) +
                    ' → ' +
                    ctx.fmt(m.to) +
                    ' · ' +
                    ctx.esc(m.reason || 'Sem motivo') +
                    ' ' +
                    ctx.esc(m.note),
                ),
              )
              .join('') +
            (q.done ? ctx.line('Concluída', ctx.fmt(q.done, true)) : ''),
        ) +
        ctx.fold(
          'Registros de foco · ' + times.length,
          times.map(sessionRow).join('') || ctx.ptext('Sem sessões.'),
        ),
      true,
    );
  }
  function reschedule(q) {
    if (ctx.run?.id === q.id) return ctx.fail('Encerre o foco antes de transferir.');
    ctx.pop(
      'Reagendar',
      ctx.ptext(ctx.esc(q.name)) +
        ctx.field(
          'Nova data · em branco para pendências',
          ctx.input('newDate', q.date >= ctx.today ? ctx.add(q.date, 1) : ctx.today, 'date'),
        ) +
        ctx.field('Impedimento', reasons('why')) +
        ctx.field('Observação', ctx.input('note')) +
        ctx.buttons(
          ctx.primary('Salvar', () => {
            let d = ctx.val('newDate');
            if (d && !ctx.validDate(d)) return ctx.fail('Data inválida.');
            if (q.date === d) return ctx.fail('Escolha uma data diferente.');
            ctx.move(q, d, ctx.val('why'), ctx.val('note'));
            ctx.refresh('Destino · ' + ctx.fmt(d));
          }),
          ctx.minor('Voltar', () => detail(q)),
        ),
    );
  }
  function sessionRow(s) {
    return ctx.btn(
      '<span>' +
        ctx.esc(ctx.task(s.id)?.name) +
        '<br>' +
        ctx.mut(ctx.fmt(s.d) + ' · ' + (s.manual ? 'Manual' : s.early ? 'Interrompida' : 'Foco')) +
        '</span><b>' +
        ctx.dur(s.sec) +
        '</b>',
      () => sessionDetail(s),
      'list',
    );
  }
  const hhmm = (n) => ctx.pad(Math.floor(n / 3600) % 24) + ':' + ctx.pad(Math.floor((n % 3600) / 60));
  function sessionDetail(s) {
    ctx.pop(
      'Registro de foco',
      ctx.ptext(ctx.esc(ctx.task(s.id).name)) +
        ctx.line(ctx.fmt(s.d, true), ctx.dur(s.sec)) +
        ctx.line(ctx.esc(ctx.catName(s.cat)), ctx.esc(ctx.typeName(s.type))) +
        ctx.line('Início · fim', hhmm(s.start) + ' – ' + hhmm(s.start + s.sec + s.paused)) +
        ctx.line('Registro', s.manual ? 'Manual' : s.early ? 'Encerrada antes do prazo' : 'Finalizada') +
        ctx.line('Planejado', s.manual ? '—' : s.planned ? ctx.dur(s.planned) : 'Livre') +
        ctx.line('Pausas', s.pauses + ' · ' + ctx.dur(s.paused)) +
        ctx.ptext(ctx.esc(s.note)) +
        ctx.buttons(
          ctx.minor('Corrigir registro', () => manual(ctx.task(s.id), s)),
          ctx.minor('Fechar', ctx.closePop),
        ),
    );
  }
  function manual(q, s = null, recovery = null) {
    let qs = ctx
      .tasks()
      .filter((a) => a === q || (!a.cancel && a.date <= ctx.today))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    if (s && q && !qs.includes(q)) qs.unshift(q);
    if (!qs.length)
      return ctx.pop(
        'Tempo manual',
        ctx.ptext('Crie uma quest para associar o tempo.') +
          ctx.primary('Criar quest', () => editQuest(null, ctx.today)),
      );
    ctx.pop(
      'Registrar tempo',
      ctx.field(
        'Quest',
        ctx.sel(
          'manualQ',
          qs.map((a) => [a.id, a.name + ' · ' + ctx.fmt(a.date)]),
          q?.id,
        ),
      ) +
        ctx.grid(
          ctx.field(
            'Data',
            ctx.input('manualD', s?.d || recovery?.day || ctx.today, 'date', 'max="' + ctx.today + '"'),
          ),
          ctx.field(
            'Duração em minutos',
            ctx.input(
              'mins',
              s ? Math.ceil(s.sec / 60) : recovery ? Math.max(1, Math.ceil(ctx.elapsed() / 60)) : 10,
              'number',
              'min="1" max="1440"',
            ),
          ),
        ) +
        ctx.fold(
          'Horário e observação',
          ctx.field('Início opcional', ctx.input('hour', s ? hhmm(s.start) : '', 'time')) +
            ctx.field('Observação', ctx.input('note', s?.note)),
        ) +
        ctx.buttons(
          ctx.primary('Registrar tempo', () => {
            let x = ctx.task(ctx.num('manualQ')),
              d = ctx.val('manualD'),
              sec = ctx.num('mins') * 60,
              h = ctx.val('hour');
            if (
              !x ||
              !ctx.validDate(d) ||
              d > ctx.today ||
              !Number.isInteger(sec) ||
              sec <= 0 ||
              sec > 86400
            )
              return ctx.fail('Verifique a data e a duração.');
            let start = h ? +h.slice(0, 2) * 3600 + +h.slice(3) * 60 : 0;
            let blocks = ctx.db.time
              .filter((a) => a !== s && a.d === d)
              .map((a) => [a.start, a.start + a.sec + a.paused]);
            if (!recovery && ctx.run && !ctx.run.break && d === ctx.run.day) {
              let dt = new Date(ctx.run.begin),
                v = dt.getHours() * 3600 + dt.getMinutes() * 60 + dt.getSeconds();
              blocks.push([
                v,
                v + Math.max(ctx.elapsed() + Math.ceil(ctx.run.paused / 1000), ctx.run.limit || 1),
              ]);
            }
            if (!h) {
              start = 7 * 3600;
              for (let a of blocks.sort((a, b) => a[0] - b[0]))
                if (start < a[1] && start + sec > a[0]) start = a[1];
            }
            if (start + sec > 86400 || blocks.some((a) => a[0] < start + sec && a[1] > start))
              return ctx.fail(
                'O horário coincide com outra sessão ou excede o dia. Ajuste o início em Horário e observação.',
              );
            if (recovery && ctx.run === recovery) ctx.stopRun(false);
            if (s) ctx.db.time = ctx.db.time.filter((a) => a !== s);
            ctx.record(x, d, sec, {
              manual: true,
              start,
              planned: 0,
              note: ctx.val('note'),
            });
            ctx.refresh('Registro manual · ' + ctx.dur(sec));
          }),
          ctx.minor('Cancelar', ctx.closePop),
        ),
    );
  }
  function startReview() {
    if (ctx.run)
      return ctx.pop(
        'Sessão em curso',
        ctx.ptext('Salvar o tempo antes de revisar o dia?') +
          ctx.buttons(
            ctx.primary('Encerrar e revisar', () => {
              if (ctx.stopRun() === null) return;
              ctx.update();
              ctx.render();
              startReview();
            }),
            ctx.minor('Voltar', ctx.closePop),
          ),
      );
    ctx.review = {
      qs: ctx.onDay(ctx.today).filter((q) => !q.cancel && !q.done),
      choices: {},
      rating: '',
      good: '',
      hard: '',
      next: '',
    };
    reviewStep(0);
  }
  function reviewStep(step) {
    let qs = ctx.analytics(ctx.today, ctx.today, ctx.defaults()).plan.filter((q) => !q.cancel),
      ss = ctx.db.time.filter((s) => s.d === ctx.today),
      ps = qs.filter((q) => q.p),
      r = ctx.review;
    if (step === 0)
      return ctx.pop(
        'Encerrar dia',
        ctx.statStrip([
          ['Planejadas', qs.length],
          ['Concluídas', qs.filter((q) => q.done === ctx.today).length],
          ['Pendentes', r.qs.length],
          ['Prioridades', ps.filter((q) => q.done === ctx.today).length + '/' + ps.length],
        ]) +
          ctx.line(
            'Previsto · realizado',
            ctx.dur(ctx.sum(qs, (q) => q.est) * 60) + ' · ' + ctx.dur(ctx.sessionSum(ss)),
          ) +
          ctx.line('Entregas', qs.filter((q) => q.done && q.del).length) +
          ctx.line('XP de hoje', '+' + (ctx.stats.xp[ctx.today] || 0)) +
          ctx.fold('Foco por categoria', ctx.breakdown(ss), true) +
          ctx.buttons(
            ctx.primary('Continuar', () => reviewStep(r.qs.length ? 1 : 2)),
            ctx.minor('Voltar', ctx.closePop),
          ),
        true,
      );
    if (step === 1) {
      ctx.pop(
        'Pendências',
        r.qs
          .map((q, i) => {
            let a = r.choices[i] || {};
            return `<div class="pending"><b>${ctx.esc(q.name)}</b>${ctx.grid(ctx.field('Destino', ctx.sel('dest' + i, ['Manter pendente', 'Amanhã', 'Escolher data', 'Sem data', 'Cancelar'], a.action || 0)), ctx.field('Motivo', reasons('why' + i, a.reason)))}<div id="pick${i}" hidden>${ctx.field('Nova data', ctx.input('date' + i, a.d || ctx.tom, 'date', 'min="' + ctx.tom + '"'))}</div>${ctx.field('Observação opcional', ctx.input('note' + i, a.note))}</div>`;
          })
          .join('') +
          (r.qs.length > 1
            ? ctx.minor('Aplicar o primeiro motivo a todas', () =>
                r.qs.forEach((_, i) => (ctx.$('why' + i).value = ctx.val('why0'))),
              )
            : '') +
          ctx.buttons(
            ctx.primary('Continuar', () => {
              for (let i = 0; i < r.qs.length; i++) {
                let a = (r.choices[i] = {
                  action: ctx.num('dest' + i),
                  reason: ctx.val('why' + i),
                  note: ctx.val('note' + i),
                  d: ctx.val('date' + i),
                });
                if (a.action === 2 && (!ctx.validDate(a.d) || a.d <= ctx.today))
                  return ctx.fail('Escolha uma data futura.');
              }
              reviewStep(2);
            }),
            ctx.minor('Voltar', () => reviewStep(0)),
          ),
        true,
      );
      r.qs.forEach((q, i) => {
        let f = () => (ctx.$('pick' + i).hidden = ctx.num('dest' + i) !== 2);
        ctx.$('dest' + i).onchange = f;
        f();
      });
      return;
    }
    ctx.pop(
      'Reflexão opcional',
      ctx.field(
        'Como foi seu desempenho?',
        ctx.sel(
          'rating',
          [['', 'Sem avaliação'], ...[1, 2, 3, 4, 5].map((n) => [n, n + ' / 5'])],
          r.rating,
        ),
      ) +
        ['O que funcionou bem?', 'O que dificultou o progresso?', 'O que fazer diferente amanhã?']
          .map((t, i) =>
            ctx.field(t, ctx.input(['good', 'hard', 'next'][i], r[['good', 'hard', 'next'][i]])),
          )
          .join('') +
        ctx.buttons(
          ctx.primary('Encerrar dia · +10 XP', () => {
            ctx.lock(ctx.today);
            ctx.ensure(ctx.tom);
            let blocks = [];
            r.qs.forEach((q, i) => {
              let a = r.choices[i];
              if (a.action > 0 && a.action < 4) {
                let d = [ctx.today, ctx.tom, a.d, ''][a.action];
                ctx.ensure(d);
                ctx.move(q, d, a.reason, a.note);
              } else {
                if (a.action === 4) q.cancel = true;
                blocks.push({
                  ...a,
                  id: q.id,
                  d: ctx.today,
                });
              }
            });
            ctx.db.reviews[ctx.today] = {
              blocks,
              rating: ctx.val('rating'),
              good: ctx.val('good'),
              hard: ctx.val('hard'),
              next: ctx.val('next'),
            };
            ctx.fxEvent(14);
            ctx.update();
            ctx.render();
            ctx.pop(
              'Dia encerrado',
              ctx.ptext('Revisão registrada · +10 XP') +
                ctx.line('Quests de amanhã', ctx.onDay(ctx.tom).length) +
                ctx.line('Tempo previsto', ctx.dur(ctx.sum(ctx.onDay(ctx.tom), (q) => q.est) * 60)) +
                ctx.buttons(
                  ctx.primary('Planejar amanhã', () => ctx.choose(ctx.tom)),
                  ctx.minor('Depois', ctx.closePop),
                ),
            );
          }),
          ctx.minor('Voltar', () => {
            for (let k of ['rating', 'good', 'hard', 'next']) r[k] = ctx.val(k);
            reviewStep(r.qs.length ? 1 : 0);
          }),
        ),
      true,
    );
  }
  return {
    catOpts,
    dayChecks,
    editQuest,
    statusOf,
    detail,
    reschedule,
    sessionRow,
    hhmm,
    manual,
    startReview,
  };
}
