import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

const goalSelect = {
  id: true,
  categoryId: true,
  minutes: true,
  startWeek: true,
  repeat: true,
  endWeek: true,
  createdAt: true,
  category: { select: { name: true, color: true, icon: true } },
} satisfies Prisma.WeeklyGoalSelect;

export type GoalRow = Prisma.WeeklyGoalGetPayload<{ select: typeof goalSelect }>;

export interface GoalData {
  categoryId: number;
  minutes: number;
  startWeek: string;
  repeat: boolean;
}

@Injectable()
export class GoalsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(tx?: Prisma.TransactionClient): Promise<GoalRow[]> {
    return (tx ?? this.prisma).weeklyGoal.findMany({
      select: goalSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  findById(id: number, tx?: Prisma.TransactionClient): Promise<GoalRow | null> {
    return (tx ?? this.prisma).weeklyGoal.findUnique({ where: { id }, select: goalSelect });
  }

  create(data: GoalData, tx?: Prisma.TransactionClient): Promise<GoalRow> {
    return (tx ?? this.prisma).weeklyGoal.create({ data, select: goalSelect });
  }

  async setEnd(id: number, endWeek: string, tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.prisma).weeklyGoal.update({ where: { id }, data: { endWeek } });
  }

  async setWeeks(
    id: number,
    startWeek: string,
    endWeek: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.weeklyGoal.update({ where: { id }, data: { startWeek, endWeek } });
  }
}
