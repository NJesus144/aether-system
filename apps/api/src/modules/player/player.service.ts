import { Injectable } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import { ValidationError } from '../../common/errors/index.js';
import type { PlayerResponse } from './dto/player.response.js';
import type { UpdatePlayerDto } from './dto/update-player.dto.js';
import { TransactionService } from '../../database/transaction.service.js';
import { SeriesService } from '../series/series.service.js';
import { PlayerRepository } from './player.repository.js';

@Injectable()
export class PlayerService {
  constructor(
    private readonly players: PlayerRepository,
    private readonly clock: ClockService,
    private readonly series: SeriesService,
    private readonly transactions: TransactionService,
  ) {}

  async get(): Promise<PlayerResponse> {
    const today = this.clock.today();
    const player = await this.players.getOrCreate(today);
    if (player.lastDay === today) return { ...player, today };
    // Recuperação: gera os dias de `lastDay` até hoje; ocorrências antigas ficam no dia delas.
    const from = player.lastDay ?? today;
    await this.transactions.run(async (tx) => {
      await this.series.materializeRange(from, today, tx);
      await this.players.setLastDay(today, tx);
    });
    return { ...player, lastDay: today, today };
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
