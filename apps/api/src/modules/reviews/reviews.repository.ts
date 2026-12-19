import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

/** Classe da trava por dia da revisão (`pg_advisory_xact_lock(classe, hash do dia)`). */
const REVIEW_LOCK_CLASS = 5_050;

const reviewSelect = {
  day: true,
  rating: true,
  wentWell: true,
  hindered: true,
  changeTomorrow: true,
  closedAt: true,
  items: {
    select: {
      questId: true,
      action: true,
      targetDay: true,
      reasonId: true,
      note: true,
      quest: { select: { title: true } },
      reason: { select: { name: true } },
    },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.DailyReviewSelect;

export type ReviewRow = Prisma.DailyReviewGetPayload<{ select: typeof reviewSelect }>;

export interface ReviewData {
  rating: number | null;
  wentWell: string;
  hindered: string;
  changeTomorrow: string;
}

export interface ReviewItemData {
  questId: number;
  action: 'keep' | 'tomorrow' | 'date' | 'undated' | 'cancel';
  targetDay: string | null;
  reasonId: number | null;
  note: string;
}

@Injectable()
export class ReviewsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Serializa as revisões do mesmo dia: a trava vive até o fim da transação. Dois pedidos ao
   * mesmo tempo (clique duplo) passam um depois do outro e o segundo já vê o que o primeiro gravou.
   */
  async lockDay(day: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${REVIEW_LOCK_CLASS}::int, hashtext(${day}))`;
  }

  find(day: string, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).dailyReview.findUnique({ where: { day }, select: reviewSelect });
  }

  async days(tx?: Prisma.TransactionClient): Promise<string[]> {
    const rows = await (tx ?? this.prisma).dailyReview.findMany({
      select: { day: true },
      orderBy: { day: 'asc' },
    });
    return rows.map((r) => r.day);
  }

  async upsert(
    day: string,
    data: ReviewData,
    closedAt: Date,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.dailyReview.upsert({
      where: { day },
      create: { day, closedAt, ...data },
      update: { ...data },
    });
  }

  async upsertItem(day: string, item: ReviewItemData, tx: Prisma.TransactionClient): Promise<void> {
    const data = {
      action: item.action,
      targetDay: item.targetDay,
      reasonId: item.reasonId,
      note: item.note,
    };
    await tx.reviewItem.upsert({
      where: { reviewDay_questId: { reviewDay: day, questId: item.questId } },
      create: { reviewDay: day, questId: item.questId, ...data },
      update: data,
    });
  }
}
