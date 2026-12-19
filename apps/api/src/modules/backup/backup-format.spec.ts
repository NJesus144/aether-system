import { BACKUP_MAX_ROWS, parseBackup } from './backup-format.js';
import { rawBackup, rawQuest, rawSession } from './backup.testkit-spec.js';

function rejects(raw: unknown, code: string, message?: string | RegExp) {
  let error: unknown;
  try {
    parseBackup(raw);
  } catch (e) {
    error = e;
  }
  expect(error).toMatchObject({ code, statusCode: 400 });
  if (message) expect((error as Error).message).toMatch(message);
}

describe('parseBackup', () => {
  it('accepts a complete file and converts the instants to dates', () => {
    const file = parseBackup(rawBackup());
    expect(file.version).toBe(1);
    expect(file.exportedAt).toEqual(new Date('2026-12-11T10:00:00.000Z'));
    expect(file.data.quests).toHaveLength(3);
    expect(file.data.quests[0].doneAt).toBeInstanceOf(Date);
    expect(file.data.player.name).toBe('Caio');
    expect(file.data.activeRun).toBeNull();
  });

  it.each([
    ['nothing', null],
    ['an empty text', ''],
    ['an empty object', {}],
    ['a list', []],
    ['a number', 42],
  ])('rejects %s as not being a backup', (_, raw) => {
    rejects(raw, 'BACKUP_FORMAT_INVALID', /não é um backup do Aether System/);
  });

  it.each([2, 0, '1', null])('rejects version %j with the exact message', (version) => {
    rejects(
      { ...rawBackup(), version },
      'BACKUP_VERSION_UNSUPPORTED',
      /^Arquivo de backup inválido: versão não suportada\.$/,
    );
  });

  it('checks the version before the structure (a version 2 file has another shape)', () => {
    rejects({ version: 2, whatever: true }, 'BACKUP_VERSION_UNSUPPORTED');
  });

  it('rejects a file from another app', () => {
    rejects(
      { ...rawBackup(), app: 'Aether Codex' },
      'BACKUP_FORMAT_INVALID',
      /não é um backup do Aether System/,
    );
  });

  it('rejects unknown top-level and row fields', () => {
    rejects({ ...rawBackup(), extra: 1 }, 'BACKUP_DATA_INVALID', /extra não faz parte/);
    const raw = rawBackup();
    raw.data.quests[0].hacked = true;
    rejects(raw, 'BACKUP_DATA_INVALID', /data\.quests\[0\]\.hacked não faz parte/);
  });

  it('rejects a missing table or field, saying which', () => {
    const raw = rawBackup();
    delete raw.data.weeklyGoals;
    rejects(raw, 'BACKUP_DATA_INVALID', /data\.weeklyGoals está faltando/);
    const other = rawBackup();
    delete other.data.focusSessions[1].note;
    rejects(other, 'BACKUP_DATA_INVALID', /data\.focusSessions\[1\]\.note está faltando/);
  });

  it('rejects wrong types, invalid dates and texts over the limits', () => {
    const cases: Array<[(raw: ReturnType<typeof rawBackup>) => void, RegExp]> = [
      [
        (r) => (r.data.quests[1].title = 'x'.repeat(201)),
        /quests\[1\]\.title passa de 200 caracteres/,
      ],
      [(r) => (r.data.quests[1].title = '   '), /quests\[1\]\.title está vazio/],
      [
        (r) => (r.data.quests[1].date = '2026-02-30'),
        /quests\[1\]\.date precisa ser uma data válida/,
      ],
      [
        (r) => (r.data.quests[1].createdAt = 'ontem'),
        /quests\[1\]\.createdAt precisa ser data e hora/,
      ],
      [(r) => (r.data.quests[1].priority = 'sim'), /verdadeiro ou falso/],
      [(r) => (r.data.quests[1].estimateMin = 1.5), /número inteiro/],
      [
        (r) => (r.data.quests[1].attribute = 'MAGIC'),
        /quests\[1\]\.attribute precisa ser um destes/,
      ],
      [
        (r) => (r.data.player.volume = 101),
        /player\.volume precisa ser um número inteiro entre 0 e 100/,
      ],
      [(r) => (r.data.player.soundPrefs = 'x'), /player\.soundPrefs precisa ser um objeto/],
      [
        (r) =>
          ((r.data.progressEvents as Array<Record<string, unknown>>)[0].payload = { level: 'dez' }),
        /progressEvents\[0\]\.payload\.level precisa ser um número inteiro/,
      ],
      [
        (r) =>
          ((r.data.progressEvents as Array<Record<string, unknown>>)[0].payload = { html: '<b>' }),
        /progressEvents\[0\]\.payload\.html não faz parte/,
      ],
      [
        (r) => ((r.data as Record<string, unknown>).quests = {}),
        /data\.quests precisa ser uma lista/,
      ],
      [(r) => (r.data.quests[0].id = 0), /quests\[0\]\.id precisa ser um número inteiro entre 1/],
    ];
    for (const [change, message] of cases) {
      const raw = rawBackup();
      change(raw);
      rejects(raw, 'BACKUP_DATA_INVALID', message);
    }
  });

  it('rejects the null character (Postgres does not store it), saying where', () => {
    const title = rawBackup();
    title.data.quests[1].title = 'Ler\u0000Duna';
    rejects(title, 'BACKUP_DATA_INVALID', /data\.quests\[1\]\.title tem um caractere nulo/);

    const prefs = rawBackup();
    prefs.data.player.soundPrefs = { off: [1], picks: { '1': 'a\u0000' } };
    rejects(
      prefs,
      'BACKUP_DATA_INVALID',
      /data\.player\.soundPrefs\.picks\.1 tem um caractere nulo/,
    );

    const key = rawBackup();
    key.data.player.soundPrefs = { ['x\u0000']: 1 };
    rejects(key, 'BACKUP_DATA_INVALID', /data\.player\.soundPrefs tem um caractere nulo/);
  });

  it('rejects duplicated ids and keys', () => {
    const quests = rawBackup();
    quests.data.quests.push(rawQuest(2));
    rejects(quests, 'BACKUP_DUPLICATE_ID', /a quest 2 aparece mais de uma vez/);

    const plans = rawBackup();
    (plans.data.dayPlans as unknown[]).push({ ...(plans.data.dayPlans as object[])[0] });
    rejects(plans, 'BACKUP_DUPLICATE_ID', /o plano do dia 2026-12-10/);

    const occurrence = rawBackup();
    occurrence.data.series = [
      {
        id: 1,
        frequency: 'daily',
        weekdays: [],
        first: '2026-12-01',
        until: null,
        skip: [],
        title: 'Ler',
        description: '',
        reference: '',
        estimateMin: null,
        categoryId: null,
        typeId: null,
        priority: false,
        delivery: false,
        attribute: 'auto',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ];
    occurrence.data.quests.push(
      rawQuest(10, { seriesId: 1, occasion: '2026-12-05' }),
      rawQuest(11, { seriesId: 1, occasion: '2026-12-05' }),
    );
    rejects(occurrence, 'BACKUP_DUPLICATE_ID', /a ocorrência 1\/2026-12-05/);
  });

  it('B19: refuses a session pointing to a quest that is not in the file, saying which', () => {
    const raw = rawBackup();
    raw.data.focusSessions.push(rawSession(7, 99));
    rejects(
      raw,
      'BACKUP_REFERENCE_INVALID',
      /^Arquivo de backup inválido: A sessão de foco 7 aponta para a quest 99, que não está no arquivo\.$/,
    );
  });

  it('accepts a session without quest (the quest no longer exists)', () => {
    expect(parseBackup(rawBackup()).data.focusSessions[1].questId).toBeNull();
  });

  it('refuses every other broken link', () => {
    const cases: Array<[(raw: ReturnType<typeof rawBackup>) => void, RegExp]> = [
      [(r) => (r.data.quests[1].categoryId = 9), /A quest 2 aponta para a categoria 9/],
      [(r) => (r.data.quests[1].typeId = 9), /A quest 2 aponta para o tipo de atividade 9/],
      [(r) => (r.data.quests[1].seriesId = 9), /A quest 2 aponta para a série 9/],
      [
        (r) => ((r.data.questMoves as Array<Record<string, unknown>>)[0].questId = 9),
        /O movimento 1 aponta para a quest 9/,
      ],
      [
        (r) => ((r.data.dayPlans as Array<Record<string, unknown>>)[0].priorityIds = [1, 9]),
        /O plano do dia 2026-12-10 aponta para a quest 9/,
      ],
      [
        (r) => ((r.data.reviewItems as Array<Record<string, unknown>>)[0].questId = 9),
        /O item de revisão 1 aponta para a quest 9/,
      ],
      [
        (r) => ((r.data.reviewItems as Array<Record<string, unknown>>)[0].reviewDay = '2026-12-09'),
        /a revisão do dia 2026-12-09/,
      ],
      [
        (r) => ((r.data.weeklyGoals as Array<Record<string, unknown>>)[0].categoryId = 9),
        /A meta 1 aponta para a categoria 9/,
      ],
      [
        (r) =>
          (r.data.activeRun = {
            questId: 9,
            day: '2026-12-10',
            mode: 0,
            isBreak: false,
            limitSec: 1500,
            startedAt: '2026-12-10T12:00:00.000Z',
            resumedAt: null,
            spentMs: 0,
            pausedMs: 0,
            pauses: 0,
            pausedAt: null,
            offsetSec: 0,
            checkpointAt: '2026-12-10T12:00:00.000Z',
            createdAt: '2026-12-10T12:00:00.000Z',
          }),
        /A sessão em curso aponta para a quest 9/,
      ],
    ];
    for (const [change, message] of cases) {
      const raw = rawBackup();
      change(raw);
      rejects(raw, 'BACKUP_REFERENCE_INVALID', message);
    }
  });

  it('refuses rewards equipped without the achievement that unlocks them', () => {
    const title = rawBackup();
    title.data.player.equippedTitle = 3;
    rejects(title, 'BACKUP_DATA_INVALID', /equippedTitle é um título que não foi liberado/);

    const frame = rawBackup();
    frame.data.player.frame = 34;
    rejects(frame, 'BACKUP_DATA_INVALID', /frame é uma moldura que não foi liberada/);

    const effect = rawBackup();
    effect.data.player.nameEffect = true;
    rejects(effect, 'BACKUP_DATA_INVALID', /nameEffect requer a conquista/);
  });

  it('refuses a huge table before reading its rows', () => {
    const raw = rawBackup();
    (raw.data as Record<string, unknown>).quests = Array.from(
      { length: BACKUP_MAX_ROWS + 1 },
      () => null,
    );
    rejects(raw, 'BACKUP_TOO_LARGE', /data\.quests passa de 100\.000 registros/);
  });
});
