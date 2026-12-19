import {
  add,
  goalActiveIn,
  goalIsDead,
  goalSeconds,
  goalsOverlap,
  isValidDate,
  pct,
  weekStart,
  type GoalFact,
  type SessionFact,
} from '@aether/domain';
import { Injectable } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../common/errors/index.js';
import { TransactionService } from '../../database/transaction.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { FocusSessionsService } from '../focus/focus-sessions.service.js';
import { PlayerService } from '../player/player.service.js';
import type { CreateGoalDto, UpdateGoalDto } from './dto/goal.dto.js';
import type {
  GoalHistoryResponse,
  GoalResponse,
  GoalVersionResponse,
} from './dto/goal.response.js';
import { GoalsRepository, type GoalRow } from './goals.repository.js';

type Status = GoalResponse['status'];

/**
 * Metas semanais de foco por categoria. Editar uma meta nunca muda semanas passadas: a versão
 * antiga é encerrada e uma nova começa (regra 4). O bônus de +50 XP é calculado pelo `ledger`.
 */
@Injectable()
export class GoalsService {
  constructor(
    private readonly goals: GoalsRepository,
    private readonly catalog: CatalogService,
    private readonly sessions: FocusSessionsService,
    private readonly player: PlayerService,
    private readonly transactions: TransactionService,
    private readonly clock: ClockService,
  ) {}

  /** Fatos das metas para o `ledger` (todas as versões). */
  async facts(tx?: Prisma.TransactionClient): Promise<GoalFact[]> {
    return (await this.goals.list(tx)).map((g) => ({
      category: g.categoryId,
      minutes: g.minutes,
      startWeek: g.startWeek,
      repeat: g.repeat,
      endWeek: g.endWeek,
    }));
  }

  /** Metas (menos as que nunca valeram) com o tempo e o percentual da semana `week`. */
  async list(week?: string): Promise<GoalResponse[]> {
    const ctx = await this.context();
    const target = week ? this.alignWeek(week, ctx.weekStartDay) : ctx.currentWeek;
    const [rows, sessions] = await Promise.all([this.goals.list(), this.sessions.facts()]);
    return rows.filter((g) => !goalIsDead(g)).map((g) => this.toResponse(g, ctx, target, sessions));
  }

  async history(id: number): Promise<GoalHistoryResponse> {
    const ctx = await this.context();
    const goal = await this.findExisting(id);
    const [rows, sessions] = await Promise.all([this.goals.list(), this.sessions.facts()]);

    const weeks: GoalHistoryResponse['weeks'] = [];
    for (
      let w = goal.startWeek;
      w <= ctx.today && (!goal.endWeek || w < goal.endWeek);
      w = add(w, 7)
    ) {
      const seconds = goalSeconds(sessions, goal.categoryId, w, add(w, 6));
      weeks.unshift({
        week: w,
        seconds,
        percent: pct(seconds, goal.minutes * 60),
        met: seconds >= goal.minutes * 60,
      });
      if (!goal.repeat) break;
    }

    const versions: GoalVersionResponse[] = rows
      .filter((g) => g.categoryId === goal.categoryId && !goalIsDead(g))
      .map((g) => ({
        id: g.id,
        minutes: g.minutes,
        startWeek: g.startWeek,
        endWeek: g.endWeek,
        repeat: g.repeat,
        status: this.statusOf(g, ctx.currentWeek),
        current: g.id === id,
      }));
    return {
      goal: this.toResponse(goal, ctx, ctx.currentWeek, sessions),
      hits: weeks.filter((w) => w.met).length,
      weeks,
      versions,
    };
  }

  async create(dto: CreateGoalDto): Promise<GoalResponse> {
    const ctx = await this.context();
    const startWeek = this.futureWeek(dto.week, ctx);
    const status = await this.catalog.categoryStatus(dto.categoryId);
    if (status === 'missing') throw new NotFoundError('GOAL_CATEGORY_NOT_FOUND');
    if (status === 'archived') throw new BusinessRuleError('GOAL_CATEGORY_ARCHIVED');
    await this.ensureNoOverlap(dto.categoryId, startWeek, dto.repeat);
    const row = await this.goals.create({
      categoryId: dto.categoryId,
      minutes: dto.minutes,
      startWeek,
      repeat: dto.repeat,
    });
    return this.toResponse(row, ctx, ctx.currentWeek, await this.sessions.facts());
  }

  /** Encerra a meta antiga e cria a nova versão (a categoria não muda). */
  async update(id: number, dto: UpdateGoalDto): Promise<GoalResponse> {
    const ctx = await this.context();
    const old = await this.findExisting(id);
    if (this.statusOf(old, ctx.currentWeek) === 'inactive') {
      throw new BusinessRuleError('GOAL_INACTIVE');
    }
    const startWeek = dto.week
      ? this.futureWeek(dto.week, ctx)
      : old.startWeek > ctx.currentWeek
        ? old.startWeek
        : ctx.currentWeek;
    await this.ensureNoOverlap(old.categoryId, startWeek, dto.repeat, id);
    const created = await this.transactions.run(async (tx) => {
      await this.goals.setEnd(id, startWeek > old.startWeek ? startWeek : old.startWeek, tx);
      return this.goals.create(
        { categoryId: old.categoryId, minutes: dto.minutes, startWeek, repeat: dto.repeat },
        tx,
      );
    });
    return this.toResponse(created, ctx, ctx.currentWeek, await this.sessions.facts());
  }

  /** Grava o fim da meta na semana atual (ou na de início, se ainda vai começar). */
  async deactivate(id: number): Promise<GoalResponse> {
    const ctx = await this.context();
    const goal = await this.findExisting(id);
    if (this.statusOf(goal, ctx.currentWeek) === 'inactive') {
      throw new BusinessRuleError('GOAL_INACTIVE');
    }
    await this.goals.setEnd(
      id,
      goal.startWeek > ctx.currentWeek ? goal.startWeek : ctx.currentWeek,
    );
    const row = await this.findExisting(id);
    return this.toResponse(row, ctx, ctx.currentWeek, await this.sessions.facts());
  }

  // --- regras internas ---

  private async context() {
    const [player, today] = [await this.player.get(), this.clock.today()];
    return {
      today,
      weekStartDay: player.weekStart,
      currentWeek: weekStart(today, player.weekStart),
    };
  }

  private alignWeek(day: string, weekStartDay: number): string {
    if (!isValidDate(day)) throw new ValidationError('GOAL_WEEK_INVALID');
    return weekStart(day, weekStartDay);
  }

  /** Semana de início: válida e não anterior à atual. */
  private futureWeek(day: string, ctx: { currentWeek: string; weekStartDay: number }): string {
    const week = this.alignWeek(day, ctx.weekStartDay);
    if (week < ctx.currentWeek) throw new ValidationError('GOAL_WEEK_PAST');
    return week;
  }

  private async ensureNoOverlap(
    categoryId: number,
    startWeek: string,
    repeat: boolean,
    exceptId?: number,
  ): Promise<void> {
    const clash = (await this.goals.list()).some(
      (g) =>
        g.id !== exceptId && g.categoryId === categoryId && goalsOverlap(g, { startWeek, repeat }),
    );
    if (clash) throw new ConflictError('GOAL_OVERLAP');
  }

  private statusOf(goal: GoalRow, currentWeek: string): Status {
    if (goalActiveIn(goal, currentWeek)) return 'active';
    return goal.startWeek > currentWeek ? 'scheduled' : 'inactive';
  }

  private toResponse(
    goal: GoalRow,
    ctx: { currentWeek: string },
    week: string,
    sessions: readonly SessionFact[],
  ): GoalResponse {
    const seconds = goalSeconds(sessions, goal.categoryId, week, add(week, 6));
    return {
      id: goal.id,
      categoryId: goal.categoryId,
      categoryName: goal.category.name,
      minutes: goal.minutes,
      startWeek: goal.startWeek,
      repeat: goal.repeat,
      endWeek: goal.endWeek,
      status: this.statusOf(goal, ctx.currentWeek),
      week,
      activeInWeek: goalActiveIn(goal, week),
      seconds,
      percent: pct(seconds, goal.minutes * 60),
      met: seconds >= goal.minutes * 60,
    };
  }

  private async findExisting(id: number): Promise<GoalRow> {
    const goal = await this.goals.findById(id);
    if (!goal) throw new NotFoundError('GOAL_NOT_FOUND');
    return goal;
  }
}
