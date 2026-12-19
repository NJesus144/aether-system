import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

const planSelect = {
  day: true,
  priorityIds: true,
  rest: true,
  dailyGoalMin: true,
  availableMin: true,
  lockedAt: true,
} satisfies Prisma.DayPlanSelect;

@Injectable()
export class DayPlansRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(day: string) {
    return this.prisma.dayPlan.findUnique({ where: { day }, select: planSelect });
  }

  list(tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).dayPlan.findMany({ select: planSelect, orderBy: { day: 'asc' } });
  }

  /** Cria o plano só se o dia ainda não tem um (o plano fixado nunca é sobrescrito). */
  createIfMissing(
    data: {
      day: string;
      priorityIds: number[];
      rest: boolean;
      dailyGoalMin: number;
      availableMin: number;
    },
    tx?: Prisma.TransactionClient,
  ) {
    return (tx ?? this.prisma).dayPlan.upsert({
      where: { day: data.day },
      update: {},
      create: {
        day: data.day,
        priorityIds: data.priorityIds,
        rest: data.rest,
        dailyGoalMin: data.dailyGoalMin,
        availableMin: data.availableMin,
      },
      select: planSelect,
    });
  }
}
