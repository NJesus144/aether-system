import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

const playerSelect = {
  name: true,
  onboarded: true,
  since: true,
  lastDay: true,
  highestLevel: true,
  highestRank: true,
  equippedTitle: true,
  frame: true,
  nameEffect: true,
  focusMode: true,
  focusMin: true,
  shortBreakMin: true,
  longBreakMin: true,
  longBreakEvery: true,
  availableMin: true,
  dailyGoalMin: true,
  restDays: true,
  weekStart: true,
  soundOn: true,
  volume: true,
  reducedMotion: true,
  background: true,
} satisfies Prisma.PlayerSelect;

/** O jogador é uma linha única, com id 1. */
const PLAYER_ID = 1;

@Injectable()
export class PlayerRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Devolve o jogador, criando a linha no primeiro uso. */
  getOrCreate(since: string) {
    return this.prisma.player.upsert({
      where: { id: PLAYER_ID },
      update: {},
      create: { id: PLAYER_ID, since },
      select: playerSelect,
    });
  }

  update(data: Prisma.PlayerUpdateInput, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).player.update({
      where: { id: PLAYER_ID },
      data,
      select: playerSelect,
    });
  }

  async setLastDay(day: string, tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.prisma).player.update({ where: { id: PLAYER_ID }, data: { lastDay: day } });
  }

  getCycle() {
    return this.prisma.player.findUnique({
      where: { id: PLAYER_ID },
      select: { focusCycle: true, focusCycleDay: true },
    });
  }

  async setCycle(cycle: number, day: string, tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.prisma).player.update({
      where: { id: PLAYER_ID },
      data: { focusCycle: cycle, focusCycleDay: day },
    });
  }

  async setFocusMode(mode: number, tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.prisma).player.update({
      where: { id: PLAYER_ID },
      data: { focusMode: mode },
    });
  }

  /** Sobe o maior nível e o maior Rank já vistos (nunca desce). */
  async raiseHighest(level: number, rank: number): Promise<void> {
    await this.prisma.player.updateMany({
      where: { id: PLAYER_ID, highestLevel: { lt: level } },
      data: { highestLevel: level },
    });
    await this.prisma.player.updateMany({
      where: { id: PLAYER_ID, highestRank: { lt: rank } },
      data: { highestRank: rank },
    });
  }
}
