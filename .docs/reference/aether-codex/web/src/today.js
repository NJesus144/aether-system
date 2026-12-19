export function setupToday(ctx) {
  function identity(big = false) {
    let { lv, total, rank: r } = ctx.stats;
    return `<div class="identityRow ${big ? 'big' : ''}" id="status">${ctx.emblem(r)}<div class="who"><div class="info">RANK ${ctx.ranks[r]} · NÍVEL ${lv}</div><h1 class="${ctx.db.effect ? 'shine' : ''}">${ctx.esc(ctx.db.name)}</h1>${ctx.db.title != null ? '<span class="equipped">' + ctx.badges[ctx.db.title][4] + '</span>' : ''}<div class="xp"><span>${total % 400} / 400 XP</span>${ctx.mut(400 - (total % 400) + ' XP restantes')}</div><div class="bar"><i style="width:${(total % 400) / 4}%"></i></div></div></div>`;
  }
  function home() {
    ctx.ensure(ctx.view);
    let day = ctx.view === ctx.today,
      qs = ctx.onDay(ctx.view).sort((a, b) => a.order - b.order),
      valid = qs.filter((q) => !q.cancel),
      ps = valid.filter((q) => q.p),
      others = qs.filter((q) => !q.p || q.cancel),
      done = (l) => l.filter((q) => q.done).length,
      sec = ctx.sessionSum(ctx.db.time.filter((s) => s.d === ctx.view)),
      first = ctx.near()[0],
      cap = ctx.db.lock[ctx.view]?.cap ?? ctx.db.cfg.cap,
      total = ctx.sum(valid, (q) => q.est),
      missing = valid.filter((q) => !q.est).length;
    const groupList = (name, l) =>
      !l.length
        ? ''
        : `<div class="groupTitle">${name} <span>${done(l)}/${l.length}</span></div>` +
          l.map((q) => questRow(q, l)).join('');
    let fixed = ctx.db.lock[ctx.view],
      originalDone = fixed?.ids.filter((id) => ctx.task(id)?.done === ctx.view).length;
    let ts = day ? 'Hoje' : ctx.view === ctx.tom ? 'Amanhã' : ctx.view ? ctx.fmt(ctx.view) : 'Sem data';
    const measures = ctx.view
      ? ctx.statStrip([
          ['Foco', '<span id="dailyClock">' + ctx.dayDuration(sec) + '</span>'],
          ['Quests', done(valid) + ' / ' + valid.length],
          [
            'Prioridades',
            fixed?.ids.length ? originalDone + ' / ' + fixed.ids.length : done(ps) + ' / ' + ps.length,
          ],
          ['XP do dia', '+' + (ctx.stats.xp[ctx.view] || 0)],
        ])
      : '';
    const missionCard = ctx.panel(
      day ? 'Missões diárias' : 'Planejamento',
      (cap && total > cap ? ctx.ptext('⚠ Carga excedida em ' + ctx.dur((total - cap) * 60)) : '') +
        (qs.length
          ? groupList('Prioridades', ps) + groupList('Outras quests', others)
          : ctx.empty(
              ctx.view ? 'Nenhuma quest planejada.' : 'Nenhuma pendência sem data.',
              ctx.minor('Criar quest', () => ctx.editQuest()),
            )) +
        ctx.row(
          ctx.mut(
            [
              missing ? missing + ' sem estimativa' : '',
              ctx.view && ctx.rest(ctx.view)
                ? 'Descanso planejado'
                : ctx.view && !ctx.daily(ctx.view) && !ctx.original(ctx.view).length
                  ? 'Defina uma prioridade ou meta de foco para o dia contar.'
                  : '',
              ctx.view && fixed?.ids.length
                ? 'Plano original · ' + originalDone + '/' + fixed.ids.length + ' prioridades'
                : '',
            ]
              .filter(Boolean)
              .join(' · '),
          ),
          ctx.view ? ctx.btn('Resumo do dia', () => ctx.dayDetail(ctx.view), 'link') : '',
          'planfoot',
        ),
      ctx.absolute
        ? ctx.focusDayActions()
        : ctx.mut(
            (total ? ctx.dur(total * 60) : '0 min') +
              ' previstos' +
              (cap ? ' / ' + ctx.dur(cap * 60) : ''),
          ),
      'quest',
    );
    if (ctx.absolute) return ctx.absoluteHome(first, measures, missionCard);
    return `<div class="hero homehero">${identity()}${
      first != null
        ? ctx.btn(
            '<div>' +
              ctx.mut('PRÓXIMA CONQUISTA') +
              '<b>' +
              ctx.badges[first][0] +
              '</b>' +
              ctx.mut(ctx.remaining(first)) +
              '</div>' +
              ctx.medal(first),
            () => {
              ctx.profileTab = 0;
              ctx.go('Perfil');
            },
            'upnext',
          )
        : ''
    }</div>
 <div class="daybar">${ctx.row(ctx.ib('back', 'Dia anterior', () => choose(ctx.add(ctx.view || ctx.today, -1))) + ctx.btn(ctx.icon('calendar') + ts + (ctx.view && ctx.view !== ts ? ' · ' + ctx.days[ctx.dow(ctx.view)] + ' ' + ctx.fmt(ctx.view) : ''), calendarMenu, 'dayname') + ctx.ib('next', 'Próximo dia', () => choose(ctx.add(ctx.view || ctx.today, 1))), !day ? ctx.minor('Hoje', () => choose(ctx.today)) : ctx.minor('Amanhã', () => choose(ctx.tom)))}${ctx.row(
   ctx.minor('Sem data', () => choose('')),
   ctx.primary(ctx.icon('plus') + 'Nova quest', () => ctx.editQuest()),
 )}</div>
 ${measures}
 <main>${missionCard}<aside>${ctx.focusPanel()}${ctx.panel(
   '',
   ctx.row(
     '<div>' +
       ctx.head('Revisão diária') +
       ctx.mut(ctx.db.reviews[ctx.today] ? 'Revisão registrada' : 'Pendências e planejamento') +
       '</div>',
     ctx.minor(ctx.db.reviews[ctx.today] ? 'Consultar' : 'Encerrar dia', () =>
       ctx.db.reviews[ctx.today] ? ctx.dayDetail(ctx.today) : ctx.startReview(),
     ),
   ),
 )}</aside></main>`;
  }
  function choose(d) {
    if (d && !ctx.validDate(d)) return ctx.fail('Escolha uma data entre os anos 2000 e 2099.');

    ctx.view = d;
    ctx.closePop();
    ctx.render();
  }
  function calendarMenu() {
    ctx.pop(
      'Planejamento',
      ctx.field('Ir para a data', ctx.input('jump', ctx.view || ctx.today, 'date')) +
        ctx.buttons(
          ctx.primary('Abrir dia', () => choose(ctx.val('jump'))),
          ctx.minor('Amanhã', () => choose(ctx.tom)),
          ctx.minor('Sem data', () => choose('')),
        ) +
        ctx.fold(
          'Recorrências',
          ctx.db.series
            .map((s) =>
              ctx.btn(
                ctx.esc(s.template.name) + ' · ' + (s.until ? 'Encerrada' : 'Ativa'),
                () => {
                  choose(s.first);
                },
                'list',
              ),
            )
            .join('') || ctx.ptext('Nenhuma série.'),
        ),
    );
  }
  function questRow(q, l) {
    let live = ctx.run?.id === q.id && !ctx.run.break,
      done = !!q.done;
    return `<div class="qrow ${done || q.cancel ? 'done' : ''} ${live ? 'live' : ''}">${q.cancel ? ctx.ib('back', 'Reabrir ' + q.name, () => reopen(q)) : ctx.btn(done ? ctx.icon('check') : '', () => complete(q), 'check', (done ? 'Desfazer ' : 'Concluir ') + q.name)}
 ${ctx.btn('<b>' + ctx.esc(q.name) + '</b><small><i style="background:' + (ctx.db.cats[q.cat]?.color || '#abc') + '"></i>' + ctx.esc(ctx.catName(q.cat)) + (q.est ? ' · ' + ctx.dur(q.est * 60) : ' · Sem estimativa') + (q.del ? ' · Entrega' : '') + (q.series ? ' · Recorrente' : '') + (ctx.deferred(q).length ? ' · ' + ctx.deferred(q).length + ' adiamentos' : '') + (q.cancel ? ' · Cancelada' : live ? '' : ctx.timeOf(q) ? ' · ' + ctx.dur(ctx.timeOf(q)) + ' de foco' : '') + '</small>', () => ctx.detail(q), 'qname')}
 ${live ? '<span class="liveTag"><i></i>' + (ctx.run.pause ? 'Pausada' : 'Em foco') + '</span>' : ''}${ctx.attrChip(q)}
 ${!done && !q.cancel ? ctx.ib('star', (q.p ? 'Desmarcar prioridade de ' : 'Priorizar ') + q.name, () => prioritize(q), q.p ? 'gold filled' : 'dim') + (q.date === ctx.today ? ctx.ib(live ? 'timer' : 'play', 'Focar em ' + q.name, () => ctx.selectTask(q, true), 'cyan') : '') : ''}
 ${ctx.ib('more', 'Opções de ' + q.name, () => ctx.detail(q), 'dots')}</div>`;
  }
  function prioritize(q) {
    if (!q.date) return ctx.reschedule(q);
    if (!q.p && !ctx.priorityOK(q, q.date)) return ctx.fail('Escolha até três prioridades por dia.');
    q.p = !q.p;
    ctx.refresh(
      ctx.db.lock[q.date] ? 'O plano original continua no histórico.' : 'Prioridades atualizadas.',
    );
  }
  function reopen(q) {
    if (q.p && !ctx.priorityOK(q, q.date)) q.p = false;
    q.cancel = false;
    ctx.refresh();
  }
  function complete(q) {
    if (q.done) {
      ctx.fxEvent(16);
      let key = ctx.attribute(q);
      q.done = '';
      delete q.earned;
      ctx.refresh('Conclusão desfeita · XP revertido' + (key ? ' · −1 ' + ctx.labelAttr(key) : ''));
      return;
    }
    if (q.date > ctx.today)
      return ctx.pop(
        'Quest futura',
        ctx.ptext('Trazer para hoje e concluir agora?') +
          ctx.buttons(
            ctx.primary('Trazer e concluir', () => {
              ctx.move(q, ctx.today);
              complete(q);
            }),
            ctx.minor('Voltar', ctx.closePop),
          ),
      );
    if (ctx.run?.id === q.id && ctx.stopRun(true) === null) return;
    ctx.queue = ctx.queue.filter((ev) => ev.kind !== 'session' || ev.id !== q.id);
    if (!q.date || q.date < ctx.today) ctx.move(q, ctx.today);
    ctx.lock(ctx.today);
    q.base ??= ctx.xpBase(q.est);
    q.earned = ctx.attribute(q);
    q.done = ctx.today;
    q.finished = ++ctx.db.seq;
    ctx.fxEvent(15);
    ctx.fxEvent(1);
    if (ctx.full(ctx.today) && ctx.original(ctx.today).includes(q.id)) ctx.fxEvent(17);
    ctx.refresh(
      q.name +
        ' · +' +
        (ctx.xpQuest(q) + (ctx.full(ctx.today) && ctx.original(ctx.today).includes(q.id) ? 30 : 0)) +
        ' XP' +
        (q.earned ? ' · +1 ' + ctx.labelAttr(q.earned) : ''),
    );
  }
  return { home, choose, calendarMenu, reopen, complete };
}
