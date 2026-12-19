import { parseBackup } from './backup-format.js';
import { CSV_HEADER, csvCell, exportCsv, exportMarkdown, toCsv } from './backup-text.js';
import { rawBackup, rawQuest } from './backup.testkit-spec.js';

const TZ = 'America/Sao_Paulo';

describe('csvCell (B13)', () => {
  it.each([
    ['=SOMA(1)', `"'=SOMA(1)"`],
    ['+1', `"'+1"`],
    ['-1', `"'-1"`],
    ['@cmd', `"'@cmd"`],
    ['\tx', `"'\tx"`],
    ['\rx', `"'\rx"`],
    ['  =1', `"'  =1"`],
  ])('protects %j against formulas', (value, cell) => {
    expect(csvCell(value)).toBe(cell);
  });

  it('keeps ordinary values, escapes quotes and prints empty for null', () => {
    expect(csvCell('Ler "Duna"')).toBe('"Ler ""Duna"""');
    expect(csvCell(42)).toBe('"42"');
    expect(csvCell(null)).toBe('""');
    expect(csvCell('a=b')).toBe('"a=b"');
  });
});

describe('toCsv', () => {
  it('starts with the UTF-8 BOM, separates with ; and ends lines with \\r\\n', () => {
    expect(
      toCsv([
        ['a', 'b'],
        ['c', 1],
      ]),
    ).toBe('\uFEFF"a";"b"\r\n"c";"1"');
  });
});

describe('exportCsv', () => {
  it('has the V8 header and one line per quest and per session', () => {
    const raw = rawBackup();
    raw.data.quests.push(rawQuest(4, { title: '=SOMA(1)' }));
    const csv = exportCsv(parseBackup(raw).data, TZ);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe(CSV_HEADER.map((h) => `"${h}"`).join(';'));
    expect(lines).toHaveLength(1 + 4 + 2);
    expect(lines[1]).toBe(
      '"Quest";"1";"Quest 1";"2026-12-10";"Estudos";"Prática";"Concluída";"Não";"Não";"30";"1500";"";"";""',
    );
    expect(lines[3]).toContain('"Excluída"');
    expect(lines[4]).toContain(`"'=SOMA(1)"`);
    // Horário no fuso do jogador; sessão sem quest aparece como "Quest removida" (B19).
    expect(lines[5]).toBe(
      '"Sessão";"1";"Quest 1";"2026-12-10";"Estudos";"Prática";"Registrada";"";"";"";"1500";"09:00";"0";""',
    );
    expect(lines[6]).toContain('"Quest removida"');
  });
});

describe('exportMarkdown', () => {
  it('starts with the title and lists the days, most recent first', () => {
    const raw = rawBackup();
    raw.data.quests.push(rawQuest(5, { doneOn: '2026-12-08', doneAt: '2026-12-08T10:00:00.000Z' }));
    const md = exportMarkdown(parseBackup(raw).data, { '2026-12-10': 70 });
    expect(md.startsWith('# Aether System\n\n## 2026-12-10')).toBe(true);
    expect(md).toContain('Foco de 50min · 70 XP');
    expect(md).toContain('- [x] Quest 1');
    expect(md).toContain('Avaliação 4/5');
    expect(md).toContain('### O que funcionou\nFoco cedo');
    expect(md).toContain('### Amanhã\nDormir mais');
    expect(md).not.toContain('### Dificuldades');
    expect(md.indexOf('## 2026-12-10')).toBeLessThan(md.indexOf('## 2026-12-08'));
    expect(md).toContain('\n\n---\n\n## 2026-12-08\n\nFoco de 0min · 0 XP');
  });

  it('is only the title when there is nothing to export', () => {
    const raw = rawBackup();
    raw.data.quests = [];
    raw.data.questMoves = [];
    raw.data.dayPlans = [];
    raw.data.focusSessions = [];
    raw.data.dailyReviews = [];
    raw.data.reviewItems = [];
    expect(exportMarkdown(parseBackup(raw).data, {})).toBe('# Aether System\n\n');
  });
});
