export function setupProfile(ctx) {
  function emblem(r) {
    const col = ctx.colors[r],
      shield = 'M50 10L82 22V48Q81 72 50 92Q19 72 18 48V22Z',
      gem = 'M50 5 78 42 50 95 22 42Z',
      crownPath = 'M12 25 34 39 50 9 66 39 88 25 77 73 50 89 23 73Z';
    let wing =
      '<path d="M27 29L1 15 10 35 25 45M24 43L6 38 17 54 26 56M27 55L14 56 33 72" fill="currentColor" fill-opacity=".48"/>';
    return `<svg class="emblem e${r} frame${ctx.db.frame}" style="color:${col}" viewBox="0 0 100 100" aria-label="Rank ${ctx.ranks[r]}"><g stroke="currentColor" stroke-width="1.5">${r >= 3 && r !== 4 ? wing + '<g transform="translate(100 0) scale(-1 1)">' + wing + '</g>' : ''}${r >= 5 ? '<circle cx="50" cy="50" r="46" opacity=".6" stroke-dasharray="2 4" class="spin"/><circle cx="50" cy="50" r="41" opacity=".45"/>' : ''}
 <path d="${[gem, gem, shield, shield, crownPath, crownPath, shield, gem][r]}" fill="#061225" stroke-width="2.8"/>
 <path fill="currentColor" opacity=".2" d="M50 16 71 43 50 83 29 43Z"/><path d="M50 15 73 44 50 84 27 44Z" stroke-opacity=".55"/>
 ${r === 1 ? '<path stroke="#c5d4da" stroke-width="4" d="M24 25 13 43 35 79 M76 25 87 43 65 79"/>' : ''}
 ${r > 1 ? '<path d="M41 26 50 17 59 26 M41 73 50 82 59 73"/>' : ''}
 ${
   r >= 6
     ? Array.from(
         {
           length: r === 7 ? 12 : 6,
         },
         (_, i) =>
           '<path transform="rotate(' +
           i * (r === 7 ? 30 : 60) +
           ' 50 50)" fill="currentColor" d="M48 9L50 1 52 9 50 13Z"/>',
       ).join('')
     : ''
 }
 <text x="50" y="62" text-anchor="middle" style="font:${r > 5 ? 26 : 37}px Head" fill="white" stroke="none">${ctx.ranks[r]}</text></g></svg>`;
  }
  const hiddenBadge = (i) => ctx.group(i) === 5 && !ctx.db.won[i],
    reward = (i) => ctx.prizes[ctx.rare.indexOf(ctx.badges[i][3])],
    tone = (i) => ctx.colors[[0, 1, 2, 3, 5, 4][ctx.rare.indexOf(ctx.badges[i][3])]],
    tag = (i) =>
      `<span style="color:${tone(i)}">${['◇', '✧', '◈', '✦', '✴', '✹'][ctx.rare.indexOf(ctx.badges[i][3])]} ${ctx.badges[i][3]}</span>`;
  function medal(i) {
    if (hiddenBadge(i)) return '<span class="medal secret">' + ctx.icon('lock') + '</span>';
    let j = ctx.group(i),
      k = i - ctx.cut[j] + 1,
      path = ctx.paths[['quest', 'gem', 'heart', 'code', 'flag', 'star', 'cup'][j]];
    return `<svg class="medal" style="color:${tone(i)}" viewBox="0 0 56 56"><path d="M28 2 51 15V41L28 54 5 41V15Z" fill="currentColor" fill-opacity=".1"/><circle cx="28" cy="28" r="19" opacity=".65" stroke-dasharray="${k * 3} 3"/><path transform="translate(16 14)" d="${path}"/>${Array.from(
      {
        length: k,
      },
      (_, n) =>
        '<circle fill="currentColor" stroke="none" cx="' +
        (28 + (n - (k - 1) / 2) * 3.8) +
        '" cy="42" r="1.3"/>',
    ).join('')}</svg>`;
  }
  function remaining(i) {
    let a = ctx.requirements(i).sort((a, b) => a.v / a.n - b.v / b.n)[0];
    let n = Math.max(0, a.n - a.v);
    return (n === 1 ? 'Falta ' : 'Faltam ') + ctx.pretty(a.k, n);
  }
  function badgeRow(i) {
    let hidden = hiddenBadge(i),
      won = ctx.db.won[i];
    return ctx.btn(
      medal(i) +
        '<div><b>' +
        (hidden ? 'Conquista secreta' : ctx.badges[i][0]) +
        '</b>' +
        ctx.mut(
          hidden
            ? 'Não revelada'
            : tag(i) +
                ' · ' +
                (won
                  ? 'Obtida em ' + ctx.fmt(won)
                  : ctx.ratio(i)
                    ? 'Em progresso · ' + remaining(i)
                    : 'Bloqueada · ' + remaining(i)),
        ) +
        (!won && !hidden ? ctx.bar(ctx.ratio(i) * 100, tone(i)) : '') +
        '</div>' +
        (hidden ? '' : won ? ctx.icon('check') : ctx.mut(Math.floor(ctx.ratio(i) * 100) + '%')),
      () => badgeView(i),
      'badgeRow',
      '',
      hidden ? 'disabled' : '',
    );
  }
  function equip(i) {
    if (i != null && !ctx.db.won[i]) return;
    ctx.db.title = i;
    if (i != null) ctx.fxEvent(22);
    ctx.closePop();
    ctx.render();
    ctx.toast(i == null ? 'Título removido' : 'Título equipado · ' + ctx.badges[i][4]);
  }
  function badgeView(i, wonNow = false) {
    if (hiddenBadge(i)) return;
    let [n, need, desc, rar, t] = ctx.badges[i],
      won = ctx.db.won[i];
    ctx.pop(
      wonNow ? (ctx.group(i) === 5 ? 'Alerta do sistema' : 'Conquista desbloqueada') : 'Conquista',
      `<div class="prize">${medal(i)}${ctx.head(n)}${tag(i)}<p>${desc}</p><b>+${reward(i)} XP de conquista</b></div>` +
        (ctx.group(i) === 5
          ? ctx.ptext(need)
          : ctx
              .requirements(i)
              .map(
                ({ v, n, k }) =>
                  ctx.line(
                    ['Quests', 'Foco', 'Semanas consistentes', 'Entregas', 'Dias completos'][k],
                    ctx.pretty(k, v) + ' / ' + ctx.pretty(k, n),
                  ) + ctx.bar(ctx.pct(v, n), tone(i)),
              )
              .join('')) +
        (won ? ctx.line('Desbloqueada', ctx.fmt(won, true)) : ctx.ptext(need)) +
        (t === '—' ? '' : ctx.line('Título', t)) +
        (i >= 34 ? ctx.ptext('Moldura exclusiva' + (i === 35 ? ' e brilho do nome' : '')) : '') +
        ctx.buttons(
          won && t !== '—'
            ? ctx.primary(ctx.db.title === i ? 'Remover título' : 'Equipar', () =>
                equip(ctx.db.title === i ? null : i),
              )
            : '',
          ctx.minor('Continuar', ctx.closePop),
        ) +
        (ctx.queue.length
          ? ctx.btn(
              'Dispensar sequência',
              () => {
                ctx.queue = [];
                ctx.closePop();
              },
              'link',
            )
          : ''),
    );
  }
  function replay(r = 3, from = r - 1) {
    ctx.fxEvent(13);
    ctx.pop(
      'Promoção de Rank',
      '<div class="promotion">' +
        emblem(from) +
        emblem(r) +
        '</div><div class="prize">' +
        ctx.head('Rank ' + ctx.ranks[r] + ' · ' + ctx.classes[r]) +
        ctx.ptext('Nível ' + ctx.limits[r] + ' alcançado') +
        '</div>' +
        ctx.buttons(
          ctx.primary('Continuar', ctx.closePop),
          ctx.minor('Rever', () => replay(r, from)),
        ),
    );
  }
  function playQueue() {
    if (!ctx.queue.length || ctx.dialog.open || (ctx.run && !ctx.run.pause && !ctx.run.break)) return;
    const a = ctx.queue.shift();
    ctx.activeEvent = a;
    if (a.kind === 'badge') ctx.fxEvent(ctx.group(a.i) === 5 ? 12 : 11);
    if (a.kind === 'session') {
      let q = ctx.task(a.id);
      if (!q || q.done || q.cancel || q.removed) return playQueue();
      ctx.pop(
        a.auto ? 'Tempo concluído' : 'Sessão encerrada',
        ctx.ptext(ctx.esc(q.name)) +
          ctx.line('Foco salvo', ctx.dur(a.sec)) +
          ctx.ptext('A quest continua aberta.') +
          ctx.buttons(
            ctx.primary('Continuar', ctx.closePop),
            ctx.minor('Iniciar intervalo', () => {
              ctx.closePop();
              ctx.startRun(q, true);
            }),
            ctx.minor('Concluir quest', () => ctx.complete(q)),
          ),
      );
      return;
    }
    if (a.kind === 'rank') replay(a.r, a.from);
    else badgeView(a.i, true);
  }
  function profile() {
    let { lv, total, counts, rank: r, active } = ctx.stats,
      won = ctx.inds.filter((i) => ctx.db.won[i]),
      titles = ctx.inds.filter((i) => ctx.badges[i][4] !== '—'),
      next = ctx.near().slice(0, 3);
    const titleRow = (i) =>
      hiddenBadge(i)
        ? ctx.line('Título secreto', ctx.icon('lock'))
        : ctx.btn(
            medal(i) +
              '<div><b>' +
              ctx.badges[i][4] +
              '</b>' +
              ctx.mut(
                tag(i) + ' · ' + ctx.badges[i][0] + (ctx.db.won[i] ? ' · ' + ctx.fmt(ctx.db.won[i]) : ''),
              ) +
              '</div>' +
              ctx.mut(ctx.db.title === i ? 'Equipado' : ctx.db.won[i] ? 'Disponível' : 'Bloqueado'),
            () => badgeView(i),
            'badgeRow',
          );
    let contentHTML;
    if (!ctx.profileTab)
      contentHTML =
        ctx.panel(
          'Resumo',
          ctx.statStrip([
            ['Foco', ctx.dur(counts[1])],
            ['Quests', counts[0]],
            ['Prioridades', ctx.tasks().filter((q) => q.done && q.p).length],
            ['Entregas', counts[3]],
            ['Dias ativos', active.length],
            ['Semanas consistentes', counts[2]],
            ['Conquistas', won.length + ' / 36'],
          ]),
          '',
          'dash',
          'profileStats',
        ) +
        `<div class="duo achievementsPair">${ctx.panel('Próximas conquistas', next.map(badgeRow).join('') || ctx.empty('Caminhos públicos completos.'), '', 'gem')}${ctx.panel(
          'Últimas obtidas',
          ctx.db.log
            .filter((l) => l.kind === 'badge')
            .slice(0, 3)
            .map((l) => badgeRow(l.i))
            .join('') || ctx.empty('Conclua sua primeira quest para despertar.'),
          '',
          'cup',
        )}</div>`;
    if (ctx.profileTab === 1)
      contentHTML = ctx.panel(
        'Coleção',
        ctx.groups
          .map((g, i) => {
            let ix = ctx.inds.slice(ctx.cut[i], ctx.cut[i + 1]);
            return ctx.fold(
              g + ' · ' + ix.filter((k) => ctx.db.won[k]).length + '/' + ix.length,
              '<div class="duo">' + ix.map(badgeRow).join('') + '</div>',
              i === 0,
            );
          })
          .join(''),
        ctx.mut(won.length + ' / 36'),
        'cup',
      );
    if (ctx.profileTab === 2)
      contentHTML = ctx.panel(
        'Títulos',
        ctx.db.title != null
          ? ctx.buttons(ctx.minor('Remover título', () => equip(null))) +
              cosmetics() +
              '<div class="duo">' +
              titles.map(titleRow).join('') +
              '</div>'
          : cosmetics() + '<div class="duo">' + titles.map(titleRow).join('') + '</div>',
        ctx.mut(titles.filter((i) => ctx.db.won[i]).length + ' / 15'),
        'star',
      );
    if (ctx.profileTab === 3)
      contentHTML = ctx.panel(
        'Histórico de evolução',
        ctx.db.log
          .map((l) =>
            ctx.btn(
              '<span>' +
                ctx.fmt(l.d) +
                ' · ' +
                (l.kind === 'badge'
                  ? ctx.badges[l.i][0] +
                    (ctx.badges[l.i][4] !== '—' ? ' · Título liberado: ' + ctx.badges[l.i][4] : '')
                  : l.kind === 'rank'
                    ? 'Promoção ao Rank ' + ctx.ranks[l.r]
                    : 'Nível ' + l.n) +
                '</span>' +
                ctx.mut(l.kind === 'badge' ? '+' + reward(l.i) + ' XP' : 'Ver'),
              () =>
                l.kind === 'badge'
                  ? badgeView(l.i)
                  : l.kind === 'rank'
                    ? replay(l.r, l.from)
                    : ctx.pop(
                        'Nível ' + l.n,
                        ctx.ptext(
                          ctx.fmt(l.d, true) +
                            ' · ' +
                            (l.n - 1) * 400 +
                            ' XP acumulados para este nível.',
                        ),
                      ),
              'list',
            ),
          )
          .join('') || ctx.empty('Primeiro marco · O Despertar, ao concluir uma quest.'),
        '',
        'log',
      );
    if (ctx.profileTab === 4) contentHTML = pointsView();
    return profileLayout(contentHTML);
  }
  function cosmetics() {
    return ctx.fold(
      'Molduras e efeito do nome',
      ctx.field(
        'Moldura',
        ctx.sel(
          'frame',
          [[0, 'Padrão'], ...[34, 35].filter((i) => ctx.db.won[i]).map((i) => [i, ctx.badges[i][0]])],
          ctx.db.frame,
        ),
      ) +
        ctx.check('effect', 'Brilho do nome · requer Aquele que Desafiou os Céus', ctx.db.effect) +
        ctx.buttons(
          ctx.minor('Aplicar', () => {
            ctx.db.frame = ctx.num('frame');
            ctx.db.effect = !!ctx.db.won[35] && ctx.yes('effect');
            ctx.render();
          }),
        ),
    );
  }
  function rankMap() {
    ctx.pop(
      'Emblemas de Rank',
      '<div class="rankmap">' +
        ctx.ranks
          .map(
            (r, i) =>
              '<div>' +
              emblem(i) +
              ctx.head(r + ' · ' + ctx.classes[i]) +
              ctx.mut('Nível ' + ctx.limits[i]) +
              '</div>',
          )
          .join('') +
        '</div>' +
        ctx.ptext('Cada nível requer 400 XP.'),
      true,
    );
  }
  Object.assign(ctx.paths, {
    STR: 'M7 9v6M17 9v6M7 12h10 M4 7h3v10H4zM17 7h3v10h-3z M2 10v4M22 10v4',
    INT: 'M12 7Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 2v13M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
    FE: 'M10 3h4v5h5v4h-5v9h-4v-9H5V8h5z M4 4l1 1M20 4l-1 1M4 17l1-1m15 1-1-1',
    stats: 'M12 2 21 8 18 19 6 19 3 8Z M12 2v10L3 8m9 4 9-4m-9 4-6 7m6-7 6 7',
    user: 'M16 8a4 4 0 1 0-8 0 4 4 0 0 0 8 0M4 21v-1a8 6 0 0 1 16 0v1',
    pulse: 'M3 12h4l3-8 4 16 3-8h4',
  });
  const earnedTasks = (k) =>
    ctx
      .tasks()
      .filter((q) => q.done && ctx.attribute(q) === k)
      .sort((a, b) => b.done.localeCompare(a.done) || (b.finished || b.id) - (a.finished || a.id));
  function attrChip(q) {
    const k = ctx.attribute(q);
    return !k
      ? ''
      : `<span class="attrChip attr-${k}" title="${ctx.attrs.find((a) => a[0] === k)[1]}">${ctx.icon(k)}+1 ${ctx.labelAttr(k)}</span>`;
  }
  function attrSelect(x) {
    return (
      ctx.field(
        'Atributo da quest',
        ctx.sel(
          'qAttr',
          [
            ['auto', 'Automático'],
            ...ctx.attrs.map(([k, t]) => [k, ctx.labelAttr(k) + ' · ' + t]),
            ['none', 'Sem atributo'],
          ],
          x.attr || 'auto',
        ),
      ) + '<small id="attrHint" aria-live="polite"></small>'
    );
  }
  function setupAttr(x) {
    const f = () => {
      const proposed = {
        name: ctx.val('name'),
        cat: ctx.num('cat'),
        type: ctx.num('type'),
        attr: ctx.val('qAttr') || 'auto',
      };
      let k = ctx.attribute(proposed);
      ctx.$('attrHint').textContent = k
        ? (x.done ? 'Recompensa após salvar' : 'Ao concluir') + ' · +1 ' + ctx.labelAttr(k)
        : 'Esta quest rende apenas XP.';
      ctx.$('qAttr').options?.[0] &&
        (ctx.$('qAttr').options[0].textContent =
          'Automático · ' + (ctx.labelAttr(ctx.recommend(proposed)) || 'sem atributo'));
    };
    for (let id of ['name', 'cat', 'type', 'qAttr']) ctx.$(id).oninput = f;
    f();
  }
  function currentBlock(q) {
    if (ctx.compact || !q || ctx.run?.break)
      return ctx.btn(
        (ctx.run?.break ? 'Intervalo' : ctx.esc(q?.name || 'Selecionar quest')) +
          (ctx.compact ? '' : ctx.icon('down')),
        ctx.pickTask,
        'focusname',
      );
    let state = ctx.run ? (ctx.run.pause ? 'Foco pausado' : 'Em foco') : 'Quest selecionada';
    return `<div class="current ${ctx.run ? 'currentOn' : ''}">${ctx.btn('<span class="pulseLight"></span>' + state + ctx.icon('down'), ctx.pickTask, 'currentState', 'Trocar quest · ' + state)}
 ${ctx.btn(ctx.esc(q.name), () => ctx.detail(q), 'currentTitle', 'Detalhes de ' + q.name)}
 <div class="currentMeta"><span>${ctx.esc(ctx.catName(q.cat))}</span><span class="currentXP">+${ctx.xpQuest(q)} XP</span>${attrChip(q)}</div></div>`;
  }
  function pickProfile(i) {
    if (i !== ctx.profileTab) ctx.fxEvent(19);
    ctx.profileTab = i;
    ctx.render();
    scrollTo(0, 0);
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 800px)').matches)
      ctx.$('innerProfile')?.scrollIntoView({
        block: 'start',
      });
  }
  function playerPanel() {
    const { lv, rank: r, total } = ctx.stats,
      progress = total % 400;
    const glyph = ctx.btn(emblem(r), rankMap, 'rankGlyph', 'Emblema do Rank ' + ctx.ranks[r]);
    const status = ctx.panel(
      '',
      `<div class="rankInfo" id="status">
 <div class="rankTop">${glyph}<div class="playerName"><div class="rankLabel">Rank ${ctx.ranks[r]} · ${ctx.classes[r]}</div><h1 class="${ctx.db.effect ? 'shine' : ''}">${ctx.esc(ctx.db.name)}</h1>
 ${
   ctx.db.title != null
     ? ctx.btn(
         ctx.badges[ctx.db.title][4],
         () => {
           if (ctx.screenId === 'Perfil') pickProfile(2);
           else {
             ctx.profileTab = 2;
             ctx.go('Perfil');
           }
         },
         'equipped',
       )
     : ctx.btn(
         'Escolher título',
         () => {
           if (ctx.screenId === 'Perfil') pickProfile(2);
           else {
             ctx.profileTab = 2;
             ctx.go('Perfil');
           }
         },
         'link',
       )
 }</div></div>
 <div class="experience">${ctx.row('<strong>Nível ' + lv + '</strong>', ctx.mut(progress + ' / 400 XP'))}<div class="bar"><i style="width:${progress / 4}%"></i></div>${ctx.mut('Faltam ' + (400 - progress) + ' XP para o nível ' + (lv + 1))}</div>
 <div class="bio">${ctx.line('XP acumulado', total.toLocaleString('pt-BR'))}${ctx.line('Início', ctx.fmt(ctx.db.since, true))}${r === 7 ? ctx.line('Rank máximo', ctx.ranks[r]) : ctx.line('Próximo Rank', ctx.ranks[r + 1] + ' · Nível ' + ctx.limits[r + 1])}</div>
 ${ctx.btn('Ver todos os Ranks' + ctx.icon('next'), rankMap, 'link ranksLink')}</div>`,
      '',
      '',
      'playerBox',
    );
    return status;
  }
  function profileLayout(body) {
    const status = playerPanel();
    const short = ctx.panel(
      'Atributos',
      ctx.attrs
        .map(([k, t]) =>
          ctx.btn(
            ctx.icon(k) +
              '<b>' +
              ctx.labelAttr(k) +
              '</b><span>' +
              t +
              '</span><strong>' +
              earnedTasks(k).length +
              '</strong>',
            () => attrRecords(k),
            'attrLine attr-' + k,
          ),
        )
        .join(''),
      ctx.ib('next', 'Ver atributos', () => pickProfile(4)),
      'stats',
      'pointsBox',
    );
    const menu = ctx.panel(
      'Perfil',
      `<div class="vMenu" role="group" aria-label="Seções do perfil">${[
        [0, 'Resumo', 'home'],
        [4, 'Atributos', 'stats'],
        [1, 'Conquistas', 'cup'],
        [2, 'Títulos', 'star'],
        [3, 'Histórico', 'log'],
      ]
        .map(([i, t, g]) =>
          ctx.btn(
            ctx.icon(g) + t,
            () => pickProfile(i),
            ctx.profileTab === i ? 'chosen' : '',
            '',
            'aria-pressed="' + (ctx.profileTab === i) + '"',
          ),
        )
        .join('')}</div>`,
      '',
      'user',
      'menuBox',
    );
    return `<div class="profileLayout"><div class="leftProfile">${status}${short}</div><div id="innerProfile" tabindex="-1">${body}</div>${menu}</div>`;
  }
  function attrRecords(k) {
    const [_, name, desc] = ctx.attrs.find((a) => a[0] === k),
      rows = earnedTasks(k);
    ctx.pop(
      ctx.labelAttr(k) + ' · ' + name,
      ctx.ptext(desc) +
        ctx.line('Pontos acumulados', rows.length) +
        (rows.length
          ? rows
              .map((q) =>
                ctx.btn(
                  '<span>' +
                    ctx.esc(q.name) +
                    ctx.mut(ctx.fmt(q.done, true) + ' · ' + ctx.esc(ctx.catName(q.cat))) +
                    '</span>' +
                    attrChip(q),
                  () => ctx.detail(q),
                  'list',
                ),
              )
              .join('')
          : ctx.empty('Nenhuma quest concluída com este atributo.')) +
        ctx.buttons(ctx.minor('Voltar', ctx.closePop)),
    );
  }
  function pointsView() {
    const w = ctx.week(ctx.today);
    let l = ctx.attrs.map(([k, title, desc, col]) => {
      const qs = earnedTasks(k),
        pts = qs.length,
        added = qs.filter((q) => q.done >= w).length;
      const dailyPoints = ctx.range(w, ctx.add(w, 6)).map((d) => qs.filter((q) => q.done === d).length);
      const high = Math.max(1, ...dailyPoints);
      return `<div class="attrPanel attr-${k}"><div class="attrMain">${ctx.icon(k)}<div><b>${ctx.labelAttr(k)} · ${title}</b>${ctx.mut(desc)}</div><strong>${pts}</strong></div>
 ${ctx.row(ctx.mut('Nesta semana'), '<b>+' + added + ' ' + ctx.labelAttr(k) + '</b>')}
 <div class="gainChart">${dailyPoints.map((n, i) => `<div class="${ctx.add(w, i) > ctx.today ? 'future' : ''}" title="${ctx.days[ctx.dow(ctx.add(w, i))]} · ${n}"><span><i style="height:${(n / high) * 100}%"></i></span>${ctx.mut(ctx.days[ctx.dow(ctx.add(w, i))])}</div>`).join('')}</div>
 ${ctx.btn('Ver quests' + ctx.icon('next'), () => attrRecords(k), 'link')}</div>`;
    });
    const all = ctx
      .tasks()
      .filter((q) => q.done && ctx.attribute(q))
      .sort((a, b) => b.done.localeCompare(a.done) || (b.finished || b.id) - (a.finished || a.id));
    return (
      ctx.panel(
        'Atributos',
        ctx.ptext(
          'Cada quest com atributo rende 1 ponto ao ser concluída. Você pode trocar o atributo nos detalhes da quest.',
        ) +
          '<div class="attrPanels">' +
          l.join('') +
          '</div>',
        '',
        'stats',
      ) +
      ctx.panel(
        'Últimos ganhos',
        all
          .slice(0, 6)
          .map((q) =>
            ctx.btn(
              '<span>' +
                ctx.esc(q.name) +
                ctx.mut(ctx.fmt(q.done) + ' · ' + ctx.esc(ctx.catName(q.cat))) +
                '</span>' +
                attrChip(q),
              () => ctx.detail(q),
              'list',
            ),
          )
          .join('') ||
          ctx.empty(
            'Conclua uma quest com atributo para obter seu primeiro ponto.',
            ctx.minor('Nova quest', () => ctx.editQuest(null, ctx.today)),
          ),
        '',
        'pulse',
      )
    );
  }
  return {
    emblem,
    medal,
    remaining,
    badgeView,
    playQueue,
    profile,
    attrChip,
    attrSelect,
    setupAttr,
    currentBlock,
    playerPanel,
  };
}
