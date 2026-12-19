import { add, isValidDate } from '@aether/domain';
import { Injectable } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import { BusinessRuleError, NotFoundError, ValidationError } from '../../common/errors/index.js';
import { TransactionService } from '../../database/transaction.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { QuestsService } from '../quests/quests.service.js';
import type { ReviewResponse } from './dto/review.response.js';
import type { ReviewItemDto, SaveReviewDto } from './dto/save-review.dto.js';
import { ReviewsRepository, type ReviewItemData, type ReviewRow } from './reviews.repository.js';

/** Bônus de encerrar o dia (o `ledger` paga uma vez por dia com revisão). */
export const REVIEW_BONUS_XP = 10;

function toResponse(row: ReviewRow): ReviewResponse {
  return {
    day: row.day,
    rating: row.rating,
    wentWell: row.wentWell,
    hindered: row.hindered,
    changeTomorrow: row.changeTomorrow,
    closedAt: row.closedAt,
    items: row.items.map((i) => ({
      questId: i.questId,
      questTitle: i.quest.title,
      action: i.action,
      targetDay: i.targetDay,
      reasonId: i.reasonId,
      reasonName: i.reason?.name ?? null,
      note: i.note,
    })),
  };
}

/**
 * Revisão diária (encerrar o dia). Tudo acontece numa transação, serializada por dia: encerrar de
 * novo atualiza a revisão e nunca repete o bônus nem as mudanças já aplicadas.
 */
@Injectable()
export class ReviewsService {
  constructor(
    private readonly reviews: ReviewsRepository,
    private readonly quests: QuestsService,
    private readonly catalog: CatalogService,
    private readonly transactions: TransactionService,
    private readonly clock: ClockService,
  ) {}

  /** Dias com revisão registrada (fatos do `ledger`). */
  days(tx?: Prisma.TransactionClient): Promise<string[]> {
    return this.reviews.days(tx);
  }

  async find(day: string): Promise<ReviewResponse | null> {
    const row = await this.reviews.find(day);
    return row ? toResponse(row) : null;
  }

  async save(day: string, dto: SaveReviewDto): Promise<ReviewResponse> {
    if (!isValidDate(day)) throw new ValidationError('QUEST_DATE_INVALID');
    if (day > this.clock.today()) throw new ValidationError('REVIEW_DAY_FUTURE');
    const items = await this.validate(day, dto.items);

    // Quem sai do plano pelo destino escolhido: o foco em curso nela é encerrado (cancelar) ou
    // recusa a mudança (mover), como nas ações avulsas.
    const leaving = items.filter((i) => i.action !== 'keep');
    if (leaving.length > 0) {
      const pending = new Set((await this.quests.pendingOn(day)).map((q) => q.id));
      for (const item of leaving) {
        if (pending.has(item.questId)) {
          await this.quests.beforeLeaving(
            item.questId,
            item.action === 'cancel' ? 'close' : 'move',
          );
        }
      }
    }

    const saved = await this.transactions.run(async (tx) => {
      await this.reviews.lockDay(day, tx);
      const existing = await this.reviews.find(day, tx);
      const handled = new Set(existing?.items.map((i) => i.questId));
      const pending = new Map((await this.quests.pendingOn(day, tx)).map((q) => [q.id, q]));

      // D6: o plano do dia é fixado antes de qualquer mudança.
      await this.quests.lockPlan(day, tx);

      // A revisão existe antes das decisões (as decisões apontam para ela).
      await this.reviews.upsert(
        day,
        {
          rating: dto.rating ?? null,
          wentWell: dto.wentWell ?? '',
          hindered: dto.hindered ?? '',
          changeTomorrow: dto.changeTomorrow ?? '',
        },
        this.clock.now(),
        tx,
      );

      for (const item of items) {
        const quest = pending.get(item.questId);
        if (!quest) {
          // Já tratada numa revisão anterior do mesmo dia: não repete a mudança.
          if (handled.has(item.questId)) continue;
          throw new NotFoundError('REVIEW_QUEST_NOT_PENDING');
        }
        if (item.action === 'cancel') await this.quests.cancelIn(quest.id, tx);
        else if (item.action !== 'keep') {
          await this.quests.reschedule(
            quest,
            item.targetDay,
            { on: day, reasonId: item.reasonId, note: item.note },
            tx,
          );
        }
        await this.reviews.upsertItem(day, item, tx);
      }

      return (await this.reviews.find(day, tx)) as ReviewRow;
    });
    return toResponse(saved);
  }

  /** Normaliza as decisões e confere as regras que não dependem do banco de quests. */
  private async validate(day: string, list: ReviewItemDto[]): Promise<ReviewItemData[]> {
    const seen = new Set<number>();
    const items: ReviewItemData[] = [];
    for (const item of list) {
      if (seen.has(item.questId)) throw new ValidationError('REVIEW_ITEM_DUPLICATED');
      seen.add(item.questId);
      let targetDay: string | null = null;
      if (item.action === 'tomorrow') targetDay = add(day, 1);
      if (item.action === 'date') {
        if (!item.targetDay || !isValidDate(item.targetDay) || item.targetDay <= day) {
          throw new ValidationError('REVIEW_DATE_FUTURE_REQUIRED');
        }
        targetDay = item.targetDay;
      }
      items.push({
        questId: item.questId,
        action: item.action,
        targetDay,
        reasonId: item.reasonId ?? null,
        note: item.note ?? '',
      });
    }
    for (const id of new Set(items.map((i) => i.reasonId).filter((r): r is number => r !== null))) {
      const status = await this.catalog.reasonStatus(id);
      if (status === 'missing') throw new NotFoundError('QUEST_REASON_NOT_FOUND');
      if (status === 'archived') throw new BusinessRuleError('QUEST_REASON_ARCHIVED');
    }
    return items;
  }
}
