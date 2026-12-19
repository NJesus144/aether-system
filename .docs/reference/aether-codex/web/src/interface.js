export function setupInterface(ctx) {
  const $ = (id) => document.getElementById(id),
    paths = {
      home: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
      quest: 'M9 5H5v17h14V5h-4 M9 3h6v4H9z M8 14l3 3 5-6',
      skill: 'M12 2 2 8v9l10 5 10-5V8z M2 8l10 6 10-6 M12 14v8 M7 5l10 6',
      log: 'M3 5v5h5 M3 10a9 9 0 1 1 1 7 M12 7v6l4 2',
      timer: 'M12 5a8 8 0 1 0 .01 0 M10 2h4 M12 9v5l3-2 M18 7l2-2',
      bell: 'M5 11a7 7 0 0 1 14 0v4l2 3H3l2-3z M10 21h4',
      off: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m-6 0 6-6',
      sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
      gift: 'M3 9h18v4H3z M5 13v8h14v-8 M12 9v12 M12 9Q2 8 6 4Q10 1 12 9Q14 1 18 4Q22 8 12 9',
      check: 'M5 12l4 4L19 6',
      gem: 'M12 2 4 12l8 10 8-10z M12 2v20',
      play: 'M6 4v16l13-8z',
      pause: 'M8 5v14M16 5v14',
    };
  const icon = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + paths[k] + '"/></svg>';
  const branch =
    '<path d="M4 4 Q13 3 27 6 C23 23 42 26 46 40 C20 33 25 17 4 4 M4 4 Q17 19 38 13 Q48 11 53 21 Q52 35 39 41 C21 52 17 32 7 37 Q-1 42 10 69 C15 82 4 93 7 100 Q13 111 27 105 Q17 86 4 83 M11 110 C26 103 22 78 10 92 Q1 108 25 105 Q12 94 8 76 C5 60 26 44 15 37 Q9 33 8 51 Q8 59 18 50 M8 33 C19 28 28 48 44 45 Q55 32 49 20 Q40 8 38 27 Q34 41 27 44 M5 8 Q18 6 18 17 Q7 20 5 8 "/><path fill="currentColor" stroke="none" d="M4 4 Q10 6 13 14 Q7 13 4 4M25 6 Q19 15 26 21 L30 24Z M9 84 Q12 92 22 89 Q17 85 9 84"/>';
  const corners = ['tl', 'tr', 'bl', 'br']
    .map(
      (k) =>
        '<svg aria-hidden="true" class="corner ' +
        k +
        '" viewBox="0 0 114 114" style="color:#76eaff">' +
        branch +
        '<g transform="matrix(0 1 1 0 0 0)">' +
        branch +
        '</g></svg>',
    )
    .join('');
  const curl =
    '<path d="M3 57 C7 30 40 31 43 48 C44 58 29 59 29 50 C29 44 38 47 35 51 M9 57 C17 32 32 45 24 51 Q18 56 20 49 M15 57 Q21 52 29 55 M42 54 C59 38 39 33 34 38 C21 28 39 12 49 26 C58 40 36 39 40 29 Q43 25 45 31 M50 52 C43 45 57 34 64 44 C73 58 53 58 55 47 Q61 44 60 50 M70 58 C70 34 50 40 50 20 C50 -2 74 -1 70 14 C67 24 55 15 61 10 Q66 7 65 13 M54 30 C43 18 69 17 63 30 Q58 33 58 27 M70 43 Q62 35 70 25"/>';
  const crown =
    '<svg aria-hidden="true" class="crown" viewBox="0 0 140 58">' +
    curl +
    '<g transform="translate(140 0) scale(-1 1)">' +
    curl +
    '</g></svg>';
  $('ornaments').innerHTML = corners + crown + '<div class="rail"></div><div class="rail bottom"></div>';
  const requirements = (i) => ctx.getRequirements(i, ctx.stats);
  const ratio = (i) => Math.min(1, ...requirements(i).map((a) => a.v / a.n)),
    inds = ctx.badges.map((_, i) => i),
    near = () =>
      inds.filter((i) => !ctx.db.won[i] && ctx.group(i) !== 5).sort((a, b) => ratio(b) - ratio(a)),
    pretty = (k, v) =>
      k === 1 ? ctx.dur(v).trim() : v + ' ' + (v === 1 ? ctx.units[k].slice(0, -1) : ctx.units[k]);
  function update(initial = false, at = ctx.today) {
    let prev = ctx.stats;
    ctx.stats = ctx.ledger(at);
    let earned = inds.filter((i) => !ctx.db.won[i] && ratio(i) >= 1);
    for (let i of earned) {
      ctx.db.won[i] = at;
      let item = {
        i,
        d: at,
        kind: 'badge',
      };
      ctx.db.log.unshift(item);
      if (!initial) ctx.queue.push(item);
    }
    if (earned.length) ctx.stats = ctx.ledger(at);
    if (!initial && prev) {
      if (ctx.stats.lv > ctx.db.high) ctx.fxEvent(3);
      if (ctx.stats.goalsMet.some((k) => !prev.goalsMet.includes(k))) ctx.fxEvent(18);
      for (let n = prev.lv + 1; n <= ctx.stats.lv; n++)
        if (n > ctx.db.high) {
          ctx.db.log.unshift({
            kind: 'level',
            n,
            d: at,
          });
          ctx.db.high = n;
        }
      if (ctx.stats.rank > prev.rank && ctx.stats.rank > ctx.db.highRank) {
        let item = {
          kind: 'rank',
          r: ctx.stats.rank,
          from: prev.rank,
          d: at,
        };
        ctx.db.log.unshift(item);
        ctx.queue.push(item);
        ctx.db.highRank = ctx.stats.rank;
      }
    }
    ctx.db.high = Math.max(ctx.db.high, ctx.stats.lv);
    ctx.db.highRank = Math.max(ctx.db.highRank, ctx.stats.rank);
  }
  Object.assign(paths, {
    dash: 'M3 20V9h4v11z M10 20V3h4v17z M17 20V6h4v14z',
    cog: 'M10 2h4l1 3 3 1 3 0 1 4-2 2 2 3-2 3-3 0-2 2-1 2h-4l-1-3-3-1-3 0-1-4 2-2-2-3 2-3 3 0 2-2z M12 8a4 4 0 1 0 .01 0',
    plus: 'M12 5v14M5 12h14',
    star: 'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',
    cup: 'M6 3h12v5a6 7 0 0 1-12 0z M6 5H2q0 7 6 7 M18 5h4q0 7-6 7 M12 15v5m-5 1h10',
    more: 'M5 12h.1M12 12h.1M19 12h.1',
    calendar: 'M3 5h18v16H3z M7 3v4m10-4v4M3 10h18',
    lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
    cloud: 'M6 18a4 4 0 1 1 0-8 6 6 0 0 1 12 0 4 4 0 0 1 0 8Z',
    code: 'M8 6l-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',
    book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    bag: 'M3 7h18v13H3z M8 7V4h8v3M3 12h18M12 11v3',
    heart: 'M12 21 3 12C-2 4 8 1 12 7c4-6 14-3 9 5Z',
    expand: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
    flag: 'M5 22V3q4-2 7 0t8 0v11q-4 2-8 0t-7 0',
    stop: 'M5 5h14v14H5z',
    back: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    edit: 'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4',
    down: 'M5 9l7 7 7-7',
    filter: 'M3 6h18M6 12h12M9 18h6',
  });
  let actions = new Map(),
    aid = 0,
    serial = 0;
  function btn(label, fn, cl = '', tip = '', extra = '') {
    let i = ++aid;
    actions.set(i, fn);
    return `<button type="button" data-action="${i}" class="${cl}" ${tip ? 'title="' + ctx.esc(tip) + '" aria-label="' + ctx.esc(tip) + '"' : ''} ${extra}>${label}</button>`;
  }
  const ib = (ico, tip, fn, cl = '') => btn(icon(ico), fn, 'ico ' + cl, tip),
    primary = (t, f) => btn(t, f, 'primary'),
    minor = (t, f) => btn(t, f, 'minor'),
    row = (a, b = '', cl = '') => `<div class="row ${cl}">${a}${b}</div>`,
    mut = (s) => `<small>${s}</small>`,
    ptext = (s) => `<p>${s}</p>`,
    head = (name, ico = '') => `<h2>${ico ? icon(ico) : ''}${name}</h2>`,
    panel = (title, body, tools = '', ic = '', cl = '') =>
      `<section class="box ${cl}"><div class="inner">${title ? row(head(title, ic), tools, 'heading') : ''}${body}</div></section>`,
    line = (a, b) => row('<span>' + a + '</span>', '<b>' + b + '</b>', 'line'),
    bar = (n, col = '') =>
      `<div class="track"><i style="width:${Math.min(100, n)}%;${col ? 'background:' + col : ''}"></i></div>`,
    empty = (s, action = '') => `<div class="empty">${s}${action}</div>`,
    fold = (name, body, open = false) =>
      `<details ${open ? 'open' : ''}><summary>${name}</summary>${body}</details>`,
    field = (name, inner) => `<label class="field"><span>${name}</span>${inner}</label>`,
    input = (id, v = '', type = 'text', attrs = '') =>
      `<input id="${id}" type="${type}" value="${ctx.esc(v)}" ${attrs}>`,
    check = (id, name, on = false) =>
      `<label class="tick"><input id="${id}" type="checkbox" ${on ? 'checked' : ''}>${name}</label>`,
    sel = (id, opts, v, attrs = '') =>
      `<select id="${id}" ${attrs}>${opts
        .map((o, i) => {
          let [val, name] = Array.isArray(o) ? o : [i, o];
          return `<option value="${ctx.esc(val)}" ${String(v) === String(val) ? 'selected' : ''}>${ctx.esc(name)}</option>`;
        })
        .join('')}</select>`,
    val = (id) => $(id).value.trim(),
    num = (id) => Number(val(id)),
    yes = (id) => $(id).checked,
    buttons = (...bs) => '<div class="buttons">' + bs.join('') + '</div>',
    tabs = (labels, current, fn) =>
      '<div class="tabs">' +
      labels
        .map((l, i) =>
          btn(
            l,
            () => {
              if (i !== current) ctx.fxEvent(19);
              fn(i);
            },
            current === i ? 'on' : '',
          ),
        )
        .join('') +
      '</div>',
    grid = (...items) => '<div class="fields">' + items.join('') + '</div>';
  function statStrip(rows) {
    return (
      '<div class="metrics">' +
      rows
        .map(([name, v, sub]) => `<div>${mut(name)}<strong>${v}</strong>${sub ? mut(sub) : ''}</div>`)
        .join('') +
      '</div>'
    );
  }
  ctx.listen('click', (e) => {
    let b = e.target.closest('[data-action]');
    if (b) actions.get(+b.dataset.action)?.(b);
  });
  const dialog = $('modal'),
    content = $('content');
  function pop(title, html, wide = false) {
    ctx.fxDismiss();
    if (!dialog.open && !ctx.activeEvent) ctx.fxEvent(20);
    content.className = '';
    content.innerHTML = `<h2 id="mt">${title}</h2><div class="form">${html}</div><div id="error" role="alert"></div>`;
    dialog.classList.toggle('wide', wide);
    content.scrollTop = 0;
    if (!dialog.open) dialog.showModal();
    let el = content.querySelector('[autofocus]') || $('close');
    el.focus({
      preventScroll: true,
    });
  }
  function fail(s) {
    if (!dialog.open) return toast(s);
    $('error').removeAttribute('style');
    $('error').textContent = s;
    $('error').scrollIntoView({
      block: 'nearest',
    });
  }
  function closePop() {
    if (dialog.open) ctx.fxEvent(21);
    ctx.fxDismiss();
    ctx.activeEvent = null;
    dialog.close();
    content.innerHTML = '';
    setTimeout(() => {
      if (!ctx.signal.aborted) ctx.playQueue();
    }, 30);
  }
  $('close').onclick = closePop;
  dialog.oncancel = (e) => {
    e.preventDefault();
    closePop();
  };
  function toast(s) {
    if (dialog.open) {
      const out = $('error');
      out.textContent = s;
      out.style.background = '#033452';
      out.style.color = 'white';
      out.style.borderColor = '#56acf1';
      out.scrollIntoView({
        block: 'nearest',
      });
      return;
    }
    $('notice').textContent = s;
    $('notice').className = 'show';
    clearTimeout(ctx.toastId);
    ctx.toastId = setTimeout(() => ($('notice').className = ''), 2250);
  }
  function refresh(msg = '') {
    let lv = ctx.stats.lv;
    update();
    closePop();
    render();
    if (ctx.stats.lv > lv) $('status')?.classList.add('flash');
    if (msg) toast(msg);
    ctx.playQueue();
  }
  function go(name) {
    if (name !== ctx.screenId) ctx.fxEvent(19);
    ctx.closeBar();
    ctx.screenId = name;
    ctx.compact = false;
    closePop();
    if (name === 'Hoje') ctx.view = ctx.today;
    render();
    scrollTo(0, 0);
  }
  function render() {
    if (aid > 900) {
      let keep = new Set([...content.querySelectorAll('[data-action]')].map((b) => +b.dataset.action));
      for (let k of actions.keys()) if (!keep.has(k)) actions.delete(k);
    }
    let old = document.activeElement?.getAttribute('aria-label'),
      oldtext = document.activeElement?.innerText;
    document.body.className =
      (ctx.absolute ? 'absolute ' : '') +
      (ctx.compact ? 'mini ' : '') +
      (ctx.db.cfg.motion ? 'still ' : '') +
      ('bg' + ctx.db.cfg.bg);
    ctx.publish({
      screen: ctx.screenId,
      absolute: ctx.absolute,
      showTimer: !!ctx.run && ctx.screenId !== 'Hoje',
      paths,
      go,
      settings: ctx.settings,
      toggleAbsolute: ctx.toggleAbsolute,
      openProfile: () => {
        ctx.profileTab = 0;
        go('Perfil');
      },
    });
    $('app').innerHTML = ctx.compact
      ? ctx.focusPanel()
      : ctx.screenId === 'Hoje'
        ? ctx.home()
        : ctx.screenId === 'Perfil'
          ? ctx.profile()
          : ctx.dashboard();
    if (old || (oldtext && oldtext.length < 60)) {
      let b = [...document.querySelectorAll('#app button,header button')].find((b) =>
        old ? b.ariaLabel === old : b.innerText === oldtext,
      );
      b?.focus({
        preventScroll: true,
      });
    }
    ctx.tick();
    ctx.save();
  }
  function welcome() {
    ctx.ensure(ctx.today);
    const count = ctx.onDay(ctx.today).filter((q) => !q.done && !q.cancel).length;
    const message =
      count === 0
        ? 'Nenhuma missão pendente hoje.'
        : count === 1
          ? 'Você tem 1 missão pendente hoje.'
          : 'Você tem ' + count + ' missões pendentes hoje.';
    pop(
      '<span class="notice" aria-hidden="true">!</span> Aviso',
      '<p class="salute">[Bem-vindo, <span>jogador.</span>]</p>' +
        ptext(message) +
        buttons(primary('Acessar painel', closePop)),
    );
    content.className = 'welcome';
  }
  return {
    $,
    paths,
    icon,
    requirements,
    ratio,
    inds,
    near,
    pretty,
    update,
    btn,
    ib,
    primary,
    minor,
    row,
    mut,
    ptext,
    head,
    panel,
    line,
    bar,
    empty,
    fold,
    field,
    input,
    check,
    sel,
    val,
    num,
    yes,
    buttons,
    tabs,
    grid,
    statStrip,
    dialog,
    pop,
    fail,
    closePop,
    toast,
    refresh,
    go,
    render,
    welcome,
  };
}
