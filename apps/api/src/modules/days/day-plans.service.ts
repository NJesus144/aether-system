import { dow } from '@aether/domain';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PlayerService } from '../player/player.service.js';
import { DayPlansRepository } from './day-plans.repository.js';

export interface DayPlan {
  day: string;
  priorityIds: number[];
  rest: boolean;
  dailyGoalMin: number;
  availableMin: number;
}

/**
 * Plano fixado do dia (D6): na primeira atividade do dia grava as prioridades originais,
 * o descanso, a meta diária e o tempo disponível daquele momento. Depois disso, nada altera o plano.
 */
@Injectable()
export class DayPlansService {
  constructor(
    private readonly plans: DayPlansRepository,
    private readonly player: PlayerService,
  ) {}

  find(day: string): Promise<DayPlan | null> {
    return this.plans.find(day);
  }

  list(tx?: Prisma.TransactionClient): Promise<DayPlan[]> {
    return this.plans.list(tx);
  }

  /** Fixa o plano do dia se ele ainda não existe. `priorityIds` são as prioridades vigentes agora. */
  async lock(day: string, priorityIds: number[], tx?: Prisma.TransactionClient): Promise<DayPlan> {
    const existing = await this.plans.find(day);
    if (existing) return existing;
    const player = await this.player.get();
    return this.plans.createIfMissing(
      {
        day,
        priorityIds,
        rest: player.restDays.includes(dow(day)),
        dailyGoalMin: player.dailyGoalMin,
        availableMin: player.availableMin,
      },
      tx,
    );
  }
}
