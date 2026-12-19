import {
  ledger,
  rankOf,
  RANK_CLASSES,
  RANK_LEVELS,
  RANKS,
  XP_PER_LEVEL,
  dow,
  isValidDate,
  type DayPlanFact,
  type LedgerStats,
} from '@aether/domain';
import { Injectable } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import { ValidationError } from '../../common/errors/index.js';
import { DayPlansService } from '../days/day-plans.service.js';
import { FocusSessionsService } from '../focus/focus-sessions.service.js';
import { GoalsService } from '../goals/goals.service.js';
import { PlayerService } from '../player/player.service.js';
import type { ProgressResponse } from '../player/dto/progress.response.js';
import { QuestsService } from '../quests/quests.service.js';
import type { SaveReviewDto } from '../reviews/dto/save-review.dto.js';
import { ReviewsService } from '../reviews/reviews.service.js';
import type { DayReviewResponse } from './dto/day-review.response.js';
import type { DaySummaryResponse } from './dto/day-summary.response.js';

@Injectable()
export class ProgressService {
  constructor(
    private readonly quests: QuestsService,
    private readonly plans: DayPlansService,
    private readonly player: PlayerService,
    private readonly clock: ClockService,
    private readonly sessions: FocusSessionsService,
    private readonly reviews: ReviewsService,
    private readonly goals: GoalsService,
  ) {}

  /** Calcula XP, nível e Rank a partir dos fatos (o progresso é derivado, nunca gravado). */
  async stats(): Promise<LedgerStats> {
    const [facts, plans, player, sessions, reviewDays, goals] = await Promise.all([
      this.quests.facts(),
      this.plans.list(),
      this.player.get(),
      this.sessions.facts(),
      this.reviews.days(),
      this.goals.facts(),
    ]);
    const dayPlans: DayPlanFact[] = plans.map((p) => ({
      day: p.day,
      priorityIds: p.priorityIds,
      rest: p.rest,
      dailyGoalMin: p.dailyGoalMin,
    }));
    return ledger(
      { quests: facts, sessions, dayPlans, reviews: reviewDays, goals, achievements: [] },
      { today: this.clock.today(), weekStart: player.weekStart },
    );
  }

  async progress(): Promise<ProgressResponse> {
    const stats = await this.stats();
    await this.player.raiseHighest(stats.level, stats.rank);
    const player = await this.player.get();
    const next = RANKS[stats.rank + 1];
    return {
      totalXp: stats.totalXp,
      level: stats.level,
      levelXp: stats.levelXp,
      xpPerLevel: XP_PER_LEVEL,
      xpToNextLevel: XP_PER_LEVEL - stats.levelXp,
      rank: stats.rank,
      rankName: RANKS[stats.rank],
      rankClass: RANK_CLASSES[stats.rank],
      nextRank: next ? { name: next, level: RANK_LEVELS[stats.rank + 1] } : null,
      xpToday: stats.xpByDay[this.clock.today()] ?? 0,
      highestLevel: player.highestLevel,
      highestRank: Math.max(player.highestRank, rankOf(stats.level)),
    };
  }

  /** Resumo de um dia (`YYYY-MM-DD`) ou das quests sem data (`undated`). */
  async summary(dayParam: string): Promise<DaySummaryResponse> {
    const day = dayParam === 'undated' ? null : dayParam;
    if (day !== null && !isValidDate(day)) throw new ValidationError('QUEST_DATE_INVALID');
    const [quests, plan, player, stats, focusSeconds] = await Promise.all([
      this.quests.listForDay(day),
      day ? this.plans.find(day) : Promise.resolve(null),
      this.player.get(),
      this.stats(),
      day ? this.sessions.sumDay(day) : Promise.resolve(0),
    ]);
    const valid = quests.filter((q) => !q.cancelled);
    const current = valid.filter((q) => q.priority);
    const originalIds = plan?.priorityIds ?? current.map((q) => q.id);
    const useOriginal = !!plan && plan.priorityIds.length > 0;
    const rest = plan?.rest ?? (day ? player.restDays.includes(dow(day)) : false);
    const dailyGoalMin = plan?.dailyGoalMin ?? player.dailyGoalMin;
    return {
      day,
      // sessões do cronômetro e tempo manual do dia
      focusSeconds,
      questsTotal: valid.length,
      questsDone: valid.filter((q) => q.doneOn).length,
      prioritiesTotal: useOriginal ? originalIds.length : current.length,
      // Plano fixado com prioridades: conta as originais concluídas naquele dia; senão, as vigentes (como a V8).
      prioritiesDone: useOriginal
        ? await this.countOriginalDone(originalIds, day)
        : current.filter((q) => q.doneOn).length,
      originalPriorities: plan?.priorityIds.length ?? 0,
      planLocked: plan !== null,
      xp: day ? (stats.xpByDay[day] ?? 0) : 0,
      plannedMin: valid.reduce((n, q) => n + (q.estimateMin ?? 0), 0),
      availableMin: plan?.availableMin ?? player.availableMin,
      missingEstimate: valid.filter((q) => !q.estimateMin).length,
      rest,
      dailyGoalMin,
      needsPlan: day !== null && !rest && dailyGoalMin === 0 && originalIds.length === 0,
    };
  }

  /** Resumo do passo 1 do encerramento, pendências e a revisão registrada. */
  async dayReview(day: string): Promise<DayReviewResponse> {
    if (!isValidDate(day)) throw new ValidationError('QUEST_DATE_INVALID');
    const [summary, list, moved, review] = await Promise.all([
      this.summary(day),
      this.quests.listForDay(day),
      this.quests.movedFrom(day),
      this.reviews.find(day),
    ]);
    const statusOf = (q: (typeof list)[number]) =>
      q.cancelled ? 'cancelled' : q.doneOn ? 'done' : 'pending';
    return {
      day,
      summary,
      pending: list
        .filter((q) => statusOf(q) === 'pending')
        .map((q) => ({
          id: q.id,
          title: q.title,
          estimateMin: q.estimateMin,
          priority: q.priority,
        })),
      deliveries: list.filter((q) => q.delivery && !q.cancelled && q.doneOn).length,
      deferred: moved.filter((m) => m.deferred).length,
      quests: [
        ...list.map((q) => ({ id: q.id, title: q.title, status: statusOf(q) })),
        ...moved.map((m) => ({
          id: m.id,
          title: m.title,
          status: m.deferred ? 'deferred' : 'moved',
        })),
      ],
      review,
    };
  }

  /** Encerra o dia (transação única) e devolve o resumo atualizado. */
  async saveReview(day: string, dto: SaveReviewDto): Promise<DayReviewResponse> {
    await this.reviews.save(day, dto);
    return this.dayReview(day);
  }

  private async countOriginalDone(ids: readonly number[], day: string | null): Promise<number> {
    const done = new Set(
      (await this.quests.facts()).filter((q) => q.doneOn === day && !q.cancelled).map((q) => q.id),
    );
    return ids.filter((id) => done.has(id)).length;
  }
}
