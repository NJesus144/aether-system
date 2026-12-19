export function setupPreferences(ctx) {
  function settings(page = 0) {
    let f = ctx.db.cfg,
      body = '',
      order = [0, 1, 6, 2, 3, 4, 5],
      nav = ctx.tabs(
        ['Foco', 'Visual', 'Sons', 'Categorias', 'Metas', 'Outros', 'Backup'],
        order.indexOf(page),
        (i) => settings(order[i]),
      );
    if (!page)
      body =
        ctx.field('Modo padrão', ctx.sel('prefMode', ctx.modeNames.slice(0, 5), f.mode)) +
        ctx.grid(
          ...[
            'Personalizado · min',
            'Pausa curta · min',
            'Pausa longa · min',
            'Sessões até pausa longa',
            'Disponível por dia · min',
            'Meta de foco diária · min',
          ].map((s, i) =>
            ctx.field(
              s,
              ctx.input(
                'n' + i,
                f[['focus', 'short', 'long', 'every', 'cap', 'daily'][i]] || '',
                'number',
                'min="1" max="1440"',
              ),
            ),
          ),
        ) +
        ctx.field('Início da semana', ctx.sel('firstDay', ctx.days, f.start)) +
        ctx.field('Descansos planejados', ctx.dayChecks('rest', f.rest)) +
        ctx.buttons(
          ctx.primary('Salvar preferências', () => {
            let keys = ['focus', 'short', 'long', 'every', 'cap', 'daily'],
              ns = keys.map((_, i) => ctx.num('n' + i));
            if (ns.some((v, i) => !Number.isInteger(v) || v < (i < 4 ? 1 : 0) || v > 1440))
              return ctx.fail('Verifique as durações e a quantidade de sessões.');
            keys.forEach((k, i) => (f[k] = ns[i]));
            let old = f.start;
            f.mode = ctx.num('prefMode');
            f.start = ctx.num('firstDay');
            if (old !== f.start) {
              for (let a of ctx.db.goals) {
                a.start = ctx.week(ctx.add(a.start, 3));
                if (a.end) a.end = ctx.week(ctx.add(a.end, 3));
              }
            }
            f.rest = ctx.days.map((_, i) => i).filter((i) => ctx.yes('rest' + i));
            if (!ctx.run) ctx.mode = f.mode;
            ctx.refresh('Preferências salvas');
          }),
        );
    if (page === 1)
      body =
        ctx.field('Nome de exibição', ctx.input('player', ctx.db.name, 'text', 'maxlength="38"')) +
        ctx.field('Movimento', ctx.sel('motion', ['Ativado', 'Reduzido', 'Desativado'], f.motion)) +
        ctx.field('Cenário', ctx.sel('bg', ['Ondas azuis', 'Crepúsculo', 'Noite sem ondas'], f.bg)) +
        ctx.buttons(
          ctx.primary('Salvar', () => {
            ctx.db.name = ctx.val('player') || 'Jogador';
            Object.assign(f, {
              motion: ctx.num('motion'),
              bg: ctx.num('bg'),
            });
            ctx.size();
            ctx.refresh('Aparência atualizada');
          }),
        );
    if (page === 2)
      body =
        ctx.buttons(ctx.minor('+ Categoria', () => catEdit())) +
        ctx.db.cats
          .map((a, i) =>
            ctx.btn(
              ctx.icon(a.icon) +
                ctx.esc(a.name) +
                ctx.mut(
                  a.archived
                    ? 'Arquivada'
                    : ctx.dur(ctx.sessionSum(ctx.db.time.filter((s) => s.cat === i))),
                ),
              () => catEdit(i),
              'list',
            ),
          )
          .join('');
    if (page === 3)
      body =
        ctx.buttons(ctx.minor('+ Meta semanal', () => goalEdit())) +
        ctx.db.goals
          .map((a) =>
            ctx.btn(
              ctx.esc(ctx.catName(a.cat)) +
                ' · ' +
                a.hours +
                'h' +
                ctx.mut(
                  ctx.fmt(a.start) +
                    ' · ' +
                    (ctx.activeGoals(ctx.week(ctx.today)).includes(a)
                      ? 'Ativa'
                      : a.start > ctx.today
                        ? 'Programada'
                        : 'Inativa'),
                ),
              () => goalHistory(a),
              'list',
            ),
          )
          .join('') +
        (ctx.db.goals.length ? '' : ctx.empty('Nenhuma meta cadastrada.'));
    if (page === 4)
      body = ['types', 'issues']
        .map((k, i) =>
          ctx.fold(
            i ? 'Motivos de impedimento' : 'Tipos de atividade',
            ctx.db[k]
              .map((t, j) => ctx.btn(ctx.esc(t) + ctx.icon('edit'), () => dict(k, j), 'list'))
              .join('') + ctx.minor('Adicionar', () => dict(k)),
            !i,
          ),
        )
        .join('');
    if (page === 5) body = ctx.backupPanel();
    if (page === 6) body = ctx.fxBoard();
    ctx.pop('Configurações', nav + body, true);
    if (page === 6) ctx.fxBind();
  }
  function dict(k, j) {
    let a = ctx.db[k],
      t = a[j];
    ctx.pop(
      k === 'types' ? 'Tipo de atividade' : 'Impedimento',
      ctx.field('Nome', ctx.input('label', t || '')) +
        ctx.buttons(
          ctx.primary('Salvar', () => {
            let n = ctx.val('label');
            if (!n) return ctx.fail('Informe o nome.');
            a[j ?? a.length] = n;
            settings(4);
            ctx.render();
          }),
          ctx.minor('Voltar', () => settings(4)),
        ),
    );
  }
  function catEdit(i) {
    let a = ctx.db.cats[i] || {
      name: '',
      color: '#6cefff',
      icon: 'skill',
    };
    ctx.pop(
      'Categoria',
      ctx.field('Nome', ctx.input('catName', a.name)) +
        ctx.grid(
          ctx.field('Cor', ctx.input('color', a.color, 'color')),
          ctx.field(
            'Ícone',
            ctx.sel(
              'ico',
              ['skill', 'book', 'cloud', 'heart', 'flag', 'code', 'star', 'bag', 'home', 'FE'].map(
                (k, j) => [
                  k,
                  [
                    'Cristal',
                    'Livro',
                    'Nuvem',
                    'Coração',
                    'Bandeira',
                    'Código',
                    'Estrela',
                    'Pasta',
                    'Casa',
                    'Cruz',
                  ][j],
                ],
              ),
              a.icon,
            ),
          ),
        ) +
        ctx.buttons(
          ctx.primary('Salvar', () => {
            if (!ctx.val('catName')) return ctx.fail('Dê um nome à categoria.');
            ctx.db.cats[i ?? ctx.db.cats.length] = {
              ...a,
              name: ctx.val('catName'),
              color: ctx.val('color'),
              icon: ctx.val('ico'),
            };
            settings(2);
            ctx.render();
          }),
          i != null
            ? ctx.minor(a.archived ? 'Reativar' : 'Arquivar', () => {
                a.archived = !a.archived;
                settings(2);
                ctx.render();
              })
            : ctx.minor('Voltar', () => settings(2)),
        ) +
        (i != null
          ? ctx.fold(
              'Histórico',
              ctx.db.time
                .filter((s) => s.cat === i)
                .slice()
                .reverse()
                .map(ctx.sessionRow)
                .join('') || ctx.mut('Sem tempo.'),
            )
          : ''),
    );
  }
  function goalHistory(a) {
    let rows = [],
      hit = 0;
    for (let w = a.start; w <= ctx.today && (!a.end || w < a.end); w = ctx.add(w, 7)) {
      let n = ctx.goalTime(a, w);
      if (n >= a.hours * 3600) hit++;
      rows.unshift(
        ctx.line(ctx.fmt(w) + ' · ' + ctx.rate(n, a.hours * 3600), ctx.dur(n) + ' / ' + a.hours + 'h'),
      );
      if (!a.repeat) break;
    }
    ctx.pop(
      'Meta semanal',
      ctx.head(ctx.esc(ctx.catName(a.cat))) +
        ctx.line('Semanas atingidas', hit) +
        rows.join('') +
        ctx.buttons(
          ctx.minor('Alterar meta', () => goalEdit(a)),
          ctx.minor('Desativar', () => {
            a.end = a.start > ctx.week(ctx.today) ? a.start : ctx.week(ctx.today);
            ctx.refresh('Meta inativa');
          }),
          ctx.minor('Voltar', () => settings(3)),
        ),
    );
  }
  function goalEdit(old = null, w = ctx.week(ctx.today)) {
    if (w < ctx.week(ctx.today)) w = ctx.week(ctx.today);
    ctx.pop(
      'Meta semanal',
      ctx.field(
        'Categoria',
        ctx.sel(
          'goalcat',
          ctx.catOpts().filter(([i]) => i >= 0),
          old?.cat ?? 0,
          old ? 'disabled' : '',
        ),
      ) +
        ctx.field('Horas desejadas', ctx.input('hours', old?.hours || 5, 'number', 'step=".5"')) +
        ctx.field(
          'Semana de início',
          ctx.input(
            'week',
            old && old.start > w ? old.start : w,
            'date',
            'min="' + ctx.week(ctx.today) + '"',
          ),
        ) +
        ctx.check('repeat', 'Repetir semanalmente', old?.repeat ?? true) +
        ctx.buttons(
          ctx.primary('Salvar meta', () => {
            let cat = ctx.num('goalcat'),
              hours = ctx.num('hours');
            if (
              !Number.isFinite(hours) ||
              !ctx.validDate(ctx.val('week')) ||
              !ctx.val('goalcat') ||
              hours <= 0 ||
              hours > 168 ||
              ctx.val('week') < ctx.week(ctx.today)
            )
              return ctx.fail('Informe categoria, semana atual ou futura e duração válida.');
            let start = ctx.week(ctx.val('week')),
              repeat = ctx.yes('repeat');
            if (
              ctx.db.goals.some(
                (a) =>
                  a !== old &&
                  a.cat === cat &&
                  a.start !== (a.end || '') &&
                  (a.end || '9999') > start &&
                  (repeat || a.start <= start) &&
                  (a.repeat || a.start >= start),
              )
            )
              return ctx.fail('Já existe uma meta nesse período. Edite a meta existente.');
            if (old) old.end = start;
            ctx.db.goals.push({
              cat,
              hours,
              start,
              repeat,
            });
            ctx.refresh('Meta salva');
          }),
          ctx.minor('Voltar', () => settings(3)),
        ),
    );
  }
  return { settings, goalHistory, goalEdit };
}
