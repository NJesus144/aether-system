import { Injectable } from '@nestjs/common';
import type { Prisma, ProgressEventKind } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

/** Chave da trava da reconciliação do progresso (`pg_advisory_xact_lock`). */
const PROGRESS_LOCK_KEY = 7_070;

const achievementSelect = {
  index: true,
  unlockedOn: true,
  unlockedAt: true,
} satisfies Prisma.AchievementSelect;

const eventSelect = {
  id: true,
  kind: true,
  payload: true,
  day: true,
  seen: true,
  createdAt: true,
} satisfies Prisma.ProgressEventSelect;

export type AchievementRow = Prisma.AchievementGetPayload<{ select: typeof achievementSelect }>;
export type ProgressEventRow = Prisma.ProgressEventGetPayload<{ select: typeof eventSelect }>;

export interface ProgressEventDraft {
  kind: ProgressEventKind;
  payload: Prisma.InputJsonObject;
  day: string;
  seen?: boolean;
}

@Injectable()
export class ProgressRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Serializa as reconciliações: duas chamadas ao mesmo tempo (várias mutações seguidas, a tela e
   * a API juntas) leem as conquistas uma depois da outra, e a segunda já vê o que a primeira gravou.
   * Solta no commit ou no rollback.
   */
  async lock(tx: Prisma.TransactionClient): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${PROGRESS_LOCK_KEY}::bigint)`;
  }

  listAchievements(tx?: Prisma.TransactionClient): Promise<AchievementRow[]> {
    return (tx ?? this.prisma).achievement.findMany({
      select: achievementSelect,
      orderBy: { index: 'asc' },
    });
  }

  async isUnlocked(index: number, tx?: Prisma.TransactionClient): Promise<boolean> {
    return (await (tx ?? this.prisma).achievement.count({ where: { index } })) > 0;
  }

  async createAchievements(rows: AchievementRow[], tx: Prisma.TransactionClient): Promise<void> {
    await tx.achievement.createMany({ data: rows });
  }

  async deleteAchievements(indexes: number[], tx: Prisma.TransactionClient): Promise<void> {
    await tx.achievement.deleteMany({ where: { index: { in: indexes } } });
  }

  /** Grava os eventos na ordem dada (os ids seguem essa ordem). */
  async createEvents(drafts: ProgressEventDraft[], tx?: Prisma.TransactionClient): Promise<void> {
    const client = tx ?? this.prisma;
    for (const draft of drafts) await client.progressEvent.create({ data: draft });
  }

  listUnseen(): Promise<ProgressEventRow[]> {
    return this.prisma.progressEvent.findMany({
      where: { seen: false },
      select: eventSelect,
      orderBy: { id: 'asc' },
    });
  }

  async markSeen(ids: number[]): Promise<void> {
    await this.prisma.progressEvent.updateMany({
      where: { id: { in: ids }, seen: false },
      data: { seen: true },
    });
  }

  /** Histórico, do mais recente ao mais antigo. */
  async listEvents(page: number, pageSize: number) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.progressEvent.findMany({
        select: eventSelect,
        orderBy: { id: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.progressEvent.count(),
    ]);
    return { items, total, page, pageSize };
  }
}
