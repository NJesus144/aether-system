import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { TransactionService } from '../../database/transaction.service.js';
import type { GoalsRealignService } from '../goals/goals-realign.service.js';
import type { SeriesService } from '../series/series.service.js';
import { PlayerService } from './player.service.js';
import type { PlayerRepository } from './player.repository.js';

describe('PlayerService', () => {
  let service: PlayerService;
  let repo: Mocked<PlayerRepository>;
  let series: Mocked<SeriesService>;
  let realign: Mocked<GoalsRealignService>;

  beforeEach(() => {
    repo = {
      getOrCreate: vi.fn().mockResolvedValue({
        name: 'Jogador',
        onboarded: false,
        lastDay: '2026-12-18',
        weekStart: 0,
      }),
      setLastDay: vi.fn(),
      update: vi.fn().mockResolvedValue({ name: 'Ana', onboarded: true }),
      getCycle: vi.fn(),
    } as unknown as Mocked<PlayerRepository>;
    series = { materializeRange: vi.fn() } as unknown as Mocked<SeriesService>;
    realign = { realign: vi.fn() } as unknown as Mocked<GoalsRealignService>;
    service = new PlayerService(
      repo,
      { today: () => '2026-12-18' } as ClockService,
      series,
      { run: vi.fn((fn) => fn({})) } as unknown as TransactionService,
      realign,
    );
  });

  it('returns the player with the app today', async () => {
    expect(await service.get()).toMatchObject({ name: 'Jogador', today: '2026-12-18' });
    expect(repo.getOrCreate).toHaveBeenCalledWith('2026-12-18');
  });

  it('trims the name and marks the first access as done', async () => {
    await service.update({ name: '  Ana  ', onboarded: true });
    expect(repo.update).toHaveBeenCalledWith({ name: 'Ana', onboarded: true });
  });

  it('rejects a blank name', async () => {
    await expect(service.update({ name: '   ' })).rejects.toMatchObject({
      code: 'PLAYER_NAME_REQUIRED',
    });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('updates only onboarded when the name is absent', async () => {
    await service.update({ onboarded: true });
    expect(repo.update).toHaveBeenCalledWith({ onboarded: true });
  });

  it('recovers the days since the last opening and moves lastDay to today', async () => {
    repo.getOrCreate.mockResolvedValue({ name: 'J', lastDay: '2026-12-15' } as never);
    const player = await service.get();
    expect(series.materializeRange).toHaveBeenCalledWith('2026-12-15', '2026-12-18', {});
    expect(repo.setLastDay).toHaveBeenCalledWith('2026-12-18', {});
    expect(player.lastDay).toBe('2026-12-18');
  });

  it('does not generate anything when the app was already opened today', async () => {
    await service.get();
    expect(series.materializeRange).not.toHaveBeenCalled();
    expect(repo.setLastDay).not.toHaveBeenCalled();
  });

  it('saves the focus preferences (rest days in order)', async () => {
    await service.update({ focusMode: 3, focusMin: 40, restDays: [6, 0], weekStart: 0 });
    expect(repo.update).toHaveBeenCalledWith({
      focusMode: 3,
      focusMin: 40,
      restDays: [0, 6],
      weekStart: 0,
    });
  });

  it('saves the visual preferences (motion and background)', async () => {
    await service.update({ reducedMotion: true, background: 2 });
    expect(repo.update).toHaveBeenCalledWith({ reducedMotion: true, background: 2 });
  });

  it('saves the sound preferences with defaults for the picks and the off list in order', async () => {
    await service.update({
      soundOn: true,
      volume: 0,
      soundPrefs: { off: [19, 5, 19], picks: { '1': 2 } },
    });
    expect(repo.update).toHaveBeenCalledWith({
      soundOn: true,
      volume: 0,
      soundPrefs: { off: [5, 19], picks: { '1': 2, '3': 3 } },
    });
  });

  it('answers the default sound preferences when none were saved', async () => {
    repo.getOrCreate.mockResolvedValue({ lastDay: '2026-12-18', soundPrefs: {} } as never);
    expect((await service.get()).soundPrefs).toEqual({ off: [], picks: { '1': 1, '3': 3 } });
  });

  it('regra 6: changing the first weekday realigns the goals in the same transaction', async () => {
    await service.update({ weekStart: 1 });
    expect(repo.update).toHaveBeenCalledWith({ weekStart: 1 }, {});
    expect(realign.realign).toHaveBeenCalledWith(1, {});
  });

  it('regra 6: keeping the first weekday leaves the goals alone', async () => {
    await service.update({ weekStart: 0, focusMin: 30 });
    expect(realign.realign).not.toHaveBeenCalled();
  });

  it('B11: the focus cycle resets on a new day', async () => {
    repo.getCycle.mockResolvedValue({ focusCycle: 3, focusCycleDay: '2026-12-17' });
    expect(await service.focusCycle('2026-12-18')).toBe(0);
    repo.getCycle.mockResolvedValue({ focusCycle: 3, focusCycleDay: '2026-12-18' });
    expect(await service.focusCycle('2026-12-18')).toBe(3);
  });
});
