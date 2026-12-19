import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { createDomain } from '@aether/domain';

const int = (a = 0, b = Number.MAX_SAFE_INTEGER) => z.number().int().min(a).max(b);
const text = z.string().max(20000);
const name = text.trim().min(1);
const day = z.iso.date().regex(/^20/);
const optionalDay = z.union([day, z.literal('')]);
const days = z.array(int(0, 6)).max(7);
const id = int(1);
const cat = int(-1);
const flag = z.boolean();
const minutes = int(0, 1440);
const attribute = z.enum(['STR', 'FE', 'INT', '']);
const template = z.strictObject({
  name,
  desc: text,
  ref: text,
  cat,
  type: int(),
  est: minutes,
  p: flag,
  del: flag,
  attr: z.enum(['STR', 'INT', 'FE', 'none', 'auto']).optional(),
});
const move = z.strictObject({
  from: optionalDay,
  to: optionalDay,
  at: day,
  p: flag,
  est: minutes,
  reason: text,
  note: text,
});
const quest = template.extend({
  id,
  date: optionalDay,
  created: day,
  moves: z.array(move),
  done: optionalDay,
  cancel: flag,
  series: int(),
  order: id,
  occasion: day.optional(),
  removed: flag.optional(),
  base: z.literal([10, 20, 40, 60, 80, 100]).optional(),
  earned: attribute.optional(),
  finished: id.optional(),
});
const session = z.strictObject({
  uid: id,
  id,
  d: day,
  sec: int(1, 86400),
  cat,
  type: int(),
  start: int(0, 86399),
  planned: int(),
  pauses: int(),
  paused: int(0, 86400),
  manual: flag,
  early: flag,
  note: text.optional(),
});
const config = z.strictObject({
  mode: int(0, 4),
  focus: int(1, 1440),
  short: int(1, 1440),
  long: int(1, 1440),
  every: int(1, 1440),
  cap: minutes,
  daily: minutes,
  rest: days,
  start: int(0, 6),
  sound: flag,
  volume: int(0, 100),
  motion: int(0, 2),
  bg: int(0, 2),
  effects: z
    .strictObject({
      off: z.array(int(1, 22)).max(22),
      picks: z.strictObject({ '1': int(1, 2), '3': int(3, 4) }),
    })
    .optional(),
});
const block = z.strictObject({ id, action: int(0, 4), d: day, reason: text, note: text });
const review = z.strictObject({
  blocks: z.array(block),
  rating: z.string().regex(/^[1-5]?$/),
  good: text,
  hard: text,
  next: text,
});
const log = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('badge'), d: day, i: int(0, 35) }),
  z.strictObject({ kind: z.literal('level'), d: day, n: id }),
  z.strictObject({ kind: z.literal('rank'), d: day, r: int(1, 7), from: int(0, 6) }),
]);
const dbSchema = z.strictObject({
  seq: int(),
  name,
  onboarded: flag.optional(),
  title: int(0, 35).nullable(),
  frame: z.literal([0, 34, 35]),
  effect: flag,
  high: id,
  highRank: int(0, 7),
  lock: z.record(
    day,
    z.strictObject({ ids: z.array(id).max(3), rest: flag, goal: minutes, cap: minutes }),
  ),
  tasks: z.array(quest),
  time: z.array(session),
  goals: z.array(
    z.strictObject({
      cat: int(),
      hours: z.number().positive().max(168),
      start: day,
      end: day.optional(),
      repeat: flag,
    }),
  ),
  reviews: z.record(day, review),
  won: z.record(z.string().regex(/^(?:[0-9]|[12]\d|3[0-5])$/), day),
  log: z.array(log),
  series: z.array(
    z.strictObject({
      id,
      first: day,
      until: optionalDay,
      days,
      template,
      skip: z.array(day),
      freq: z.enum(['daily', 'work', 'week', 'days']),
    }),
  ),
  cats: z
    .array(
      z.strictObject({
        name,
        color: z.string().regex(/^#[\da-f]{6}$/i),
        icon: z.enum(['skill', 'book', 'cloud', 'heart', 'flag', 'code', 'star', 'bag', 'home', 'FE']),
        archived: flag.optional(),
      }),
    )
    .min(1),
  types: z.array(name).min(6),
  issues: z.array(name),
  cfg: config,
  since: day,
  lastBackup: z.iso.datetime().optional(),
  lastDay: day.optional(),
});
const run = z.strictObject({
  day,
  id,
  limit: int(),
  break: flag,
  since: id,
  begin: id,
  spent: int(),
  paused: int(),
  pause: int(),
  count: int(),
});
const state = z.strictObject({
  db: dbSchema,
  run: run.nullable(),
  mode: int(0, 4),
  cycle: int(),
  checkpoint: id,
});
export type State = z.infer<typeof state>;
export const backup = z.strictObject({ version: z.literal(1), state });
export const change = z.strictObject({ revision: int(), state });
export const restore = z.strictObject({ revision: int(), backup });
export function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success)
    throw new BadRequestException(
      'Dados inválidos em ' + (result.error.issues[0]?.path.join('.') || 'arquivo') + '.',
    );
  return result.data;
}
function requireValid(ok: unknown, message: string) {
  if (!ok) throw new BadRequestException(message);
}
export function inspect(s: State) {
  const db = s.db;
  const tasks = new Map(db.tasks.map((q) => [q.id, q]));
  const ids = [...tasks.keys(), ...db.series.map((a) => a.id), ...db.time.map((a) => a.uid)];
  requireValid(
    tasks.size === db.tasks.length && new Set(ids).size === ids.length && ids.every((k) => k <= db.seq),
    'Identificadores duplicados ou inválidos.',
  );
  const byDay = new Map<string, number>();
  const series = new Set(db.series.map((a) => a.id));
  const ref = (q: { cat: number; type: number }) => q.cat < db.cats.length && q.type < db.types.length;
  const occurrences = new Set<string>();
  for (const q of db.tasks) {
    requireValid(
      ref(q) && (!q.done || (!q.cancel && !q.removed)) && (!q.p || q.date),
      'Quest inconsistente.',
    );
    if (q.series) {
      const key = q.series + '-' + q.occasion;
      requireValid(series.has(q.series) && q.occasion && !occurrences.has(key), 'Ocorrência inválida.');
      occurrences.add(key);
    }
    if (q.p && !q.removed && !q.cancel) {
      const n = (byDay.get(q.date) || 0) + 1;
      requireValid(n <= 3, 'Mais de três prioridades no mesmo dia.');
      byDay.set(q.date, n);
    }
  }
  requireValid(
    db.series.every((a) => ref(a.template)) && db.goals.every((a) => a.cat < db.cats.length),
    'Categoria ou tipo inexistente.',
  );
  for (const plan of Object.values(db.lock))
    requireValid(
      plan.ids.every((k) => tasks.has(k)),
      'Prioridade sem quest.',
    );
  for (const review of Object.values(db.reviews))
    requireValid(
      review.blocks.every((b) => tasks.has(b.id)),
      'Impedimento sem quest.',
    );
  const end = new Map<string, number>();
  for (const a of db.time.toSorted((a, b) => a.start - b.start)) {
    const until = a.start + a.sec + a.paused;
    requireValid(
      tasks.has(a.id) && ref(a) && until <= 86400 && (end.get(a.d) || 0) <= a.start,
      'Registro de tempo inválido ou sobreposto.',
    );
    end.set(a.d, until);
  }
  if (s.run) {
    const q = tasks.get(s.run.id);
    requireValid(
      q && !q.done && !q.cancel && !q.removed && s.run.begin <= s.checkpoint,
      'Sessão ativa inválida.',
    );
  }
  const model = createDomain(db, db.lastDay ?? db.since);
  requireValid(
    (db.title === null || (db.won[db.title] && model.badges[db.title][4] !== '—')) &&
      (!db.frame || db.won[db.frame]) &&
      (!db.effect || db.won[35]),
    'Recompensa bloqueada.',
  );
  const stats = model.ledger();
  return {
    name: db.name,
    quests: db.tasks.filter((q) => !q.removed).length,
    sessions: db.time.length,
    achievements: Object.keys(db.won).length,
    xp: stats.total,
    level: stats.lv,
    rank: model.ranks[stats.rank],
  };
}
