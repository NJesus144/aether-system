import type { Mocked } from 'vitest';
import type { PlayerService } from '../player/player.service.js';
import type { DayPlansRepository } from './day-plans.repository.js';
import { DayPlansService } from './day-plans.service.js';

describe('DayPlansService', () => {
  let service: DayPlansService;
  let repo: Mocked<DayPlansRepository>;

  beforeEach(() => {
    repo = {
      find: vi.fn(),
      createIfMissing: vi.fn(async (data) => ({ ...data, lockedAt: new Date() })),
    } as unknown as Mocked<DayPlansRepository>;
    const player = {
      get: vi.fn().mockResolvedValue({ restDays: [0], dailyGoalMin: 90, availableMin: 360 }),
    } as unknown as PlayerService;
    service = new DayPlansService(repo, player);
  });

  it('D6: freezes priorities, rest, daily goal and available time at the first activity', async () => {
    repo.find.mockResolvedValue(null);
    // 2026-12-20 é domingo: dia de descanso.
    await service.lock('2026-12-20', [1, 2]);
    expect(repo.createIfMissing).toHaveBeenCalledWith(
      { day: '2026-12-20', priorityIds: [1, 2], rest: true, dailyGoalMin: 90, availableMin: 360 },
      undefined,
    );
  });

  it('D6: never overwrites a plan that is already fixed', async () => {
    const fixed = {
      day: '2026-12-18',
      priorityIds: [5],
      rest: false,
      dailyGoalMin: 0,
      availableMin: 0,
      lockedAt: new Date(),
    };
    repo.find.mockResolvedValue(fixed);
    expect(await service.lock('2026-12-18', [1, 2, 3])).toBe(fixed);
    expect(repo.createIfMissing).not.toHaveBeenCalled();
  });
});
