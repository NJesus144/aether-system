/**
 * Exportações de leitura (regras 2 e 3): CSV das quests e dos registros de tempo e Markdown das
 * reflexões, como `exportCsv` e `exportNotes` da V8 (`web/src/backup.js`). Puro.
 */
import { UNCATEGORIZED, dur, pad, secondsOfDay } from '@aether/domain';
import type { BackupData, BackupQuest } from './backup-format.js';

export const CSV_HEADER = [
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
] as const;

/** B13: valores que viram fórmula na planilha recebem `'` na frente. */
const FORMULA_START = /^[\t\r]|^\s*[=+\-@]/;

export function csvCell(value: string | number | null | undefined): string {
  const raw = String(value ?? '');
  const safe = FORMULA_START.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** BOM UTF-8, `;` como separador e `\r\n` entre as linhas (o Excel em português abre direto). */
export function toCsv(rows: ReadonlyArray<ReadonlyArray<string | number | null>>): string {
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\r\n');
}

const yesNo = (value: boolean) => (value ? 'Sim' : 'Não');

function statusOf(q: BackupQuest, runQuestId: number | null): string {
  if (q.removedAt) return 'Excluída';
  if (q.cancelled) return 'Cancelada';
  if (q.doneOn) return 'Concluída';
  return q.xpBase !== null || runQuestId === q.id ? 'Em andamento' : 'Pendente';
}

function hhmm(at: Date, timeZone: string): string {
  const seconds = secondsOfDay(timeZone, at);
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}`;
}

export function exportCsv(data: BackupData, timeZone: string): string {
  const categories = new Map(data.categories.map((c) => [c.id, c.name]));
  const types = new Map(data.activityTypes.map((t) => [t.id, t.name]));
  const quests = new Map(data.quests.map((q) => [q.id, q]));
  const catName = (id: number | null) =>
    id === null ? UNCATEGORIZED : (categories.get(id) ?? UNCATEGORIZED);
  const typeName = (id: number | null) => (id === null ? '' : (types.get(id) ?? ''));
  const timeOf = new Map<number, number>();
  for (const s of data.focusSessions) {
    if (s.questId !== null) timeOf.set(s.questId, (timeOf.get(s.questId) ?? 0) + s.effectiveSec);
  }
  const runQuestId = data.activeRun?.questId ?? null;

  const rows: Array<Array<string | number | null>> = [[...CSV_HEADER]];
  for (const q of [...data.quests].sort((a, b) => a.id - b.id)) {
    rows.push([
      'Quest',
      q.id,
      q.title,
      q.date,
      catName(q.categoryId),
      typeName(q.typeId),
      statusOf(q, runQuestId),
      yesNo(q.priority),
      yesNo(q.delivery),
      q.estimateMin,
      timeOf.get(q.id) ?? 0,
      '',
      '',
      q.description,
    ]);
  }
  const sessions = [...data.focusSessions].sort(
    (a, b) => a.startedAt.getTime() - b.startedAt.getTime() || a.id - b.id,
  );
  for (const s of sessions) {
    rows.push([
      s.manual ? 'Manual' : 'Sessão',
      s.questId,
      // B19: sessão sem quest.
      (s.questId !== null ? quests.get(s.questId)?.title : undefined) ?? 'Quest removida',
      s.day,
      catName(s.categoryId),
      typeName(s.typeId),
      s.interrupted ? 'Interrompida' : 'Registrada',
      '',
      '',
      '',
      s.effectiveSec,
      hhmm(s.startedAt, timeZone),
      s.pausedSec,
      s.note,
    ]);
  }
  return toCsv(rows);
}

/** Um bloco por dia com atividade ou revisão, do mais recente ao mais antigo. */
export function exportMarkdown(data: BackupData, xpByDay: Record<string, number>): string {
  const live = data.quests.filter((q) => q.removedAt === null);
  const reviews = new Map(data.dailyReviews.map((r) => [r.day, r]));
  const days = [
    ...new Set([
      ...reviews.keys(),
      ...data.focusSessions.map((s) => s.day),
      ...live.flatMap((q) => (q.doneOn ? [q.doneOn] : [])),
    ]),
  ]
    .sort()
    .reverse();

  const notes = days.map((day) => {
    const r = reviews.get(day);
    const focus = data.focusSessions
      .filter((s) => s.day === day)
      .reduce((n, s) => n + s.effectiveSec, 0);
    const completed = live.filter((q) => q.doneOn === day && !q.cancelled);
    return [
      `## ${day}`,
      `Foco de ${dur(focus)} · ${xpByDay[day] ?? 0} XP`,
      completed.map((q) => `- [x] ${q.title}`).join('\n'),
      r?.rating ? `Avaliação ${r.rating}/5` : '',
      r?.wentWell ? `### O que funcionou\n${r.wentWell}` : '',
      r?.hindered ? `### Dificuldades\n${r.hindered}` : '',
      r?.changeTomorrow ? `### Amanhã\n${r.changeTomorrow}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  });
  return `# Aether System\n\n${notes.join('\n\n---\n\n')}`;
}
