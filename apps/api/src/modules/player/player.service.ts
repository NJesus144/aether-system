import { Injectable } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import { ValidationError } from '../../common/errors/index.js';
import type { PlayerResponse } from './dto/player.response.js';
import type { UpdatePlayerDto } from './dto/update-player.dto.js';
import { PlayerRepository } from './player.repository.js';

@Injectable()
export class PlayerService {
  constructor(
    private readonly players: PlayerRepository,
    private readonly clock: ClockService,
  ) {}

  async get(): Promise<PlayerResponse> {
    const today = this.clock.today();
    const player = await this.players.getOrCreate(today);
    return { ...player, today };
  }

  async update(dto: UpdatePlayerDto): Promise<PlayerResponse> {
    const today = this.clock.today();
    await this.players.getOrCreate(today);
    const name = dto.name?.trim();
    if (dto.name !== undefined && !name) throw new ValidationError('PLAYER_NAME_REQUIRED');
    const player = await this.players.update({
      ...(name !== undefined && { name }),
      ...(dto.onboarded !== undefined && { onboarded: dto.onboarded }),
    });
    return { ...player, today };
  }

  /** Registra o maior nível e Rank já alcançados (D5). */
  raiseHighest(level: number, rank: number): Promise<void> {
    return this.players.raiseHighest(level, rank);
  }
}
