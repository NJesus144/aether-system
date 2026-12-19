/**
 * Formato do arquivo de backup (versão 1) e a validação dele. Puro: não conhece Nest nem Prisma.
 *
 * O arquivo inteiro é validado antes de qualquer escrita: estrutura, tipos, limites de texto e de
 * quantidade, datas, ids repetidos e vínculos entre as tabelas (B19: referência a quest que não
 * está no arquivo é recusada, dizendo qual registro). O primeiro problema encontrado vira um
 * `ValidationError` com código `BACKUP_*` e a mensagem em português.
 */
import { ACHIEVEMENTS, isValidDate } from '@aether/domain';
import { ValidationError } from '../../common/errors/app-error.js';
import { FRAME_ACHIEVEMENTS, NAME_EFFECT_ACHIEVEMENT } from '../progress/achievement.mapper.js';

export const BACKUP_APP = 'Aether System';
export const BACKUP_VERSION = 1;
/** Limite de registros por tabela (protege a validação e a transação de arquivos absurdos). */
export const BACKUP_MAX_ROWS = 100_000;

const MAX_INT = 2_147_483_647;
const MAX_ROWS_TEXT = BACKUP_MAX_ROWS.toLocaleString('pt-BR');

// --- erros ---

function invalid(code: string, detail: string, path?: string): ValidationError {
  return new ValidationError(
    code,
    `Arquivo de backup inválido: ${detail}.`,
    path ? { path } : undefined,
  );
}

const fieldError = (path: string, problem: string) =>
  invalid('BACKUP_DATA_INVALID', `${path} ${problem}`, path);

// --- leitores de campo ---

type Parser<T> = (value: unknown, path: string) => T;
type JsonObject = { [key: string]: JsonValue };
type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const int =
  (min = 0, max = MAX_INT): Parser<number> =>
  (value, path) => {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
      throw fieldError(path, `precisa ser um número inteiro entre ${min} e ${max}`);
    }
    return value;
  };

const id = int(1);

const bool: Parser<boolean> = (value, path) => {
  if (typeof value !== 'boolean') throw fieldError(path, 'precisa ser verdadeiro ou falso');
  return value;
};

const text =
  (max: number, min = 0): Parser<string> =>
  (value, path) => {
    if (typeof value !== 'string') throw fieldError(path, 'precisa ser um texto');
    if (value.includes(NUL)) throw fieldError(path, NUL_PROBLEM);
    if (value.length > max) throw fieldError(path, `passa de ${max} caracteres`);
    if (value.trim().length < min) throw fieldError(path, 'está vazio');
    return value;
  };

const day: Parser<string> = (value, path) => {
  if (typeof value !== 'string' || !isValidDate(value)) {
    throw fieldError(path, 'precisa ser uma data válida (AAAA-MM-DD)');
  }
  return value;
};

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;

const instant: Parser<Date> = (value, path) => {
  const date = typeof value === 'string' && ISO_INSTANT.test(value) ? new Date(value) : null;
  if (!date || !Number.isFinite(date.getTime())) {
    throw fieldError(path, 'precisa ser data e hora válidas');
  }
  return date;
};

const oneOf =
  <T extends string | number>(values: readonly T[]): Parser<T> =>
  (value, path) => {
    if (!values.includes(value as T)) {
      throw fieldError(path, `precisa ser um destes valores: ${values.join(', ')}`);
    }
    return value as T;
  };

const nullable =
  <T>(parser: Parser<T>): Parser<T | null> =>
  (value, path) =>
    value === null ? null : parser(value, path);

const list =
  <T>(item: Parser<T>, max: number): Parser<T[]> =>
  (value, path) => {
    if (!Array.isArray(value)) throw fieldError(path, 'precisa ser uma lista');
    if (value.length > max) throw fieldError(path, `passa de ${max} itens`);
    return value.map((v, i) => item(v, `${path}[${i}]`));
  };

/** O Postgres não grava o caractere nulo (U+0000) em texto nem em JSON. */
const NUL = '\u0000';
const NUL_PROBLEM = 'tem um caractere nulo (\\u0000), que não pode ser gravado';

/** Caminho do primeiro texto (valor ou chave) com caractere nulo dentro de um JSON. */
function nulPath(value: unknown, path: string): string | null {
  if (typeof value === 'string') return value.includes(NUL) ? path : null;
  if (Array.isArray(value)) {
    for (const [i, item] of value.entries()) {
      const found = nulPath(item, `${path}[${i}]`);
      if (found) return found;
    }
    return null;
  }
  if (isObject(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (key.includes(NUL)) return path;
      const found = nulPath(item, `${path}.${key}`);
      if (found) return found;
    }
  }
  return null;
}

const jsonObject: Parser<JsonObject> = (value, path) => {
  if (!isObject(value)) throw fieldError(path, 'precisa ser um objeto');
  const nul = nulPath(value, path);
  if (nul) throw fieldError(nul, NUL_PROBLEM);
  return value as JsonObject;
};

type Shape = Record<string, Parser<unknown>>;

/** Objeto em que todo campo é opcional, mas nenhum fora da lista e cada um no tipo certo. */
function partialRecord(shape: Shape): Parser<JsonObject> {
  return (value, path) => {
    if (!isObject(value)) throw fieldError(path, 'precisa ser um objeto');
    for (const [key, item] of Object.entries(value)) {
      const parser = shape[key];
      if (!parser) throw fieldError(`${path}.${key}`, 'não faz parte do backup');
      parser(item, `${path}.${key}`);
    }
    return value as JsonObject;
  };
}
type RowOf<S extends Shape> = { [K in keyof S]: S[K] extends Parser<infer T> ? T : never };

/** Objeto com exatamente estes campos (nem faltando, nem sobrando). */
function record<S extends Shape>(shape: S): Parser<RowOf<S>> {
  return (value, path) => {
    if (!isObject(value)) throw fieldError(path, 'precisa ser um objeto');
    const extra = Object.keys(value).find((key) => !(key in shape));
    if (extra !== undefined) throw fieldError(`${path}.${extra}`, 'não faz parte do backup');
    const row: Record<string, unknown> = {};
    for (const [key, parser] of Object.entries(shape)) {
      if (!(key in value)) throw fieldError(`${path}.${key}`, 'está faltando');
      row[key] = parser(value[key], `${path}.${key}`);
    }
    return row as RowOf<S>;
  };
}

/** Tabela: lista de registros, com o limite de quantidade conferido antes de ler os itens. */
function table<S extends Shape>(shape: S): Parser<Array<RowOf<S>>> {
  const row = record(shape);
  return (value, path) => {
    if (!Array.isArray(value)) throw fieldError(path, 'precisa ser uma lista');
    if (value.length > BACKUP_MAX_ROWS) {
      throw invalid('BACKUP_TOO_LARGE', `${path} passa de ${MAX_ROWS_TEXT} registros`, path);
    }
    return value.map((item, i) => row(item, `${path}[${i}]`));
  };
}

// --- tabelas ---

const ATTRIBUTES = ['auto', 'STR', 'INT', 'FE', 'none'] as const;
const EARNED_ATTRIBUTES = ['STR', 'INT', 'FE', 'none'] as const;
const minutes = int(0, 100_000);

const playerShape = {
  name: text(38, 1),
  onboarded: bool,
  since: day,
  lastDay: nullable(day),
  highestLevel: int(1),
  highestRank: int(0, 7),
  syncedLevel: int(1),
  syncedRank: int(0, 7),
  equippedTitle: nullable(int(0, ACHIEVEMENTS.length - 1)),
  frame: oneOf([0, ...FRAME_ACHIEVEMENTS]),
  nameEffect: bool,
  focusMode: int(0, 4),
  focusMin: int(1, 1440),
  shortBreakMin: int(1, 1440),
  longBreakMin: int(1, 1440),
  longBreakEvery: int(1, 1440),
  focusCycle: int(0),
  focusCycleDay: nullable(day),
  availableMin: int(0, 1440),
  dailyGoalMin: int(0, 1440),
  restDays: list(int(0, 6), 7),
  weekStart: int(0, 6),
  soundOn: bool,
  volume: int(0, 100),
  soundPrefs: jsonObject,
  reducedMotion: bool,
  background: int(0, 2),
  lastBackupAt: nullable(instant),
  createdAt: instant,
};

const categoryShape = {
  id,
  name: text(40, 1),
  color: text(7, 1),
  icon: text(20, 1),
  archived: bool,
  position: int(-MAX_INT),
  createdAt: instant,
};

const dictionaryShape = {
  id,
  name: text(40, 1),
  archived: bool,
  position: int(-MAX_INT),
  createdAt: instant,
};

const seriesShape = {
  id,
  frequency: oneOf(['daily', 'workdays', 'weekly', 'days'] as const),
  weekdays: list(int(0, 6), 7),
  first: day,
  until: nullable(day),
  skip: list(day, 10_000),
  title: text(200, 1),
  description: text(2000),
  reference: text(500),
  estimateMin: nullable(minutes),
  categoryId: nullable(id),
  typeId: nullable(id),
  priority: bool,
  delivery: bool,
  attribute: oneOf(ATTRIBUTES),
  createdAt: instant,
};

const questShape = {
  id,
  title: text(200, 1),
  description: text(2000),
  reference: text(500),
  date: nullable(day),
  estimateMin: nullable(minutes),
  categoryId: nullable(id),
  typeId: nullable(id),
  priority: bool,
  delivery: bool,
  attribute: oneOf(ATTRIBUTES),
  earnedAttribute: nullable(oneOf(EARNED_ATTRIBUTES)),
  doneOn: nullable(day),
  doneAt: nullable(instant),
  cancelled: bool,
  removedAt: nullable(instant),
  xpBase: nullable(int(0)),
  position: int(-MAX_INT),
  createdOn: day,
  seriesId: nullable(id),
  occasion: nullable(day),
  createdAt: instant,
};

const questMoveShape = {
  id,
  questId: id,
  from: nullable(day),
  to: nullable(day),
  on: day,
  estimateMin: nullable(minutes),
  priority: bool,
  reasonId: nullable(id),
  note: text(2000),
  kind: oneOf(['reschedule', 'completion'] as const),
  createdAt: instant,
};

const dayPlanShape = {
  day,
  priorityIds: list(id, 100),
  rest: bool,
  dailyGoalMin: int(0, 1440),
  availableMin: int(0, 1440),
  lockedAt: instant,
};

const seconds = int(0);

const focusSessionShape = {
  id,
  questId: nullable(id),
  day,
  startedAt: instant,
  endedAt: instant,
  plannedSec: seconds,
  effectiveSec: seconds,
  pausedSec: seconds,
  pauses: int(0),
  manual: bool,
  interrupted: bool,
  note: text(2000),
  categoryId: nullable(id),
  typeId: nullable(id),
  createdAt: instant,
};

const activeRunShape = {
  questId: id,
  day,
  mode: int(0, 4),
  isBreak: bool,
  limitSec: seconds,
  startedAt: instant,
  resumedAt: nullable(instant),
  spentMs: int(0),
  pausedMs: int(0),
  pauses: int(0),
  pausedAt: nullable(instant),
  offsetSec: seconds,
  checkpointAt: instant,
  createdAt: instant,
};

const dailyReviewShape = {
  day,
  rating: nullable(int(1, 5)),
  wentWell: text(2000),
  hindered: text(2000),
  changeTomorrow: text(2000),
  closedAt: instant,
};

const reviewItemShape = {
  id,
  reviewDay: day,
  questId: id,
  action: oneOf(['keep', 'tomorrow', 'date', 'undated', 'cancel'] as const),
  targetDay: nullable(day),
  reasonId: nullable(id),
  note: text(2000),
  createdAt: instant,
};

const weeklyGoalShape = {
  id,
  categoryId: id,
  minutes: int(30, 10_080),
  startWeek: day,
  repeat: bool,
  endWeek: nullable(day),
  createdAt: instant,
};

const achievementShape = {
  index: int(0, ACHIEVEMENTS.length - 1),
  unlockedOn: day,
  unlockedAt: instant,
};

/** `ProgressEventPayload` (modules/progress/achievement.mapper.ts). */
const eventPayload = partialRecord({
  index: int(0, ACHIEVEMENTS.length - 1),
  level: int(1),
  fromLevel: int(1),
  rank: int(0, 7),
  fromRank: int(0, 7),
  promotion: bool,
  xp: int(-MAX_INT),
  equipped: bool,
  unlockedOn: day,
});

const progressEventShape = {
  id,
  kind: oneOf([
    'level_up',
    'level_down',
    'rank_up',
    'rank_down',
    'achievement',
    'secret',
    'revoked',
    'title',
  ] as const),
  payload: eventPayload,
  day,
  seen: bool,
  createdAt: instant,
};

const dataShape = {
  player: record(playerShape),
  categories: table(categoryShape),
  activityTypes: table(dictionaryShape),
  impedimentReasons: table(dictionaryShape),
  series: table(seriesShape),
  quests: table(questShape),
  questMoves: table(questMoveShape),
  dayPlans: table(dayPlanShape),
  focusSessions: table(focusSessionShape),
  activeRun: nullable(record(activeRunShape)),
  dailyReviews: table(dailyReviewShape),
  reviewItems: table(reviewItemShape),
  weeklyGoals: table(weeklyGoalShape),
  achievements: table(achievementShape),
  progressEvents: table(progressEventShape),
};

/** Todas as tabelas do jogador, já convertidas (instantes como `Date`). */
export type BackupData = RowOf<typeof dataShape>;
export type BackupPlayer = BackupData['player'];
export type BackupQuest = BackupData['quests'][number];

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: typeof BACKUP_VERSION;
  exportedAt: Date;
  data: BackupData;
}

const readData = record(dataShape);

// --- leitura ---

/** Valida o arquivo inteiro e devolve os dados prontos para gravar. Não altera nada. */
export function parseBackup(raw: unknown): BackupFile {
  if (!isObject(raw) || (!('version' in raw) && raw.app !== BACKUP_APP)) {
    throw invalid('BACKUP_FORMAT_INVALID', 'não é um backup do Aether System');
  }
  // A versão vem primeiro: um arquivo de outra versão tem outra estrutura.
  if (raw.version !== BACKUP_VERSION) {
    throw invalid('BACKUP_VERSION_UNSUPPORTED', 'versão não suportada');
  }
  if (raw.app !== BACKUP_APP || !('data' in raw)) {
    throw invalid('BACKUP_FORMAT_INVALID', 'não é um backup do Aether System');
  }
  const extra = Object.keys(raw).find((k) => !['app', 'version', 'exportedAt', 'data'].includes(k));
  if (extra !== undefined) throw fieldError(extra, 'não faz parte do backup');
  const exportedAt = instant(raw.exportedAt, 'exportedAt');
  const data = readData(raw.data, 'data');
  checkIntegrity(data);
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt, data };
}

// --- vínculos e unicidade ---

function uniqueKeys<T>(rows: readonly T[], key: (row: T) => string | number, what: string) {
  const seen = new Set<string | number>();
  for (const row of rows) {
    const k = key(row);
    if (seen.has(k)) throw invalid('BACKUP_DUPLICATE_ID', `${what} ${k} aparece mais de uma vez`);
    seen.add(k);
  }
  return seen;
}

function reference(
  known: ReadonlySet<string | number>,
  target: string | number | null,
  owner: string,
  what: string,
): void {
  if (target !== null && !known.has(target)) {
    throw invalid(
      'BACKUP_REFERENCE_INVALID',
      `${owner} aponta para ${what} ${target}, que não está no arquivo`,
    );
  }
}

function checkIntegrity(d: BackupData): void {
  const categories = uniqueKeys(d.categories, (r) => r.id, 'a categoria');
  const types = uniqueKeys(d.activityTypes, (r) => r.id, 'o tipo de atividade');
  const reasons = uniqueKeys(d.impedimentReasons, (r) => r.id, 'o motivo');
  const series = uniqueKeys(d.series, (r) => r.id, 'a série');
  const quests = uniqueKeys(d.quests, (r) => r.id, 'a quest');
  uniqueKeys(d.questMoves, (r) => r.id, 'o movimento');
  uniqueKeys(d.dayPlans, (r) => r.day, 'o plano do dia');
  uniqueKeys(d.focusSessions, (r) => r.id, 'a sessão de foco');
  const reviews = uniqueKeys(d.dailyReviews, (r) => r.day, 'a revisão do dia');
  uniqueKeys(d.reviewItems, (r) => r.id, 'o item de revisão');
  uniqueKeys(d.reviewItems, (r) => `${r.reviewDay}/${r.questId}`, 'a pendência');
  uniqueKeys(d.weeklyGoals, (r) => r.id, 'a meta');
  const achievements = uniqueKeys(d.achievements, (r) => r.index, 'a conquista');
  uniqueKeys(d.progressEvents, (r) => r.id, 'o evento');
  uniqueKeys(
    d.quests.filter((q) => q.seriesId !== null && q.occasion !== null),
    (q) => `${q.seriesId}/${q.occasion}`,
    'a ocorrência',
  );

  for (const s of d.series) {
    reference(categories, s.categoryId, `A série ${s.id}`, 'a categoria');
    reference(types, s.typeId, `A série ${s.id}`, 'o tipo de atividade');
  }
  for (const q of d.quests) {
    reference(categories, q.categoryId, `A quest ${q.id}`, 'a categoria');
    reference(types, q.typeId, `A quest ${q.id}`, 'o tipo de atividade');
    reference(series, q.seriesId, `A quest ${q.id}`, 'a série');
  }
  for (const m of d.questMoves) {
    reference(quests, m.questId, `O movimento ${m.id}`, 'a quest');
    reference(reasons, m.reasonId, `O movimento ${m.id}`, 'o motivo');
  }
  for (const p of d.dayPlans) {
    for (const questId of p.priorityIds) {
      reference(quests, questId, `O plano do dia ${p.day}`, 'a quest');
    }
  }
  // B19: sessão com quest que não está no arquivo é recusada (sem quest = `questId` nulo).
  for (const s of d.focusSessions) {
    reference(quests, s.questId, `A sessão de foco ${s.id}`, 'a quest');
  }
  if (d.activeRun) reference(quests, d.activeRun.questId, 'A sessão em curso', 'a quest');
  for (const item of d.reviewItems) {
    reference(reviews, item.reviewDay, `O item de revisão ${item.id}`, 'a revisão do dia');
    reference(quests, item.questId, `O item de revisão ${item.id}`, 'a quest');
    reference(reasons, item.reasonId, `O item de revisão ${item.id}`, 'o motivo');
  }
  for (const g of d.weeklyGoals) {
    reference(categories, g.categoryId, `A meta ${g.id}`, 'a categoria');
  }

  // Recompensas equipadas só com a conquista que as libera (D4).
  const p = d.player;
  if (p.equippedTitle !== null) {
    if (!achievements.has(p.equippedTitle) || ACHIEVEMENTS[p.equippedTitle].title === null) {
      throw fieldError('data.player.equippedTitle', 'é um título que não foi liberado');
    }
  }
  if (p.frame !== 0 && !achievements.has(p.frame)) {
    throw fieldError('data.player.frame', 'é uma moldura que não foi liberada');
  }
  if (p.nameEffect && !achievements.has(NAME_EFFECT_ACHIEVEMENT)) {
    throw fieldError('data.player.nameEffect', 'requer a conquista Aquele que Desafiou os Céus');
  }
}
