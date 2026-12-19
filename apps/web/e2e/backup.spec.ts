import { readFile } from 'node:fs/promises';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import {
  completeQuest,
  controlClock,
  createQuest,
  enter,
  PROGRESS_DIALOGS,
  resetDb,
  resetServerClock,
  setServerClock,
  settleProgress,
  sql,
  today as apiToday,
} from './support/aether';

/**
 * Configurações → Backup (etapa 12). O relógio da API fica às 20:00 do dia (São Paulo), para os
 * registros de tempo das 08:00 já terem passado.
 */

type BackupFile = {
  app: string;
  version: number;
  exportedAt: string;
  data: Record<string, unknown> & {
    player: Record<string, unknown>;
    focusSessions: Array<Record<string, unknown>>;
  };
};

const VERSION_ERROR = 'Arquivo de backup inválido: versão não suportada.';

const dialog = (page: Page) => page.getByRole('dialog');

/** 20:00 do dia de hoje no fuso do jogador. */
async function evening(request: APIRequestContext): Promise<number> {
  return Date.parse(`${await apiToday(request)}T23:00:00Z`);
}

/** Perfil com quests concluídas, uma pendente, uma sessão e conquistas já vistas. */
async function scenario(request: APIRequestContext, prefix = 'Ler Duna') {
  const day = await apiToday(request);
  const a = await createQuest(request, {
    title: prefix,
    date: day,
    estimateMin: 60,
    priority: true,
  });
  const b = await createQuest(request, { title: `${prefix} · treino`, date: day, estimateMin: 30 });
  await createQuest(request, { title: `${prefix} · pendente`, date: day });
  const session = await request.post('/api/focus/sessions', {
    data: { questId: a.id, day, minutes: 50, start: '08:00', note: 'manhã' },
  });
  expect(session.ok()).toBe(true);
  await completeQuest(request, a.id);
  await completeQuest(request, b.id);
  await settleProgress(request);
}

async function exportFile(request: APIRequestContext): Promise<BackupFile> {
  const response = await request.get('/api/backup/export');
  expect(response.ok()).toBe(true);
  return (await response.json()) as BackupFile;
}

async function restore(request: APIRequestContext, file: unknown) {
  return request.post('/api/backup/restore', { data: file });
}

/** O que o jogador vê: quests, sessões, conquistas, XP, nível e Rank. */
async function state(request: APIRequestContext) {
  const progress = (await (await request.get('/api/player/progress')).json()) as {
    totalXp: number;
    level: number;
    rankName: string;
  };
  return {
    quests: await sql(
      'select id, title, date, "doneOn", cancelled, "removedAt" is not null as removed from quests order by id',
    ),
    sessions: await sql(
      'select id, "questId", day, "effectiveSec", note from focus_sessions order by id',
    ),
    achievements: await sql('select index, "unlockedOn" from achievements order by index'),
    xp: progress.totalXp,
    level: progress.level,
    rank: progress.rankName,
  };
}

const titles = async () => (await sql('select title from quests order by id')).map((r) => r.title);
const snapshots = async () =>
  Number((await sql('select count(*) as n from backup_snapshots'))[0].n);

async function openBackup(page: Page) {
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Backup', exact: true }).click();
  await expect(dialog(page).getByText('Último backup')).toBeVisible();
}

async function chooseFile(page: Page, content: string) {
  const chooser = page.waitForEvent('filechooser');
  await dialog(page).getByRole('button', { name: 'Restaurar', exact: true }).click();
  await (
    await chooser
  ).setFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(content),
  });
}

async function download(page: Page, button: string) {
  const event = page.waitForEvent('download');
  await dialog(page).getByRole('button', { name: button }).click();
  const file = await event;
  return { name: file.suggestedFilename(), bytes: await readFile((await file.path())!) };
}

test.beforeEach(async ({ request }) => {
  await resetServerClock(request);
  await resetDb();
  await setServerClock(request, await evening(request));
});

test.afterEach(async ({ request }) => {
  await resetServerClock(request);
});

test.describe('API', () => {
  test('exportar o JSON e restaurar o mesmo arquivo deixa quests, sessões, conquistas, XP e nível iguais', async ({
    request,
  }) => {
    await scenario(request);
    const before = await state(request);
    expect(before.achievements.length).toBeGreaterThan(0);
    expect(before.xp).toBeGreaterThan(0);
    const file = await exportFile(request);
    expect(file).toMatchObject({ app: 'Aether System', version: 1 });

    // Perfil novo, vazio: o arquivo traz tudo de volta.
    await resetDb();
    await createQuest(request, { title: 'Só no perfil atual' });
    const response = await restore(request, file);
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({
      xp: before.xp,
      level: before.level,
      rank: before.rank,
    });

    expect(await state(request)).toEqual(before);
    // Todas as tabelas iguais (menos a data do último backup, que a nova exportação grava).
    const again = await exportFile(request);
    const strip = (f: BackupFile) => ({
      ...f.data,
      player: { ...f.data.player, lastBackupAt: null },
    });
    expect(strip(again)).toEqual(strip(file));
    // Nada aparece de novo como novo (regra 5).
    expect(await sql('select id from progress_events where not seen')).toEqual([]);
    // Os ids continuam depois dos restaurados.
    const created = await createQuest(request, { title: 'Depois da restauração' });
    expect(created.id).toBeGreaterThan(Math.max(...before.quests.map((q) => Number(q.id))));
  });

  test('a prévia resume o arquivo sem gravar nada', async ({ request }) => {
    await scenario(request);
    const file = await exportFile(request);
    await resetDb();
    const response = await request.post('/api/backup/preview', { data: file });
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({
      name: 'Jogador',
      quests: 3,
      sessions: 1,
      exportedAt: file.exportedAt,
    });
    expect(await titles()).toEqual([]);
    expect(await snapshots()).toBe(0);
  });

  test('versão 2, vínculo quebrado e arquivo acima de 16 MB são recusados e nada muda', async ({
    request,
  }) => {
    await scenario(request);
    const file = await exportFile(request);
    const before = await state(request);

    const v2 = await restore(request, { ...file, version: 2 });
    expect(v2.status()).toBe(400);
    expect(await v2.json()).toMatchObject({
      code: 'BACKUP_VERSION_UNSUPPORTED',
      message: VERSION_ERROR,
    });

    // B19: sessão apontando para uma quest que não está no arquivo, com o registro na mensagem.
    const orphan = structuredClone(file);
    orphan.data.focusSessions[0].questId = 999;
    const broken = await restore(request, orphan);
    expect(broken.status()).toBe(400);
    expect((await broken.json()).message).toBe(
      `Arquivo de backup inválido: A sessão de foco ${String(file.data.focusSessions[0].id)} aponta para a quest 999, que não está no arquivo.`,
    );

    const big = await request.post('/api/backup/preview', {
      headers: { 'content-type': 'application/json' },
      data: `{"pad":"${'x'.repeat(16 * 1024 * 1024)}"}`,
    });
    expect(big.status()).toBe(413);
    expect(await big.json()).toMatchObject({ message: 'O arquivo passa de 16 MB.' });

    expect(await state(request)).toEqual(before);
    expect(await snapshots()).toBe(0);
  });

  test('restaurar 4 vezes guarda só as 3 cópias anteriores mais recentes', async ({ request }) => {
    await scenario(request);
    const file = await exportFile(request);
    for (let i = 1; i <= 4; i += 1) {
      await sql('update players set name = $1', [`Antes ${i}`]);
      expect((await restore(request, file)).status()).toBe(200);
    }
    expect(await snapshots()).toBe(3);
    const kept = await sql(
      `select data->'data'->'player'->>'name' as name from backup_snapshots order by id`,
    );
    expect(kept.map((r) => r.name)).toEqual(['Antes 2', 'Antes 3', 'Antes 4']);
    expect(await (await request.get('/api/backup')).json()).toMatchObject({ snapshots: 3 });
  });

  test('uma falha no meio da restauração não altera nada', async ({ request }) => {
    await scenario(request);
    const file = await exportFile(request);
    expect((await sql('select count(*) as n from progress_events'))[0].n).not.toBe('0');
    await resetDb();
    await scenario(request, 'Perfil atual');
    const before = await state(request);

    // Os eventos são a última tabela gravada: a falha vem depois de apagar e regravar o resto.
    await sql(
      `create or replace function backup_test_fail() returns trigger as $$
       begin raise exception 'falha simulada'; end $$ language plpgsql`,
    );
    await sql(
      'create trigger backup_test_fail before insert on progress_events for each row execute function backup_test_fail()',
    );
    try {
      const response = await restore(request, file);
      expect(response.status()).toBe(500);
    } finally {
      await sql('drop trigger if exists backup_test_fail on progress_events');
      await sql('drop function if exists backup_test_fail()');
    }

    expect(await state(request)).toEqual(before);
    expect(await snapshots()).toBe(0);
    // E depois a mesma restauração funciona.
    expect((await restore(request, file)).status()).toBe(200);
    expect(await titles()).toContain('Ler Duna');
  });

  test('duas restaurações ao mesmo tempo não misturam os perfis', async ({ request }) => {
    await scenario(request, 'Perfil A');
    const a = await exportFile(request);
    await resetDb();
    await scenario(request, 'Perfil B');
    const b = await exportFile(request);

    const responses = await Promise.all([
      restore(request, a),
      restore(request, b),
      restore(request, a),
    ]);
    expect(responses.map((r) => r.status())).toEqual([200, 200, 200]);
    const names = await titles();
    const fromA = names.every((t) => String(t).startsWith('Perfil A'));
    const fromB = names.every((t) => String(t).startsWith('Perfil B'));
    expect(fromA || fromB).toBe(true);
    expect(names).toHaveLength(3);
    expect(await snapshots()).toBe(3);
  });

  test('restaurar com uma sessão de foco em curso troca a sessão pela do arquivo sem corromper nada', async ({
    request,
  }) => {
    await scenario(request);
    const file = await exportFile(request);
    const expected = await state(request);
    const day = await apiToday(request);
    const quest = await createQuest(request, { title: 'Foco agora', date: day });
    expect(
      (await request.post('/api/focus/run', { data: { questId: quest.id, mode: 4 } })).ok(),
    ).toBe(true);

    const calls = await Promise.all([
      request.post('/api/focus/run/checkpoint'),
      restore(request, file),
      request.post('/api/focus/run/pause'),
      request.post('/api/focus/run/checkpoint'),
      request.post('/api/focus/run/finish', { data: {} }),
    ]);
    expect(calls[1].status()).toBe(200);
    for (const call of calls) expect(call.status()).toBeLessThan(500);

    // O arquivo não tinha sessão em curso; quests e registros são exatamente os do arquivo.
    expect(await sql('select * from active_runs')).toEqual([]);
    expect(await state(request)).toEqual(expected);
  });
});

test.describe('tela', () => {
  test('a aba Backup exporta o JSON com o nome do dia e passa a mostrar o último backup', async ({
    page,
    request,
  }) => {
    await controlClock(page, await evening(request));
    const day = await apiToday(request);
    await enter(page);
    await openBackup(page);
    await expect(dialog(page).getByText('Nenhum', { exact: true })).toBeVisible();

    const json = await download(page, 'Exportar JSON');
    expect(json.name).toBe(`aether-system-${day}-backup.json`);
    expect(JSON.parse(json.bytes.toString('utf8'))).toMatchObject({
      app: 'Aether System',
      version: 1,
    });
    await expect(dialog(page).getByText('Nenhum', { exact: true })).toBeHidden();
    await expect(dialog(page).getByText(/^\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}:\d{2}$/)).toBeVisible();
  });

  test('o CSV tem BOM, ";", o cabeçalho da V8 e protege fórmulas, tabulação e retorno', async ({
    page,
    request,
  }) => {
    await controlClock(page, await evening(request));
    const day = await apiToday(request);
    const quest = await createQuest(request, { title: '=SOMA(1)', date: day });
    await request.patch(`/api/quests/${quest.id}`, { data: { description: '\tcomeça com tab' } });
    await request.post('/api/focus/sessions', {
      data: { questId: quest.id, day, minutes: 10, start: '09:00', note: '\rcomeça com retorno' },
    });
    await enter(page);
    await openBackup(page);
    await dialog(page).getByText('Outros formatos').click();

    const csv = await download(page, 'Quests e sessões em CSV');
    expect(csv.name).toBe(`aether-system-${day}-registros.csv`);
    expect([...csv.bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = csv.bytes.toString('utf8').slice(1);
    expect(text.split('\r\n')[0]).toBe(
      '"Tipo";"ID";"Quest";"Data";"Categoria";"Atividade";"Situação";"Prioridade";"Entrega";"Estimativa (min)";"Foco (s)";"Início";"Pausa (s)";"Observação"',
    );
    expect(text).toContain(`"Quest";"${quest.id}";"'=SOMA(1)"`);
    expect(text).toContain(`"'\tcomeça com tab"`);
    expect(text).toContain(`"'\rcomeça com retorno"`);

    const md = await download(page, 'Reflexões em Markdown');
    expect(md.name).toBe(`aether-system-${day}-reflexoes.md`);
    expect(md.bytes.toString('utf8').startsWith('# Aether System')).toBe(true);
  });

  test('escolher o arquivo mostra o resumo antes de qualquer alteração, e cancelar não muda nada', async ({
    page,
    request,
  }) => {
    await scenario(request);
    const before = await state(request);
    const file = await exportFile(request);
    await resetDb();
    await createQuest(request, { title: 'Perfil atual' });

    await controlClock(page, await evening(request));
    await enter(page);
    await openBackup(page);
    await chooseFile(page, JSON.stringify(file));

    const confirm = page.getByRole('dialog', { name: 'Restaurar backup' });
    await expect(confirm).toBeVisible();
    await expect(confirm.getByText('Perfil', { exact: true }).locator('..')).toContainText(
      'Jogador',
    );
    await expect(confirm.getByText('Quests · sessões').locator('..')).toContainText('3 · 1');
    await expect(confirm.getByText('Conquistas', { exact: true }).locator('..')).toContainText(
      String(before.achievements.length),
    );
    await expect(confirm.getByText('Progresso').locator('..')).toContainText(
      `${before.xp} XP · Nível ${before.level} · Rank ${before.rank}`,
    );
    await expect(confirm.getByText(/O perfil inteiro será substituído/)).toBeVisible();
    // Resumo na tela e nada gravado ainda.
    expect(await titles()).toEqual(['Perfil atual']);

    await confirm.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialog(page).getByText('Último backup')).toBeVisible();
    expect(await titles()).toEqual(['Perfil atual']);
    expect(await snapshots()).toBe(0);
  });

  test('um arquivo de versão 2 mostra "versão não suportada" e nada muda', async ({
    page,
    request,
  }) => {
    await scenario(request);
    const file = await exportFile(request);
    const before = await state(request);
    await controlClock(page, await evening(request));
    await enter(page);
    await openBackup(page);

    await chooseFile(page, JSON.stringify({ ...file, version: 2 }));
    await expect(dialog(page).getByRole('alert')).toHaveText(VERSION_ERROR);
    await expect(page.getByRole('dialog', { name: 'Configurações' })).toBeVisible();

    await chooseFile(page, '{"version": ');
    await expect(dialog(page).getByRole('alert')).toHaveText('O arquivo não contém JSON válido.');

    expect(await state(request)).toEqual(before);
    expect(await snapshots()).toBe(0);
  });

  test('confirmar substitui o perfil e volta para Hoje sem mostrar de novo as conquistas restauradas', async ({
    page,
    request,
  }) => {
    await scenario(request);
    const file = await exportFile(request);
    await resetDb();
    await createQuest(request, { title: 'Perfil atual' });

    await controlClock(page, await evening(request));
    await enter(page, '/perfil', { progressDialogs: 'keep' });
    await openBackup(page);
    await chooseFile(page, JSON.stringify(file));
    await page
      .getByRole('dialog', { name: 'Restaurar backup' })
      .getByRole('button', {
        name: 'Confirmar restauração',
      })
      .click();

    // A página recomeça do zero, como na V8 (boas-vindas de novo).
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole('button', { name: 'Acessar painel' }).click();
    await expect(
      page.getByRole('button', { name: 'Detalhes de Ler Duna · pendente' }),
    ).toBeVisible();
    await expect(page.getByText('Perfil atual')).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: PROGRESS_DIALOGS })).toHaveCount(0);
    expect(await snapshots()).toBe(1);
  });

  test('depois de restaurar um arquivo com menos eventos, a conquista nova abre o diálogo', async ({
    page,
    request,
  }) => {
    const day = await apiToday(request);
    // O arquivo tem uma quest pendente e nenhum evento de progresso.
    await createQuest(request, { title: 'Missão do arquivo', date: day });
    const file = await exportFile(request);
    expect(file.data.progressEvents).toEqual([]);
    await createQuest(request, { title: 'Missão atual', date: day });

    await controlClock(page, await evening(request));
    await enter(page, '/', { progressDialogs: 'keep' });
    const unlocked = page.getByRole('dialog', { name: 'Conquista desbloqueada' });
    // Esta página trata o evento 1 (O Despertar).
    await page.getByRole('button', { name: 'Concluir Missão atual' }).click();
    await expect(unlocked.getByRole('heading', { name: 'O Despertar' })).toBeVisible();
    await unlocked.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect
      .poll(async () => sql('select id, seen from progress_events'))
      .toContainEqual({
        id: 1,
        seen: true,
      });

    await openBackup(page);
    await chooseFile(page, JSON.stringify(file));
    await page
      .getByRole('dialog', { name: 'Restaurar backup' })
      .getByRole('button', { name: 'Confirmar restauração' })
      .click();
    await page.getByRole('button', { name: 'Acessar painel' }).click();

    // O evento novo reaproveita o id 1 (a sequência volta ao maior id do arquivo) e aparece.
    await page.getByRole('button', { name: 'Concluir Missão do arquivo' }).click();
    await expect(unlocked.getByRole('heading', { name: 'O Despertar' })).toBeVisible();
    expect((await sql('select min(id) as id from progress_events'))[0].id).toBe(1);
  });

  test('aba Backup e confirmação nas resoluções de referência', async ({ page, request }) => {
    // Quatro capturas em duas resoluções com o fundo animado: ~33 s numa máquina carregada (trace).
    test.slow();
    await scenario(request);
    const file = await exportFile(request);
    await resetDb();
    await controlClock(page, await evening(request));
    await enter(page, '/perfil');
    for (const [width, height] of [
      [1366, 768],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      await openBackup(page);
      await page.screenshot({ path: `test-results/backup-tab-${width}.png` });
      await chooseFile(page, JSON.stringify(file));
      await expect(page.getByRole('dialog', { name: 'Restaurar backup' })).toBeVisible();
      await page.screenshot({ path: `test-results/backup-confirm-${width}.png` });
      await page.keyboard.press('Escape');
      await expect(dialog(page)).toBeHidden();
    }
  });
});
