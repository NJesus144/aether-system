import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { TransactionService } from '../../database/transaction.service.js';
import type { CatalogService } from '../catalog/catalog.service.js';
import type { FocusSessionsService } from '../focus/focus-sessions.service.js';
import type { PlayerService } from '../player/player.service.js';
import { GoalsService } from './goals.service.js';
import type { GoalRow, GoalsRepository } from './goals.repository.js';

// 2026-12-18 é sexta; com a semana começando na segunda, a semana atual é 2026-12-14.
const TODAY = '2026-12-18';
const WEEK = '2026-12-14';
const LAST_WEEK = '2026-12-07';
const NEXT_WEEK = '2026-12-21';

function row(patch: Partial<GoalRow> = {}): GoalRow {
  return {
    id: 1,
    categoryId: 3,
    minutes: 60,
    startWeek: LAST_WEEK,
    repeat: true,
    endWeek: null,
    createdAt: new Date(),
    category: { name: 'AWS', color: '#f5be68', icon: 'cloud' },
    ...patch,
  };
}

describe('GoalsService', () => {
  let service: GoalsService;
  let repo: Mocked<GoalsRepository>;
  let catalog: Mocked<CatalogService>;
  let sessions: Mocked<FocusSessionsService>;

  beforeEach(() => {
    repo = {
      list: vi.fn().mockResolvedValue([row()]),
      findById: vi.fn().mockResolvedValue(row()),
      create: vi.fn().mockImplementation((data) => Promise.resolve(row({ id: 2, ...data }))),
      setEnd: vi.fn(),
    } as unknown as Mocked<GoalsRepository>;
    catalog = {
      categoryStatus: vi.fn().mockResolvedValue('active'),
    } as unknown as Mocked<CatalogService>;
    sessions = {
      facts: vi.fn().mockResolvedValue([]),
    } as unknown as Mocked<FocusSessionsService>;
    const player = { get: vi.fn().mockResolvedValue({ weekStart: 1 }) } as unknown as PlayerService;
    service = new GoalsService(
      repo,
      catalog,
      sessions,
      player,
      { run: vi.fn((fn) => fn({})) } as unknown as TransactionService,
      { today: () => TODAY } as ClockService,
    );
  });

  describe('list', () => {
    it('regra 3: shows the time and the percentage of the week, and the status', async () => {
      sessions.facts.mockResolvedValue([
        { day: '2026-12-15', seconds: 1800, category: 3 },
        { day: '2026-12-08', seconds: 3600, category: 3 },
        { day: '2026-12-16', seconds: 999, category: 4 },
      ]);
      const [goal] = await service.list();
      expect(goal).toMatchObject({
        status: 'active',
        week: WEEK,
        seconds: 1800,
        percent: 50,
        met: false,
        activeInWeek: true,
      });
      const [past] = await service.list('2026-12-10');
      expect(past).toMatchObject({ week: LAST_WEEK, seconds: 3600, percent: 100, met: true });
    });

    it('regra 3: tells scheduled and inactive goals apart, and hides the ones that never ran', async () => {
      repo.list.mockResolvedValue([
        row({ id: 1, startWeek: NEXT_WEEK }),
        row({ id: 2, startWeek: LAST_WEEK, endWeek: WEEK }),
        row({ id: 3, startWeek: WEEK, endWeek: WEEK }),
      ]);
      const list = await service.list();
      expect(list.map((g) => [g.id, g.status])).toEqual([
        [1, 'scheduled'],
        [2, 'inactive'],
      ]);
    });

    it('rejects an invalid week', async () => {
      await expect(service.list('nope')).rejects.toMatchObject({ code: 'GOAL_WEEK_INVALID' });
    });
  });

  describe('create', () => {
    const dto = { categoryId: 3, minutes: 60, week: TODAY, repeat: true };

    it('regra 3: aligns the start to the first day of the week', async () => {
      repo.list.mockResolvedValue([]);
      await service.create(dto);
      expect(repo.create).toHaveBeenCalledWith({
        categoryId: 3,
        minutes: 60,
        startWeek: WEEK,
        repeat: true,
      });
    });

    it('rejects a past week', async () => {
      await expect(service.create({ ...dto, week: '2026-12-10' })).rejects.toMatchObject({
        code: 'GOAL_WEEK_PAST',
      });
    });

    it('rejects an unknown and an archived category', async () => {
      catalog.categoryStatus.mockResolvedValue('missing');
      await expect(service.create(dto)).rejects.toMatchObject({ code: 'GOAL_CATEGORY_NOT_FOUND' });
      catalog.categoryStatus.mockResolvedValue('archived');
      await expect(service.create(dto)).rejects.toMatchObject({ code: 'GOAL_CATEGORY_ARCHIVED' });
    });

    it('rejects a goal that overlaps another of the same category', async () => {
      await expect(service.create(dto)).rejects.toMatchObject({ code: 'GOAL_OVERLAP' });
      expect(repo.create).not.toHaveBeenCalled();
    });

    it('accepts a goal for another category and after a finished one', async () => {
      repo.list.mockResolvedValue([row({ categoryId: 4 }), row({ id: 5, endWeek: WEEK })]);
      await service.create(dto);
      expect(repo.create).toHaveBeenCalled();
    });
  });

  describe('update (regra 4)', () => {
    it('ends the old goal this week and creates the new version from this week', async () => {
      const result = await service.update(1, { minutes: 120, repeat: true });
      expect(repo.setEnd).toHaveBeenCalledWith(1, WEEK, {});
      expect(repo.create).toHaveBeenCalledWith(
        { categoryId: 3, minutes: 120, startWeek: WEEK, repeat: true },
        {},
      );
      expect(result).toMatchObject({ id: 2, minutes: 120 });
    });

    it('a goal that has not started yet keeps its start and the old row dies', async () => {
      repo.findById.mockResolvedValue(row({ startWeek: NEXT_WEEK }));
      await service.update(1, { minutes: 90, repeat: true });
      expect(repo.setEnd).toHaveBeenCalledWith(1, NEXT_WEEK, {});
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ startWeek: NEXT_WEEK }),
        {},
      );
    });

    it('does not collide with itself, but does with another goal of the category', async () => {
      await service.update(1, { minutes: 90, repeat: true });
      repo.list.mockResolvedValue([row(), row({ id: 7 })]);
      await expect(service.update(1, { minutes: 90, repeat: true })).rejects.toMatchObject({
        code: 'GOAL_OVERLAP',
      });
    });

    it('refuses an inactive goal and an unknown one', async () => {
      repo.findById.mockResolvedValue(row({ endWeek: WEEK }));
      await expect(service.update(1, { minutes: 90, repeat: true })).rejects.toMatchObject({
        code: 'GOAL_INACTIVE',
      });
      repo.findById.mockResolvedValue(null);
      await expect(service.update(9, { minutes: 90, repeat: true })).rejects.toMatchObject({
        code: 'GOAL_NOT_FOUND',
      });
    });
  });

  describe('deactivate', () => {
    it('regra 4: stores the end week as the current week', async () => {
      repo.findById.mockResolvedValueOnce(row()).mockResolvedValueOnce(row({ endWeek: WEEK }));
      const result = await service.deactivate(1);
      expect(repo.setEnd).toHaveBeenCalledWith(1, WEEK);
      expect(result.status).toBe('inactive');
    });

    it('a scheduled goal ends in its own start week', async () => {
      repo.findById.mockResolvedValue(row({ startWeek: NEXT_WEEK }));
      await service.deactivate(1);
      expect(repo.setEnd).toHaveBeenCalledWith(1, NEXT_WEEK);
    });

    it('refuses a goal that is already inactive', async () => {
      repo.findById.mockResolvedValue(row({ endWeek: WEEK }));
      await expect(service.deactivate(1)).rejects.toMatchObject({ code: 'GOAL_INACTIVE' });
    });
  });

  describe('history (regra 4)', () => {
    it('evaluates each past week with the minutes of the version that ran then', async () => {
      const oldVersion = row({ id: 1, minutes: 60, startWeek: '2026-11-30', endWeek: WEEK });
      const newVersion = row({ id: 2, minutes: 120, startWeek: WEEK });
      repo.list.mockResolvedValue([oldVersion, newVersion]);
      repo.findById.mockResolvedValue(oldVersion);
      sessions.facts.mockResolvedValue([
        { day: '2026-12-02', seconds: 3600, category: 3 },
        { day: '2026-12-09', seconds: 1800, category: 3 },
        { day: '2026-12-15', seconds: 3600, category: 3 },
      ]);
      const history = await service.history(1);
      expect(history.weeks).toEqual([
        { week: LAST_WEEK, seconds: 1800, percent: 50, met: false },
        { week: '2026-11-30', seconds: 3600, percent: 100, met: true },
      ]);
      expect(history.hits).toBe(1);
      expect(history.versions.map((v) => [v.id, v.minutes, v.current])).toEqual([
        [1, 60, true],
        [2, 120, false],
      ]);
    });

    it('a one-week goal shows a single week', async () => {
      repo.findById.mockResolvedValue(row({ repeat: false }));
      expect((await service.history(1)).weeks).toHaveLength(1);
    });
  });

  it('regra 5: gives the ledger every version as facts (minutes, not rounded hours)', async () => {
    repo.list.mockResolvedValue([row({ minutes: 7 })]);
    expect(await service.facts()).toEqual([
      { category: 3, minutes: 7, startWeek: LAST_WEEK, repeat: true, endWeek: null },
    ]);
  });
});
