import { add, weekStart } from '@aether/domain';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { GoalsRepository } from './goals.repository.js';

/** Regra 6: mudar o primeiro dia da semana realinha o início e o fim de todas as metas. */
@Injectable()
export class GoalsRealignService {
  constructor(private readonly goals: GoalsRepository) {}

  async realign(newWeekStart: number, tx: Prisma.TransactionClient): Promise<void> {
    // Como na V8: a semana antiga é movida para a que contém o dia 3 dela, no novo calendário.
    const align = (week: string) => weekStart(add(week, 3), newWeekStart);
    for (const goal of await this.goals.list(tx)) {
      await this.goals.setWeeks(
        goal.id,
        align(goal.startWeek),
        goal.endWeek ? align(goal.endWeek) : null,
        tx,
      );
    }
  }
}
