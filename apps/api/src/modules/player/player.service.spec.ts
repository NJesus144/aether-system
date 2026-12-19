import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import { PlayerService } from './player.service.js';
import type { PlayerRepository } from './player.repository.js';

describe('PlayerService', () => {
  let service: PlayerService;
  let repo: Mocked<PlayerRepository>;

  beforeEach(() => {
    repo = {
      getOrCreate: vi.fn().mockResolvedValue({ name: 'Jogador', onboarded: false }),
      update: vi.fn().mockResolvedValue({ name: 'Ana', onboarded: true }),
      raiseHighest: vi.fn(),
    } as unknown as Mocked<PlayerRepository>;
    service = new PlayerService(repo, { today: () => '2026-12-18' } as ClockService);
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
});
