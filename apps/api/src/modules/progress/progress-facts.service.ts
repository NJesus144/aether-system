import {
  ledger,
  reconcileAchievements,
  type AchievementFact,
  type DayPlanFact,
  type LedgerFacts,
  type LedgerOptions,
  type LedgerStats,
} from '@aether/domain';
import { Injectable } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { DayPlansService } from '../days/day-plans.service.js';
import { FocusSessionsService } from '../focus/focus-sessions.service.js';
import { GoalsService } from '../goals/goals.service.js';
import { PlayerService, type PlayerProgressState } from '../player/player.service.js';
import { QuestsService } from '../quests/quests.service.js';
import { ReviewsService } from '../reviews/reviews.service.js';
import { ProgressRepository, type AchievementRow } from './progress.repository.js';

export interface LoadedFacts {
  facts: LedgerFacts;
  options: LedgerOptions;
  player: PlayerProgressState;
  achievements: AchievementRow[];
}

export const toAchievementFact = (row: AchievementRow): AchievementFact => ({
  index: row.index,
  day: row.unlockedOn,
});

/** Junta os fatos de todas as features para o `ledger` (o progresso é derivado, nunca gravado). */
@Injectable()
export class ProgressFactsService {
  constructor(
    private readonly quests: QuestsService,
    private readonly plans: DayPlansService,
    private readonly player: PlayerService,
    private readonly clock: ClockService,
    private readonly sessions: FocusSessionsService,
    private readonly reviews: ReviewsService,
    private readonly goals: GoalsService,
    private readonly progress: ProgressRepository,
  ) {}

  /** Lê os fatos; dentro da reconciliação, com o `tx` que segura a trava. */
  async load(tx?: Prisma.TransactionClient): Promise<LoadedFacts> {
    // Dentro da transação o Prisma enfileira as consultas na conexão dela.
    const [quests, plans, player, sessions, reviews, goals, achievements] = await Promise.all([
      this.quests.facts(tx),
      this.plans.list(tx),
      this.player.progressState(tx),
      this.sessions.facts(tx),
      this.reviews.days(tx),
      this.goals.facts(tx),
      this.progress.listAchievements(tx),
    ]);
    const dayPlans: DayPlanFact[] = plans.map((p) => ({
      day: p.day,
      priorityIds: p.priorityIds,
      rest: p.rest,
      dailyGoalMin: p.dailyGoalMin,
    }));
    return {
      facts: {
        quests,
        sessions,
        dayPlans,
        reviews,
        goals,
        achievements: achievements.map(toAchievementFact),
      },
      options: { today: this.clock.today(), weekStart: player.weekStart },
      player,
      achievements,
    };
  }

  /**
   * XP, nível, Rank, contadores e segredos já com as conquistas reconciliadas (sem gravar): uma
   * leitura que corre junto com a reconciliação mostra o mesmo XP que ela vai gravar.
   */
  async stats(): Promise<LedgerStats> {
    const { facts, options } = await this.load();
    const { achievements } = reconcileAchievements(
      ledger(facts, options),
      facts.achievements,
      options.today,
    );
    return ledger({ ...facts, achievements }, options);
  }
}
