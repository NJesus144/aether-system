import test from 'node:test';
import assert from 'node:assert/strict';
import { createDomain } from '@aether/domain';
import { PlayerStore } from '../apps/api/dist/store.js';
import { change, backup, parse, inspect } from '../apps/api/dist/schema.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const day = '2026-12-18';
function make() {
  const db = createDomain(null, day).newPlayer(),
    d = createDomain(db, day);
  d.catchUp();
  db.cfg.sound = true;
  db.cfg.effects = { off: [19, 21], picks: { 1: 2, 3: 4 } };
  const q = d.make('Devocional', day, 8, 3, 15, true);
  d.record(q, day, 300);
  q.done = day;
  q.earned = 'FE';
  db.won[0] = day;
  db.title = 0;
  db.log = [{ kind: 'badge', d: day, i: 0 }];
  db.reviews[day] = { good: 'Estudo', hard: '', next: '', blocks: [], rating: '4' };
  return { db, checkpoint: Date.now(), mode: 0, cycle: 0, run: null };
}
test('Gravação, leitura após reinício, conflito de revisão e restauração', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'aether-'));
  process.env.AETHER_DB = join(dir, 'test.sqlite');
  let store = new PlayerStore();
  t.after(() => {
    store.onModuleDestroy();
    rmSync(dir, { recursive: true, force: true });
  });
  const data = parse(change, { revision: 0, state: make() });
  assert.equal(store.read().state, null);
  const r = store.save(data.revision, data.state);
  assert.equal(r.revision, 1);
  assert.equal(r.summary.xp, 85);
  store.onModuleDestroy();
  store = new PlayerStore();
  assert.deepEqual(store.read().state, data.state);
  assert.throws(
    () => store.save(0, data.state),
    (e) => e.status === 409,
  );
  const bak = parse(backup, { version: 1, state: data.state });
  assert.equal(inspect(bak.state).sessions, 1);
  data.state.db.name = 'Outra versão';
  store.save(1, data.state);
  assert.equal(store.read().state.db.name, 'Outra versão');
  store.save(2, bak.state, true);
  assert.equal(store.read().state.db.name, 'Jogador');
});
test('Rejeita backup incompatível, título bloqueado, sessões sobrepostas e órfãs', () => {
  const x = make();
  assert.throws(() => parse(backup, { version: 2, state: x }));
  x.db.title = 3;
  assert.throws(() => inspect(x));
  x.db.title = 0;
  x.db.time.push({ ...x.db.time[0], uid: ++x.db.seq });
  assert.throws(() => inspect(x));
  x.db.time.pop();
  x.db.time[0].id = 99;
  assert.throws(() => inspect(x));
});
test('Aceita a sessão pausada e configuração de áudio sem permitir cores arbitrárias', () => {
  const x = make(),
    q = x.db.tasks[0];
  q.done = '';
  x.run = {
    day,
    id: q.id,
    limit: 1500,
    break: false,
    begin: x.checkpoint,
    since: x.checkpoint,
    spent: 2000,
    pause: x.checkpoint,
    paused: 0,
    count: 1,
  };
  const b = parse(backup, { version: 1, state: x });
  assert.equal(inspect(b.state).xp, 35);
  x.db.cats[0].color = 'invalid';
  assert.throws(() => parse(backup, { version: 1, state: x }));
});
