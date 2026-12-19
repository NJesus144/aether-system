import { ledger } from '@aether/domain';
import { parseBackup } from './backup-format.js';
import { factsOf, summarize } from './backup-summary.js';
import { rawBackup } from './backup.testkit-spec.js';

const TODAY = '2026-12-11';

describe('summarize', () => {
  it('counts the live quests, the sessions and derives XP, level and Rank from the facts', () => {
    const file = parseBackup(rawBackup());
    const summary = summarize(file, TODAY);
    const stats = ledger(factsOf(file.data), { today: TODAY, weekStart: 1 });
    expect(summary).toMatchObject({
      name: 'Caio',
      quests: 2,
      sessions: 2,
      xp: expect.any(Number),
      level: stats.level,
      exportedAt: file.exportedAt,
    });
    expect(summary.xp).toBeGreaterThanOrEqual(stats.totalXp);
    expect(summary.xp).toBeGreaterThan(0);
    expect(summary.rank).toBe('E');
  });

  it('builds the quest facts like the API does (type position, moves, removed left out)', () => {
    const facts = factsOf(parseBackup(rawBackup()).data);
    expect(facts.quests.map((q) => q.id)).toEqual([1, 2]);
    expect(facts.quests[0]).toMatchObject({
      doneOn: '2026-12-10',
      base: 20,
      typeIndex: 1,
      moves: [{ from: '2026-12-10', to: '2026-12-10', kind: 'completion' }],
    });
    expect(facts.reviews).toEqual(['2026-12-10']);
    expect(facts.sessions).toHaveLength(2);
  });

  it('counts the achievements the restore will keep (D4: reconciled on the day)', () => {
    const raw = rawBackup();
    // Aprendiz da Guilda (10 quests) sem a condição e não permanente: é revogada na reconciliação.
    raw.data.achievements = [
      { index: 1, unlockedOn: '2026-12-10', unlockedAt: '2026-12-10T13:00:00.000Z' },
    ];
    const summary = summarize(parseBackup(raw), TODAY);
    const kept = summarize(parseBackup(rawBackup()), TODAY).achievements;
    expect(summary.achievements).toBe(kept);
  });
});
