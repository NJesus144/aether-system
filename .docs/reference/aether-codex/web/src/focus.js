export function setupFocus(ctx) {
  function modeSeconds() {
    return [1500, 3000, 5400, ctx.db.cfg.focus * 60, 0, 10][ctx.mode];
  }
  function activeTask() {
    return ctx.task(ctx.run?.id || ctx.selected);
  }
  function elapsed() {
    return ctx.run
      ? Math.max(0, Math.floor((ctx.run.spent + (ctx.run.pause ? 0 : Date.now() - ctx.run.since)) / 1000))
      : 0;
  }
  function freeSlot(d, start, len, skip = null) {
    let blocks = ctx.db.time
      .filter((s) => s !== skip && s.d === d)
      .map((s) => [s.start, s.start + s.sec + s.paused])
      .sort((a, b) => a[0] - b[0]);
    let fit = (t) => {
      for (let [a, b] of blocks) if (t < b && t + len > a) t = b;
      return t + len > 86400 ? -1 : t;
    };
    let t = fit(start);
    return t < 0 ? fit(0) : t;
  }
  function startRun(q, breakTime = false) {
    if (ctx.run || !q || q.done || q.removed || q.cancel) return;
    let limit = modeSeconds();
    if (breakTime)
      limit =
        ctx.mode === 5
          ? 5
          : ctx.mode === 4
            ? 0
            : 60 *
              (ctx.cycle > 0 && ctx.cycle % ctx.db.cfg.every === 0
                ? ctx.db.cfg.long
                : [5, 10, 15, ctx.db.cfg.short][ctx.mode]);
    if (!breakTime) {
      ctx.fxEvent(7);
      ctx.lock(ctx.today);
      q.base ??= ctx.xpBase(q.est);
    }
    ctx.selected = q.id;
    ctx.run = {
      day: ctx.today,
      id: q.id,
      limit,
      break: breakTime,
      since: Date.now(),
      begin: Date.now(),
      spent: 0,
      paused: 0,
      pause: 0,
      count: 0,
    };
    ctx.render();
  }
  function pauseRun() {
    if (ctx.run?.pause && ctx.run.day !== ctx.today) {
      return ctx.fail('Salve a sessão anterior antes de começar a de hoje.');
    }
    ctx.fxEvent(ctx.run.pause ? 9 : 8);
    let now = Date.now();
    if (ctx.run.pause) {
      ctx.run.paused += now - ctx.run.pause;
      ctx.run.pause = 0;
      ctx.run.since = now;
    } else {
      ctx.run.spent += now - ctx.run.since;
      ctx.run.pause = now;
      ctx.run.count++;
    }
    ctx.render();
    ctx.playQueue();
  }
  function stopRun(save = true, auto = false) {
    const r = ctx.run;
    if (!r) return;
    let sec = r.limit ? Math.min(elapsed(), r.limit) : elapsed();
    if (!r.break && save && sec) {
      let dt = new Date(r.begin),
        paused = Math.floor((r.paused + (r.pause ? Date.now() - r.pause : 0)) / 1000),
        start = freeSlot(
          r.day,
          dt.getHours() * 3600 + dt.getMinutes() * 60 + dt.getSeconds(),
          sec + paused,
        );
      if (start < 0) {
        if (!r.pause) {
          r.spent = sec * 1000;
          r.pause = Date.now();
        }
        ctx.render();
        ctx.pop(
          'Ajuste de tempo',
          ctx.ptext(
            'O dia não tem um intervalo livre para esta sessão. Ajuste o registro antes de continuar.',
          ) +
            ctx.buttons(
              ctx.primary('Corrigir', () => ctx.manual(ctx.task(r.id), null, r)),
              ctx.minor('Voltar', ctx.closePop),
            ),
        );
        return null;
      }
      ctx.record(ctx.task(r.id), r.day, sec, {
        planned: r.limit,
        start,
        paused,
        pauses: r.count,
        early: !!r.limit && !auto,
      });
      if (auto) ctx.cycle++;
    }
    ctx.run = null;
    ctx.compact = false;
    return sec;
  }
  function endRun(auto = false) {
    let q = activeTask(),
      br = ctx.run.break,
      sec = stopRun(true, auto);
    if (sec === null) return;
    ctx.update();
    ctx.render();
    ctx.fxEvent(auto ? 10 : 8);
    if (br) {
      ctx.toast('Intervalo encerrado');
      ctx.playQueue();
      return;
    }
    ctx.queue.unshift({
      kind: 'session',
      sec,
      id: q.id,
      auto,
    });
    ctx.playQueue();
  }
  function selectTask(q, start = false) {
    if (ctx.run?.id === q.id && !ctx.run.break) {
      ctx.compact = true;
      ctx.closePop();
      ctx.render();
      return;
    }
    const swap = () => {
      if (ctx.run && stopRun() === null) return;
      ctx.compact = false;
      ctx.selected = q.id;
      ctx.update();
      ctx.closePop();
      if (start) startRun(q);
      else ctx.render();
      ctx.playQueue();
    };
    if (ctx.run)
      return ctx.pop(
        'Trocar de quest',
        ctx.ptext('Salvar o tempo atual e selecionar ' + ctx.esc(q.name) + '?') +
          ctx.buttons(ctx.primary('Trocar', swap), ctx.minor('Voltar', ctx.closePop)),
      );
    swap();
  }
  function pickTask() {
    let list = ctx.onDay(ctx.today).filter((q) => !q.done && !q.cancel);
    ctx.pop(
      'Escolher quest',
      list
        .map((q) =>
          ctx.btn(ctx.esc(q.name) + ctx.mut(ctx.esc(ctx.catName(q.cat))), () => selectTask(q), 'list'),
        )
        .join('') + ctx.buttons(ctx.primary('Nova quest', () => ctx.editQuest(null, ctx.today))),
    );
  }
  function modes() {
    ctx.pop(
      'Modo de foco',
      ctx.modeNames
        .slice(0, 5)
        .map((n, i) =>
          ctx.btn(
            n +
              ctx.mut(
                [
                  '25 + 5 min',
                  '50 + 10 min',
                  '90 + 15 min',
                  ctx.db.cfg.focus + ' + ' + ctx.db.cfg.short + ' min',
                  'Sem limite',
                ][i],
              ),
            () => {
              ctx.mode = i;
              ctx.closePop();
              ctx.render();
            },
            'list',
          ),
        )
        .join('') + ctx.buttons(ctx.minor('Personalizar', () => ctx.settings(0))),
    );
  }
  function focusPanel() {
    let q = activeTask();
    if (!ctx.run && (!q || q.removed || q.done || q.cancel || q.date !== ctx.today)) {
      q = ctx.onDay(ctx.today).find((t) => !t.done && !t.cancel);
      ctx.selected = q?.id;
    }
    let controls = ctx.run
      ? ctx.buttons(
          ctx.primary(
            ctx.icon(ctx.run.pause ? 'play' : 'pause') + (ctx.run.pause ? 'Retomar' : 'Pausar'),
            pauseRun,
          ),
          ctx.minor(ctx.run.break ? 'Pular intervalo' : 'Encerrar', () => endRun()),
          ctx.ib('more', 'Opções da sessão', runMenu, 'dots'),
        )
      : ctx.buttons(
          ctx.primary(ctx.icon('play') + (q ? 'Iniciar foco' : 'Escolher quest'), () =>
            q ? startRun(q) : pickTask(),
          ),
        );
    if (ctx.absolute && !ctx.compact) return ctx.absolutePanel(q, controls);
    const actions = ctx.btn(
      ctx.icon('target') + 'Foco absoluto',
      ctx.toggleAbsolute,
      'absoluteButton',
      '',
      'aria-pressed="false"',
    );
    return ctx.panel(
      ctx.compact ? '' : 'Modo foco',
      `${ctx.currentBlock(q)}<div class="timer"><div class="digits" id="digits">00:00</div><div class="track"><i id="fill"></i></div><small id="phase"></small></div>${controls}${
        ctx.compact
          ? ctx.buttons(
              ctx.minor('Sair do modo foco', () => {
                ctx.compact = false;
                ctx.render();
              }),
              ctx.minor(ctx.db.cfg.motion ? 'Ativar ondas' : 'Pausar ondas', () => {
                ctx.db.cfg.motion = ctx.db.cfg.motion ? 0 : 2;
                ctx.size();
                ctx.render();
              }),
            )
          : ctx.row(
              ctx.btn(ctx.icon('plus') + 'Tempo manual', () => ctx.manual(q), 'link'),
              ctx.btn(
                ctx.icon('expand') + 'Modo reduzido',
                () => {
                  ctx.compact = true;
                  ctx.render();
                },
                'link',
              ) + actions,
              'under',
            )
      }`,
      ctx.run
        ? ctx.mut(ctx.modeNames[ctx.mode])
        : ctx.btn(ctx.modeNames[ctx.mode] + ctx.icon('down'), modes, 'pill'),
      'timer',
      'focus' + (ctx.run && !ctx.run.break ? ' activeFocus' : ''),
    );
  }
  function dayDuration(s) {
    return s >= 60
      ? ctx
          .dur(Math.floor(s / 60) * 60)
          .trim()
          .replace('h ', 'h')
      : ctx.dur(s);
  }
  function tick() {
    const n = elapsed(),
      limit = ctx.run ? ctx.run.limit : modeSeconds();
    if (ctx.run && !ctx.run.pause && limit && n >= limit) {
      endRun(true);
      return;
    }
    const t = ctx.clock(limit ? limit - n : n);
    if (ctx.$('digits')) {
      ctx.$('digits').textContent = t;
      if (ctx.absolute) ctx.$('digits').classList.toggle('longClock', t.length > 5);
      ctx.$('fill').style.width = (limit ? (100 * n) / limit : 0) + '%';
      ctx.$('phase').textContent = ctx.run
        ? (ctx.run.pause ? 'Pausado' : ctx.run.break ? 'Descanso' : 'Em concentração') +
          ' · ' +
          ctx.dur(n)
        : limit
          ? 'Pronto para começar'
          : 'Tempo livre';
    }
    if (ctx.$('dailyClock') && ctx.view === ctx.today)
      ctx.$('dailyClock').textContent = dayDuration(
        ctx.sessionSum(ctx.db.time.filter((s) => s.d === ctx.today)) +
          (ctx.run && !ctx.run.break ? n : 0),
      );
    if (ctx.$('navtime')) ctx.$('navtime').textContent = t;
  }
  function runMenu() {
    if (!ctx.run) return;
    ctx.pop(
      'Sessão atual',
      ctx.ptext(ctx.esc(activeTask().name)) +
        [
          ctx.run.limit
            ? ctx.minor('Estender 5 min', () => {
                if (ctx.run) ctx.run.limit += 300;
                ctx.closePop();
                ctx.render();
              })
            : '',
          ctx.minor('Trocar tarefa', pickTask),
          !ctx.run.break
            ? ctx.minor('Intervalo agora', () => {
                if (!ctx.run) {
                  ctx.closePop();
                  return;
                }
                let q = activeTask();
                if (stopRun() === null) return;
                ctx.update();
                ctx.closePop();
                startRun(q, true);
              })
            : '',
          ctx.minor('Descartar sessão', () => {
            stopRun(false);
            ctx.closePop();
            ctx.render();
            ctx.toast('Sessão descartada');
          }),
        ].join(' '),
    );
  }
  const timerID = setInterval(tick, 250);
  ctx.signal.addEventListener('abort', () => clearInterval(timerID));
  ctx.listen('keydown', (e) => {
    if (e.key !== 'Escape' || ctx.dialog.open || e.defaultPrevented) return;
    if (ctx.compact) {
      ctx.compact = false;
      ctx.render();
    } else if (ctx.absolute) {
      if (ctx.barOpen) {
        ctx.closeBar();
        ctx.$('app').focus({
          preventScroll: true,
        });
      } else ctx.toggleAbsolute();
    }
  });
  return {
    activeTask,
    elapsed,
    startRun,
    pauseRun,
    stopRun,
    endRun,
    selectTask,
    pickTask,
    modes,
    focusPanel,
    dayDuration,
    tick,
  };
}
