import type { LedgerStats } from '@aether/domain';
import type { PlayerResponse } from '../player/dto/player.response.js';
import type { PlayerService } from '../player/player.service.js';
import type { ProgressService } from '../progress/progress.service.js';
import type { QuestResponse } from '../quests/dto/quest.response.js';
import type { QuestsService } from '../quests/quests.service.js';
import { ProfileService } from './profile.service.js';

const TODAY = '2026-05-20'; // quarta-feira

function stats(
  partial: Partial<LedgerStats['counts']> = {},
  secrets = [false, false, false, false, false],
) {
  return {
    totalXp: 0,
    level: 1,
    levelXp: 0,
    rank: 0,
    xpByDay: {},
    counts: {
      quests: 0,
      focusSeconds: 0,
      consistentWeeks: 0,
      deliveries: 0,
      fullDays: 0,
      ...partial,
    },
    secrets,
    activeDays: [],
  } as unknown as LedgerStats;
}

function quest(partial: Partial<QuestResponse> & Pick<QuestResponse, 'id'>): QuestResponse {
  return {
    title: `Quest ${partial.id}`,
    priority: false,
    categoryName: null,
    attributeKey: 'INT',
    doneOn: TODAY,
    ...partial,
  } as QuestResponse;
}

describe('ProfileService', () => {
  let service: ProfileService;
  let progress: { progress: ReturnType<typeof vi.fn>; snapshot: ReturnType<typeof vi.fn> };
  let player: { get: ReturnType<typeof vi.fn> };
  let quests: { completed: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    progress = {
      progress: vi.fn().mockResolvedValue({
        totalXp: 0,
        level: 1,
        levelXp: 0,
        xpPerLevel: 400,
        xpToNextLevel: 400,
        rank: 0,
        rankName: 'E',
        rankClass: 'Desperto',
        nextRank: { name: 'D', level: 10 },
        attributes: { STR: 0, INT: 0, FE: 0 },
        achievements: [],
        next: [],
        recent: [],
      }),
      snapshot: vi.fn().mockResolvedValue({ stats: stats(), achievements: [] }),
    };
    player = {
      get: vi.fn().mockResolvedValue({
        name: 'Aether',
        since: '2026-05-01',
        equippedTitle: null,
        frame: 0,
        nameEffect: false,
        weekStart: 1,
        today: TODAY,
      } as Partial<PlayerResponse>),
    };
    quests = { completed: vi.fn().mockResolvedValue([]) };
    service = new ProfileService(
      progress as unknown as ProgressService,
      player as unknown as PlayerService,
      quests as unknown as QuestsService,
    );
  });

  describe('get', () => {
    it('starts empty for a new player: level 1, rank E, 0/36 achievements', async () => {
      expect(await service.get()).toMatchObject({
        level: 1,
        rankName: 'E',
        totalXp: 0,
        title: null,
        totals: { quests: 0, priorities: 0, activeDays: 0, achievements: 0, achievementsTotal: 36 },
        next: [],
        recent: [],
      });
    });

    it('uses the historical totals and counts only completed priority quests', async () => {
      progress.snapshot.mockResolvedValue({
        stats: {
          ...stats({ quests: 3, focusSeconds: 900, deliveries: 1, consistentWeeks: 2 }),
          activeDays: ['2026-05-18', '2026-05-19'],
        },
        achievements: [],
      });
      quests.completed.mockResolvedValue([
        quest({ id: 1, priority: true }),
        quest({ id: 2 }),
        quest({ id: 3, priority: true }),
      ]);
      expect((await service.get()).totals).toMatchObject({
        quests: 3,
        focusSeconds: 900,
        priorities: 2,
        deliveries: 1,
        activeDays: 2,
        consistentWeeks: 2,
      });
    });

    it('names the equipped title from the achievements already won', async () => {
      progress.progress.mockResolvedValue({
        ...(await progress.progress()),
        achievements: [{ index: 0, title: 'O Desperto' }],
      });
      player.get.mockResolvedValue({ ...(await player.get()), equippedTitle: 0 });
      expect(await service.get()).toMatchObject({ equippedTitle: 0, title: 'O Desperto' });
    });

    it('has no next rank at the maximum rank', async () => {
      progress.progress.mockResolvedValue({
        ...(await progress.progress()),
        rank: 7,
        rankName: 'SSS',
        nextRank: null,
      });
      expect(await service.get()).toMatchObject({ rankName: 'SSS', nextRank: null });
    });
  });

  describe('achievements', () => {
    it('lists the 7 groups with the catalog totals and masks unwon secrets', async () => {
      const result = await service.achievements();
      expect(result.total).toBe(36);
      expect(result.won).toBe(0);
      expect(result.groups.map((g) => g.total)).toEqual([6, 7, 6, 6, 4, 5, 2]);
      const secrets = result.groups[5].items;
      expect(secrets.every((i) => i.hidden && i.achievement === null)).toBe(true);
      expect(JSON.stringify(secrets)).not.toMatch(/name|requirement|story|rarity/);
      expect(result.groups[0].items.every((i) => !i.hidden && i.achievement)).toBe(true);
    });

    it('counts won achievements by group and shows a won secret by name', async () => {
      progress.snapshot.mockResolvedValue({
        stats: stats(),
        achievements: [
          { index: 0, unlockedOn: TODAY },
          { index: 29, unlockedOn: TODAY },
        ],
      });
      const result = await service.achievements();
      expect(result.won).toBe(2);
      expect(result.groups[0]).toMatchObject({ won: 1, total: 6 });
      expect(result.groups[0].items[0].achievement).toMatchObject({ index: 0, unlockedOn: TODAY });
      const first = result.groups[5].items[0];
      expect(first.hidden).toBe(false);
      expect(first.achievement?.secret).toBe(true);
    });
  });

  describe('attributes', () => {
    it('totals each attribute and charts the current week from the configured first day', async () => {
      quests.completed.mockResolvedValue([
        quest({ id: 3, attributeKey: 'STR', doneOn: TODAY }),
        quest({ id: 2, attributeKey: 'STR', doneOn: '2026-05-18' }),
        quest({ id: 1, attributeKey: 'INT', doneOn: '2026-05-10' }),
      ]);
      const result = await service.attributes();
      expect(result.weekStart).toBe('2026-05-18');
      const str = result.attributes.find((a) => a.key === 'STR')!;
      expect(str).toMatchObject({ points: 2, weekPoints: 2 });
      expect(str.daily.map((d) => d.points)).toEqual([1, 0, 1, 0, 0, 0, 0]);
      expect(str.daily.map((d) => d.future)).toEqual([false, false, false, true, true, true, true]);
      expect(result.attributes.find((a) => a.key === 'INT')).toMatchObject({
        points: 1,
        weekPoints: 0,
      });
      expect(result.attributes.find((a) => a.key === 'FE')).toMatchObject({ points: 0 });
    });

    it('lists only the 6 latest gains, ignoring quests without attribute', async () => {
      quests.completed.mockResolvedValue([
        quest({ id: 9, attributeKey: null }),
        ...Array.from({ length: 8 }, (_, i) => quest({ id: i + 1 })),
      ]);
      const { recent } = await service.attributes();
      expect(recent.map((g) => g.id)).toEqual([1, 2, 3, 4, 5, 6]);
    });
  });

  describe('attributeQuests', () => {
    it('returns only the quests that gave points of that attribute', async () => {
      quests.completed.mockResolvedValue([
        quest({ id: 1, attributeKey: 'STR', categoryName: 'Treino' }),
        quest({ id: 2, attributeKey: 'INT' }),
      ]);
      expect(await service.attributeQuests('STR')).toEqual([
        { id: 1, title: 'Quest 1', doneOn: TODAY, categoryName: 'Treino', attributeKey: 'STR' },
      ]);
    });

    it('rejects an unknown attribute', async () => {
      await expect(service.attributeQuests('XYZ')).rejects.toMatchObject({
        code: 'PROFILE_ATTRIBUTE_INVALID',
      });
    });
  });
});
