export function setupBackup(ctx) {
  function download(name, body, type) {
    const url = URL.createObjectURL(
      new Blob([body], {
        type,
      }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aether-' + ctx.today + '-' + name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  function csv(rows) {
    function cell(v) {
      const raw = String(v ?? '');
      const safe = /^\s*[=+\-@]/.test(raw) ? "'" + raw : raw;
      return '"' + safe.replaceAll('"', '""') + '"';
    }
    return '\uFEFF' + rows.map((row) => row.map(cell).join(';')).join('\r\n');
  }
  function exportCsv() {
    const rows = [
      [
        'Tipo',
        'ID',
        'Quest',
        'Data',
        'Categoria',
        'Atividade',
        'Situação',
        'Prioridade',
        'Entrega',
        'Estimativa (min)',
        'Foco (s)',
        'Início',
        'Pausa (s)',
        'Observação',
      ],
    ];
    for (const q of ctx.db.tasks)
      rows.push([
        'Quest',
        q.id,
        q.name,
        q.date,
        ctx.catName(q.cat),
        ctx.typeName(q.type),
        ctx.statusOf(q),
        q.p ? 'Sim' : 'Não',
        q.del ? 'Sim' : 'Não',
        q.est,
        ctx.timeOf(q),
        '',
        '',
        q.desc,
      ]);
    for (const s of ctx.db.time)
      rows.push([
        s.manual ? 'Manual' : 'Sessão',
        s.id,
        ctx.task(s.id).name,
        s.d,
        ctx.catName(s.cat),
        ctx.typeName(s.type),
        s.early ? 'Interrompida' : 'Registrada',
        '',
        '',
        '',
        s.sec,
        ctx.hhmm(s.start),
        s.paused,
        s.note,
      ]);
    download('registros.csv', csv(rows), 'text/csv;charset=utf-8');
  }
  function exportNotes() {
    const dates = ctx
      .uniq([
        ...Object.keys(ctx.db.reviews),
        ...ctx.db.time.map((s) => s.d),
        ...ctx
          .tasks()
          .map((q) => q.done)
          .filter(Boolean),
      ])
      .sort()
      .reverse();
    const notes = dates.map((day) => {
      const r = ctx.db.reviews[day],
        completed = ctx.tasks().filter((q) => q.done === day);
      return [
        '## ' + day,
        'Foco de ' +
          ctx.dur(ctx.sessionSum(ctx.db.time.filter((s) => s.d === day))) +
          ' · ' +
          (ctx.stats.xp[day] || 0) +
          ' XP',
        completed.map((q) => '- [x] ' + q.name).join('\n'),
        r?.rating && 'Avaliação ' + r.rating + '/5',
        r?.good && '### O que funcionou\n' + r.good,
        r?.hard && '### Dificuldades\n' + r.hard,
        r?.next && '### Amanhã\n' + r.next,
      ]
        .filter(Boolean)
        .join('\n\n');
    });
    download(
      'reflexoes.md',
      '# Aether Codex\n\n' + notes.join('\n\n---\n\n'),
      'text/markdown;charset=utf-8',
    );
  }
  function exportJson() {
    ctx.db.lastBackup = new Date().toISOString();
    const state = ctx.store.snapshot();
    download(
      'backup.json',
      JSON.stringify(
        {
          version: 1,
          state,
        },
        null,
        2,
      ),
      'application/json',
    );
    ctx.save();
    ctx.settings(5);
  }
  function openFile() {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.onchange = async () => {
      const file = picker.files[0];
      if (!file) return;
      try {
        if (file.size > 16 * 1024 * 1024) throw Error('Tamanho máximo de 16 MB.');
        const backup = JSON.parse(await file.text());
        const info = await ctx.store.inspect(backup);
        if (!ctx.dialog.open) return;
        ctx.pop(
          'Restaurar backup',
          ctx.line('Perfil', ctx.esc(info.name)) +
            ctx.line('Quests · sessões', info.quests + ' · ' + info.sessions) +
            ctx.line('Conquistas', info.achievements) +
            ctx.line('Progresso', info.xp + ' XP') +
            ctx.ptext(
              'O perfil atual, as preferências e a sessão em curso serão substituídos. Exporte uma cópia antes de continuar.',
            ) +
            ctx.buttons(
              ctx.minor('Cancelar', () => ctx.settings(5)),
              ctx.primary('Confirmar restauração', async (b) => {
                b.disabled = true;
                try {
                  await ctx.store.restore(backup);
                  location.reload();
                } catch (e) {
                  b.disabled = false;
                  ctx.fail(e.message);
                }
              }),
            ),
        );
      } catch (e) {
        ctx.fail(e instanceof SyntaxError ? 'O arquivo não contém JSON válido.' : e.message);
      }
    };
    picker.click();
  }
  function backupPanel() {
    return (
      ctx.line(
        'Última exportação JSON',
        ctx.db.lastBackup ? new Date(ctx.db.lastBackup).toLocaleString('pt-BR') : 'Nenhuma',
      ) +
      ctx.buttons(ctx.primary('Exportar JSON', exportJson), ctx.minor('Restaurar arquivo', openFile)) +
      ctx.fold(
        'Outros formatos',
        ctx.buttons(
          ctx.minor('Quests e sessões em CSV', exportCsv),
          ctx.minor('Reflexões em Markdown', exportNotes),
        ),
        true,
      )
    );
  }
  return { backupPanel };
}
