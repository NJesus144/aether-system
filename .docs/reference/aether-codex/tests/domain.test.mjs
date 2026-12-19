import test from 'node:test';
import assert from 'node:assert/strict';
import { createDomain } from '@aether/domain';
const today = '2026-12-18';
function sample() {
  const db = createDomain(null, today).newPlayer();
  const d = createDomain(db, today);
  return { db, ...d };
}
test('Primeiro acesso, 36 conquistas, 15 títulos e faixas de XP', () => {
  const d = sample();
  assert.equal(d.ledger().rank, 0);
  assert.equal(d.ledger().total, 0);
  assert.equal(d.badges.length, 36);
  assert.equal(d.badges.filter((b) => b[4] !== '—').length, 15);
  assert.deepEqual(
    [0, 15, 16, 30, 31, 60, 61, 90, 91, 120, 121].map(d.xpBase),
    [20, 10, 20, 20, 40, 40, 60, 60, 80, 80, 100],
  );
});
test('XP congelado no início, prioridade, entrega e reversão condicional', () => {
  const d = sample(),
    q = d.make('Projeto', today, 2, 2, 30, true, true);
  d.record(q, today, 60);
  q.est = 120;
  q.done = today;
  assert.equal(d.ledger().total, 90);
  d.db.won[0] = today;
  q.done = '';
  assert.equal(d.ledger().total, 25);
  q.done = today;
  assert.equal(d.ledger().total, 115);
  assert.equal(d.ledger().total, 115);
});
test('Agenda original, três prioridades, transferência e remoção da data', () => {
  const d = sample(),
    q = d.make('Estudar', today, 0, 0, 10, true);
  for (let i = 0; i < 2; i++) d.make('Extra', today, -1, 5, 0, true);
  assert.equal(d.priorityOK(null, today), false);
  d.record(q, today, 600);
  d.move(q, '', 'Cansaço');
  assert.equal(q.p, false);
  assert.equal(d.timeOf(q), 600);
  assert.equal(d.original(today).length, 3);
  assert.equal(d.full(today), false);
  assert.equal(q.moves[0].p, true);
});
test('Meta semanal uma vez por categoria, sem XP por minuto', () => {
  const d = sample(),
    q = d.make('Exercícios', today, 0);
  d.db.goals = [{ cat: 0, hours: 1, repeat: true, start: d.week(today) }];
  d.record(q, today, 3599);
  assert.equal(d.ledger().total, 0);
  d.record(q, today, 1, { start: 50000, manual: true });
  assert.equal(d.ledger().total, 50);
  d.record(q, today, 3600, { start: 54000 });
  assert.equal(d.ledger().total, 50);
});
test('Uma ocorrência por dia, incluindo dias em que o aplicativo ficou fechado', () => {
  const d = sample(),
    start = d.add(today, -4);
  d.db.lastDay = start;
  d.db.series = [
    {
      first: start,
      freq: 'work',
      id: ++d.db.seq,
      template: { name: 'Estudar', type: 0, cat: 1, p: true },
      days: [],
      skip: [],
    },
  ];
  d.catchUp();
  d.catchUp();
  d.ensure(today);
  d.ensure(d.add(today, 1));
  assert.equal(d.db.tasks.length, 5);
  assert.equal(Object.keys(d.db.lock).length, 4);
});
test('Consistência de quatro dias em cinco e segredo após três adiamentos', () => {
  const d = sample(),
    start = d.week(d.add(today, -7));
  for (let i = 0; i < 5; i++) {
    const day = d.add(start, i),
      q = d.make('Estudo', day, 0, 0, 15, true);
    d.lock(day);
    if (i < 4) q.done = day;
  }
  assert.equal(d.ledger().counts[2], 1);
  const q = d.make('Pendência', start);
  for (let i = 1; i <= 3; i++) d.move(q, d.add(start, i));
  assert.equal(d.ledger().secrets[1], false);
  q.done = q.date;
  assert.equal(d.ledger().secrets[1], true);
});
test('Atributos e preferência explícita', () => {
  const d = sample();
  assert.deepEqual(
    ['Correr', 'Estudar AWS', 'Leitura bíblica', 'Academia', 'Revisar RAG'].map((name) =>
      d.attribute({ name }),
    ),
    ['STR', 'INT', 'FE', 'STR', 'INT'],
  );
  assert.equal(d.attribute({ name: 'Treino', attr: 'none' }), '');
  assert.equal(d.attribute({ name: 'Treino', attr: 'INT' }), 'INT');
});
test('Transição de rank preserva excedente e os marcos acumulados', () => {
  const d = sample();
  for (let i = 0; i < 36; i++) d.make('Tarefa', today, -1, 5, 130).done = today;
  d.db.won[0] = today;
  const s = d.ledger();
  assert.equal(s.total, 3625);
  assert.equal(s.lv, 10);
  assert.equal(d.ranks[s.rank], 'D');
});
