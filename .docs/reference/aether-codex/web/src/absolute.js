export function setupAbsolute(ctx) {
  Object.assign(ctx.paths, {
    target:
      'M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    leave: 'M10 5H4v14h6m-1-7h12m-5-5 5 5-5 5',
    menu: 'M4 6h16M4 12h16M4 18h16',
  });
  function revealBar(show) {
    if (ctx.barOpen === show) return;
    ctx.barOpen = show;
    ctx.$('mainHeader').classList.toggle('revealed', show);
    ctx.$('menuHandle').setAttribute('aria-expanded', String(show));
  }
  function closeBar() {
    revealBar(false);
  }
  let changingMode = false;
  function toggleAbsolute() {
    if (changingMode) return;
    ctx.fxEvent(ctx.absolute ? 6 : 5);
    if (
      typeof window === 'undefined' ||
      ctx.db.cfg.motion !== 0 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      swapFocusLayout();
      return;
    }
    const root = document.documentElement;
    changingMode = true;
    const direction = ctx.absolute ? 'blue' : 'red';
    let applied = false;
    function apply() {
      if (applied) return;
      root.dataset.shift = direction;
      applied = true;
      swapFocusLayout();
    }
    function cleanup() {
      delete root.dataset.shift;
      delete root.dataset.shade;
      changingMode = false;
    }
    if (typeof document.startViewTransition === 'function') {
      try {
        const change = document.startViewTransition(apply);
        change.ready.catch(() => {});
        change.finished.then(cleanup, cleanup);
        return;
      } catch {}
    }
    // Navegadores sem captura nativa de transições.
    const curtain = ctx.$('shiftVeil');
    if (!curtain?.animate) {
      apply();
      cleanup();
      return;
    }
    root.dataset.shift = direction;
    root.dataset.shade = 'true';
    const first = curtain.animate(
      [
        {
          opacity: 0,
        },
        {
          opacity: 1,
        },
      ],
      {
        duration: 205,
        easing: 'ease-in',
        fill: 'forwards',
      },
    );
    first.finished.then(
      () => {
        apply();
        first.cancel();
        const fade = curtain.animate(
          [
            {
              opacity: 1,
            },
            {
              opacity: 0,
            },
          ],
          {
            duration: 370,
            easing: 'ease-out',
          },
        );
        fade.finished.then(cleanup, cleanup);
      },
      () => {
        apply();
        cleanup();
      },
    );
  }
  function swapFocusLayout() {
    closeBar();
    ctx.absolute = !ctx.absolute;
    if (ctx.absolute) {
      ctx.screenId = 'Hoje';
      ctx.view = ctx.today;
      ctx.compact = false;
    }
    ctx.render();
    ctx.size();
    scrollTo(0, 0);
    if (ctx.absolute)
      ctx.$('absoluteHeading')?.focus({
        preventScroll: true,
      });
    else if (typeof window !== 'undefined')
      document.querySelector('.absoluteButton')?.focus({
        preventScroll: true,
      });
  }
  ctx.listen(
    'pointermove',
    (e) => {
      if (changingMode || !ctx.absolute || ctx.compact || ctx.dialog.open || e.pointerType === 'touch')
        return;
      const y = e.clientY;
      if (y <= 22) revealBar(true);
      else if (ctx.barOpen && y > ctx.$('mainHeader').offsetHeight + 7) closeBar();
    },
    {
      passive: true,
    },
  );
  ctx.listen('pointerdown', (e) => {
    if (ctx.absolute && !e.target.closest('header,#menuHandle')) closeBar();
  });
  ctx.listen('pointerout', (e) => {
    if (ctx.absolute && !e.relatedTarget) closeBar();
  });
  ctx.$('menuHandle').onclick = () => revealBar(!ctx.barOpen);
  function focusDayActions() {
    return `<div class="sessionActions">${ctx.view !== ctx.today ? ctx.btn('Hoje', () => ctx.choose(ctx.today), 'link') : ''}
 ${ctx.btn(ctx.icon('calendar') + (ctx.view ? ctx.fmt(ctx.view) : 'Sem data'), ctx.calendarMenu, 'calendarLink')}
 ${ctx.btn(ctx.icon('plus') + 'Nova quest', () => ctx.editQuest(), 'minor newMission')}</div>`;
  }
  function nextPanel(i) {
    if (i == null)
      return ctx.panel(
        'Conquistas',
        ctx.btn(
          'Ver coleção',
          () => {
            ctx.profileTab = 1;
            ctx.go('Perfil');
          },
          'link',
        ),
        '',
        'cup',
      );
    const n = Math.floor(100 * ctx.ratio(i));
    return ctx.panel(
      'Próxima conquista',
      ctx.btn(
        `<div class="nextInfo">${ctx.medal(i)}<div><b>${ctx.badges[i][0]}</b>${ctx.mut(ctx.remaining(i))}</div></div><div class="nextProgress">${ctx.bar(n)}<strong>${n}%</strong></div>`,
        () => ctx.badgeView(i),
        'nextAward',
      ),
      '',
      'cup',
      'nextBox',
    );
  }
  function absoluteHome(first, measures, missions) {
    const end = ctx.db.reviews[ctx.today];
    return `<main class="absoluteLayout">
 <div class="absoluteSidebar">${ctx.playerPanel()}${nextPanel(first)}
 ${ctx.btn(ctx.icon('log') + (end ? 'Consultar revisão' : 'Encerrar dia') + ctx.icon('next'), () => (end ? ctx.dayDetail(ctx.today) : ctx.startReview()), 'endDay')}</div>
 <div class="absoluteMain">${ctx.focusPanel()}${measures}${missions}</div>
 </main>`;
  }
  function tracer(side) {
    return `<svg class="tracer ${side}" viewBox="0 0 1000 24" preserveAspectRatio="none" aria-hidden="true">
 <defs><linearGradient id="laser${side}"><stop stop-color="#ff1246" stop-opacity="0"/><stop offset=".16" stop-color="#ff2450"/><stop offset=".47" stop-color="#ff5880"/><stop offset=".5" stop-color="#fff2f5"/><stop offset=".53" stop-color="#ff6585"/><stop offset=".84" stop-color="#ff2450"/><stop offset="1" stop-color="#ff1748" stop-opacity="0"/></linearGradient></defs>
 <g stroke="url(#laser${side})"><path stroke-width="2" d="M0 16H134L142 10H364L377 16H458L470 9H486L500 17L514 9H530L542 16H623L636 10H858L866 16H1000"/>
 <path stroke-width=".85" d="M0 19H322L343 22H409L423 19H577L591 22H657L678 19H1000M50 12H115L127 5H215L226 9H263M950 12H885L873 5H785L774 9H737M302 6H367L380 12H454L466 5H487L500 13L513 5H534L546 12H620L633 6H698"/></g>
 <path fill="#ffc6d2" stroke="#ff315d" d="M500 20L492 13 500 3 508 13Z"/><path stroke="#ff4566" stroke-width="2" opacity=".86" d="M150 6l6-5m5 5 6-5m5 5 6-5m5 5 6-5 M850 6l-6-5m-5 5-6-5m-5 5-6-5m-5 5-6-5"/>
 </svg>`;
  }
  function absolutePanel(q, controls) {
    const modeButton = ctx.run
      ? ctx.mut(ctx.modeNames[ctx.mode])
      : ctx.btn(ctx.modeNames[ctx.mode] + ctx.icon('down'), ctx.modes, 'pill');
    const title = `<h2 tabindex="-1" id="absoluteHeading">${ctx.icon('target')}Foco absoluto</h2>`;
    const exit = ctx.btn(ctx.icon('leave') + 'Sair do foco absoluto', toggleAbsolute, 'exitAbsolute');
    const actions =
      ctx.btn(ctx.icon('plus') + 'Tempo manual', () => ctx.manual(q), 'link') +
      ctx.btn(
        ctx.icon('expand') + 'Modo reduzido',
        () => {
          closeBar();
          ctx.compact = true;
          ctx.render();
        },
        'link',
      );
    return `<section class="absoluteFocus">${tracer('above')}${tracer('below')}
 <div class="absoluteGlass">
 ${ctx.row(title, exit, 'absoluteTop')}
 <div class="absoluteSplit">
 <div class="absoluteTask">${ctx.currentBlock(q)}<div class="absoluteTools">${actions}</div></div>
 <div class="absoluteClock"><div class="timer"><div class="digits" id="digits">00:00</div>
 <div class="track"><i id="fill"></i></div>${ctx.row('<small id="phase"></small>', modeButton, 'clockInfo')}</div>
 ${controls}</div></div></div></section>`;
  }
  return { closeBar, toggleAbsolute, focusDayActions, absoluteHome, absolutePanel };
}
