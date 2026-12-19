import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { ClockService } from '../../common/clock/clock.service.js';
import { ValidationError } from '../../common/errors/index.js';
import type { PlayerResponse } from './dto/player.response.js';
import type { SoundPrefsDto } from './dto/sound-prefs.dto.js';
import type { UpdatePlayerDto } from './dto/update-player.dto.js';
import { TransactionService } from '../../database/transaction.service.js';
import { GoalsRealignService } from '../goals/goals-realign.service.js';
import { SeriesService } from '../series/series.service.js';
import { PlayerRepository, type PlayerProgressState } from './player.repository.js';

export type { PlayerProgressState };

/** Campos do jogador que o progresso altera. */
export type PlayerProgressPatch = Partial<
  Pick<
    PlayerProgressState,
    | 'highestLevel'
    | 'highestRank'
    | 'syncedLevel'
    | 'syncedRank'
    | 'equippedTitle'
    | 'frame'
    | 'nameEffect'
  >
>;

/** Guarda as escolhas padrão (XP 1, Nível 3) e os desligados em ordem. */
export function normalizeSoundPrefs(prefs: Prisma.JsonValue | SoundPrefsDto): SoundPrefsDto {
  const value = (prefs ?? {}) as Partial<SoundPrefsDto>;
  const off = Array.isArray(value.off) ? value.off.filter((id) => Number.isInteger(id)) : [];
  return {
    off: [...new Set(off)].sort((a, b) => a - b),
    picks: { '1': value.picks?.['1'] ?? 1, '3': value.picks?.['3'] ?? 3 },
  };
}

type PlayerRow = Awaited<ReturnType<PlayerRepository['getOrCreate']>>;

function present(player: PlayerRow, today: string, lastDay = player.lastDay): PlayerResponse {
  return { ...player, lastDay, soundPrefs: normalizeSoundPrefs(player.soundPrefs), today };
}

@Injectable()
export class PlayerService {
  constructor(
    private readonly players: PlayerRepository,
    private readonly clock: ClockService,
    private readonly series: SeriesService,
    private readonly transactions: TransactionService,
    private readonly goalsRealign: GoalsRealignService,
  ) {}

  async get(): Promise<PlayerResponse> {
    const today = this.clock.today();
    const player = await this.players.getOrCreate(today);
    if (player.lastDay === today) return present(player, today);
    // Recuperação: gera os dias de `lastDay` até hoje; ocorrências antigas ficam no dia delas.
    const from = player.lastDay ?? today;
    await this.transactions.run(async (tx) => {
      await this.series.materializeRange(from, today, tx);
      await this.players.setLastDay(today, tx);
    });
    return present(player, today, today);
  }

  async update(dto: UpdatePlayerDto): Promise<PlayerResponse> {
    const today = this.clock.today();
    const name = dto.name?.trim();
    if (dto.name !== undefined && !name) throw new ValidationError('PLAYER_NAME_REQUIRED');
    const current = await this.players.getOrCreate(today);
    const data = {
      ...(name !== undefined && { name }),
      ...(dto.onboarded !== undefined && { onboarded: dto.onboarded }),
      ...(dto.focusMode !== undefined && { focusMode: dto.focusMode }),
      ...(dto.focusMin !== undefined && { focusMin: dto.focusMin }),
      ...(dto.shortBreakMin !== undefined && { shortBreakMin: dto.shortBreakMin }),
      ...(dto.longBreakMin !== undefined && { longBreakMin: dto.longBreakMin }),
      ...(dto.longBreakEvery !== undefined && { longBreakEvery: dto.longBreakEvery }),
      ...(dto.availableMin !== undefined && { availableMin: dto.availableMin }),
      ...(dto.dailyGoalMin !== undefined && { dailyGoalMin: dto.dailyGoalMin }),
      ...(dto.restDays !== undefined && { restDays: [...dto.restDays].sort((a, b) => a - b) }),
      ...(dto.weekStart !== undefined && { weekStart: dto.weekStart }),
      ...(dto.reducedMotion !== undefined && { reducedMotion: dto.reducedMotion }),
      ...(dto.background !== undefined && { background: dto.background }),
      ...(dto.soundOn !== undefined && { soundOn: dto.soundOn }),
      ...(dto.volume !== undefined && { volume: dto.volume }),
      ...(dto.soundPrefs !== undefined && {
        soundPrefs: normalizeSoundPrefs(dto.soundPrefs) as unknown as Prisma.InputJsonObject,
      }),
    };
    // Regra 6 das metas: mudar o primeiro dia da semana realinha as metas na mesma transação.
    if (dto.weekStart !== undefined && dto.weekStart !== current.weekStart) {
      const weekStart = dto.weekStart;
      const player = await this.transactions.run(async (tx) => {
        const saved = await this.players.update(data, tx);
        await this.goalsRealign.realign(weekStart, tx);
        return saved;
      });
      return present(player, today);
    }
    const player = await this.players.update(data);
    return present(player, today);
  }

  /** Ciclos de foco completos do dia `today` (B11: o contador zera na virada do dia). */
  async focusCycle(today: string): Promise<number> {
    const cycle = await this.players.getCycle();
    return cycle && cycle.focusCycleDay === today ? cycle.focusCycle : 0;
  }

  setFocusCycle(cycle: number, today: string, tx?: Prisma.TransactionClient): Promise<void> {
    return this.players.setCycle(cycle, today, tx);
  }

  /** Grava o modo de foco escolhido como padrão. */
  async setFocusMode(mode: number, tx?: Prisma.TransactionClient): Promise<void> {
    await this.players.setFocusMode(mode, tx);
  }

  /** Nível, Rank e cosméticos guardados, para a reconciliação do progresso. */
  progressState(tx?: Prisma.TransactionClient): Promise<PlayerProgressState> {
    return this.players.progressState(this.clock.today(), tx);
  }

  /**
   * Grava o resultado da reconciliação ou uma troca de título/cosmético. As regras (só o que foi
   * obtido, D4) ficam no módulo de progresso, dono das conquistas.
   */
  async saveProgress(
    data: PlayerProgressPatch,
    tx?: Prisma.TransactionClient,
  ): Promise<PlayerResponse> {
    const player = await this.players.update(data, tx);
    return present(player, this.clock.today());
  }
}
