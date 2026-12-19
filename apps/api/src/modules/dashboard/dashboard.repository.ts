import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

/** Leitura dos fatos que o Dashboard analisa (só leitura: o cálculo é do service de análise). */
@Injectable()
export class DashboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Todas as quests, também as removidas (o tempo delas continua nas sessões), com o histórico de datas. */
  quests() {
    return this.prisma.quest.findMany({
      select: {
        id: true,
        title: true,
        date: true,
        estimateMin: true,
        categoryId: true,
        typeId: true,
        priority: true,
        delivery: true,
        reference: true,
        doneOn: true,
        cancelled: true,
        removedAt: true,
        xpBase: true,
        moves: {
          select: {
            from: true,
            to: true,
            kind: true,
            priority: true,
            estimateMin: true,
            reasonId: true,
            note: true,
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
      orderBy: { id: 'asc' },
    });
  }

  sessions() {
    return this.prisma.focusSession.findMany({
      select: {
        id: true,
        questId: true,
        day: true,
        effectiveSec: true,
        categoryId: true,
        typeId: true,
        manual: true,
        startedAt: true,
        interrupted: true,
        pauses: true,
      },
      orderBy: [{ day: 'asc' }, { startedAt: 'asc' }],
    });
  }

  plans() {
    return this.prisma.dayPlan.findMany({
      select: {
        day: true,
        priorityIds: true,
        rest: true,
        dailyGoalMin: true,
        availableMin: true,
      },
    });
  }

  reviews() {
    return this.prisma.dailyReview.findMany({
      select: {
        day: true,
        rating: true,
        wentWell: true,
        hindered: true,
        changeTomorrow: true,
        items: { select: { questId: true, action: true, reasonId: true, note: true } },
      },
    });
  }

  goals() {
    return this.prisma.weeklyGoal.findMany({
      select: {
        id: true,
        categoryId: true,
        minutes: true,
        startWeek: true,
        repeat: true,
        endWeek: true,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }
}
