import {
  ACHIEVEMENTS,
  nextAchievements,
  RANK_CLASSES,
  RANK_LEVELS,
  RANKS,
  XP_PER_LEVEL,
  dow,
  isValidDate,
  type LedgerStats,
} from '@aether/domain';
import { Injectable } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import { BusinessRuleError, ValidationError } from '../../common/errors/index.js';
import type { PaginationQuery } from '../../common/pagination/index.js';
import { TransactionService } from '../../database/transaction.service.js';
import { DayPlansService } from '../days/day-plans.service.js';
import { FocusSessionsService } from '../focus/focus-sessions.service.js';
import type { PlayerResponse } from '../player/dto/player.response.js';
import type { ProgressResponse } from '../player/dto/progress.response.js';
import { PlayerService } from '../player/player.service.js';
import { QuestsService } from '../quests/quests.service.js';
import type { SaveReviewDto } from '../reviews/dto/save-review.dto.js';
import { ReviewsService } from '../reviews/reviews.service.js';
import {
  achievementView,
  FRAME_ACHIEVEMENTS,
  NAME_EFFECT_ACHIEVEMENT,
  toEventResponse,
} from './achievement.mapper.js';
import type { CosmeticsDto } from './dto/cosmetics.dto.js';
import type { DayReviewResponse } from './dto/day-review.response.js';
import type { DaySummaryResponse } from './dto/day-summary.response.js';
import type { ProgressEventPageResponse, SyncResponse } from './dto/progress-event.response.js';
import { ProgressFactsService } from './progress-facts.service.js';
import { ProgressRepository, type AchievementRow } from './progress.repository.js';
import { SyncProgressUseCase } from './use-cases/sync-progress.use-case.js';

const wonMap = (rows: readonly AchievementRow[]) =>
  new Map(rows.map((a) => [a.index, a.unlockedOn] as const));

@Injectable()
export class ProgressService {
  constructor(
    private readonly quests: QuestsService,
    private readonly plans: DayPlansService,
    private readonly player: PlayerService,
    private readonly clock: ClockService,
    private readonly sessions: FocusSessionsService,
    private readonly reviews: ReviewsService,
    private readonly facts: ProgressFactsService,
    private readonly syncer: SyncProgressUseCase,
    private readonly progressRepo: ProgressRepository,
    private readonly transactions: TransactionService,
  ) {}

  /** XP, nível, Rank e contadores a partir dos fatos e das conquistas gravadas. */
  stats(): Promise<LedgerStats> {
    return this.facts.stats();
  }

  /** Reconcilia (regra 1) e devolve os contadores e as conquistas obtidas (com o dia). */
  snapshot(): Promise<{ stats: LedgerStats; achievements: AchievementRow[] }> {
    return this.syncer.execute();
  }

  /** Reconcilia (regra 1) e devolve XP, nível, Rank, atributos e conquistas. */
  async progress(): Promise<ProgressResponse> {
    const { stats, achievements } = await this.syncer.execute();
    const [player, attributes] = await Promise.all([
      this.player.progressState(),
      this.quests.attributeTotals(),
    ]);
    const won = wonMap(achievements);
    const next = RANKS[stats.rank + 1];
    const recent = [...achievements]
      .sort((a, b) => b.unlockedAt.getTime() - a.unlockedAt.getTime() || b.index - a.index)
      .slice(0, 3);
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
      highestRank: player.highestRank,
      attributes,
      achievements: achievements.map((a) => achievementView(a.index, stats, a.unlockedOn)),
      next: nextAchievements(stats, [...won.keys()], 3).map((i) => achievementView(i, stats, null)),
      recent: recent.map((a) => achievementView(a.index, stats, a.unlockedOn)),
    };
  }

  /** Reconcilia e devolve os eventos ainda não vistos (a web monta a fila com eles). */
  async sync(): Promise<SyncResponse> {
    const { stats, achievements } = await this.syncer.execute();
    const won = wonMap(achievements);
    const rows = await this.progressRepo.listUnseen();
    return {
      events: rows.map((row) => toEventResponse(row, stats, won)),
      totalXp: stats.totalXp,
      level: stats.level,
    };
  }

  /** Eventos já mostrados não voltam para a fila. */
  markSeen(ids: number[]): Promise<void> {
    return this.progressRepo.markSeen(ids);
  }

  /** Histórico de evolução, do mais recente ao mais antigo. */
  async events({ page, pageSize }: PaginationQuery): Promise<ProgressEventPageResponse> {
    const [stats, achievements, list] = await Promise.all([
      this.facts.stats(),
      this.progressRepo.listAchievements(),
      this.progressRepo.listEvents(page, pageSize),
    ]);
    const won = wonMap(achievements);
    return { ...list, items: list.items.map((row) => toEventResponse(row, stats, won)) };
  }

  /**
   * Regra 8: um título por vez, só de conquista obtida; `null` remove. Roda com a trava da
   * reconciliação: uma revogação ao mesmo tempo não deixa equipado o título de uma conquista apagada.
   */
  equipTitle(index: number | null): Promise<PlayerResponse> {
    return this.transactions.run(async (tx) => {
      await this.progressRepo.lock(tx);
      if (index !== null) {
        // Segredo não obtido responde igual a qualquer conquista não obtida (não revela nada).
        if (!(await this.progressRepo.isUnlocked(index, tx))) {
          throw new BusinessRuleError('TITLE_NOT_UNLOCKED');
        }
        if (ACHIEVEMENTS[index].title === null) throw new ValidationError('TITLE_NOT_AVAILABLE');
      }
      const current = await this.player.progressState(tx);
      const saved = await this.player.saveProgress({ equippedTitle: index }, tx);
      const previous = current.equippedTitle;
      if (previous !== index) {
        // som: titulo
        await this.progressRepo.createEvents(
          [
            {
              kind: 'title',
              payload: { index: index ?? previous, equipped: index !== null },
              day: this.clock.today(),
              seen: true,
            },
          ],
          tx,
        );
      }
      return saved;
    });
  }

  /** Moldura exclusiva (34, 35) e brilho do nome (35): só os liberados. */
  setCosmetics(dto: CosmeticsDto): Promise<PlayerResponse> {
    return this.transactions.run(async (tx) => {
      await this.progressRepo.lock(tx);
      const frameLocked =
        (FRAME_ACHIEVEMENTS as readonly number[]).includes(dto.frame) &&
        !(await this.progressRepo.isUnlocked(dto.frame, tx));
      if (frameLocked) throw new BusinessRuleError('FRAME_NOT_UNLOCKED');
      if (dto.nameEffect && !(await this.progressRepo.isUnlocked(NAME_EFFECT_ACHIEVEMENT, tx))) {
        throw new BusinessRuleError('NAME_EFFECT_NOT_UNLOCKED');
      }
      return this.player.saveProgress({ frame: dto.frame, nameEffect: dto.nameEffect }, tx);
    });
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
