import { isValidDate, recommendAttribute, xpBase, type QuestFact } from '@aether/domain';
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
import { DayPlansService } from '../days/day-plans.service.js';
import type { CreateQuestDto } from './dto/create-quest.dto.js';
import type { ListQuestsQuery } from './dto/list-quests.query.js';
import type { MoveQuestDto } from './dto/move-quest.dto.js';
import type {
  QuestDetailResponse,
  QuestMoveResponse,
  QuestResponse,
} from './dto/quest.response.js';
import type { ReorderQuestDto } from './dto/reorder-quest.dto.js';
import type { UpdateQuestDto } from './dto/update-quest.dto.js';
import { toDetail, toFact, toResponse } from './quest.mapper.js';
import { QuestsRepository, type QuestRow } from './quests.repository.js';

/** Máximo de prioridades por dia. */
export const MAX_PRIORITIES = 3;

@Injectable()
export class QuestsService {
  constructor(
    private readonly quests: QuestsRepository,
    private readonly catalog: CatalogService,
    private readonly plans: DayPlansService,
    private readonly transactions: TransactionService,
    private readonly clock: ClockService,
  ) {}

  async list(query: ListQuestsQuery): Promise<QuestResponse[]> {
    if (query.day && query.undated) throw new ValidationError('QUEST_DAY_REQUIRED');
    if (query.day) {
      this.ensureValidDate(query.day);
      return (await this.quests.listByDay(query.day)).map((row) => toResponse(row));
    }
    if (query.undated) return (await this.quests.listUndated()).map((row) => toResponse(row));
    throw new ValidationError('QUEST_DAY_REQUIRED');
  }

  async findOne(id: number): Promise<QuestDetailResponse> {
    const row = await this.findExisting(id);
    const moves = await this.quests.listMoves(id);
    return toDetail(
      row,
      moves.map((m): QuestMoveResponse => ({
        id: m.id,
        from: m.from,
        to: m.to,
        on: m.on,
        estimateMin: m.estimateMin,
        priority: m.priority,
        reasonName: m.reason?.name ?? null,
        note: m.note,
        kind: m.kind,
      })),
    );
  }

  async create(dto: CreateQuestDto): Promise<QuestResponse> {
    const title = this.cleanTitle(dto.title);
    const date = dto.date ?? null;
    if (date) this.ensureValidDate(date);
    await this.ensureCatalog(dto.categoryId, dto.typeId);
    if (dto.priority) await this.ensurePriorityAllowed(date);
    const today = this.clock.today();
    const row = await this.quests.create({
      title,
      description: dto.description ?? '',
      reference: dto.reference ?? '',
      date,
      estimateMin: dto.estimateMin ?? null,
      categoryId: dto.categoryId ?? null,
      typeId: dto.typeId ?? null,
      priority: dto.priority ?? false,
      delivery: dto.delivery ?? false,
      attribute: dto.attribute ?? 'auto',
      position: (await this.quests.maxPosition()) + 1,
      createdOn: date && date < today ? date : today,
    });
    return toResponse(row);
  }

  async update(id: number, dto: UpdateQuestDto): Promise<QuestResponse> {
    const quest = await this.findExisting(id);
    const today = this.clock.today();
    const data: Prisma.QuestUncheckedUpdateInput = {};

    if (dto.title !== undefined) data.title = this.cleanTitle(dto.title);
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.reference !== undefined) data.reference = dto.reference;
    if (dto.estimateMin !== undefined) data.estimateMin = dto.estimateMin;
    if (dto.attribute !== undefined) data.attribute = dto.attribute;
    if (dto.categoryId !== undefined) data.categoryId = dto.categoryId;
    if (dto.typeId !== undefined) data.typeId = dto.typeId;
    await this.ensureCatalog(dto.categoryId, dto.typeId);

    // B4: concluída, a quest não muda Prioridade, Entrega nem data.
    const priorityChanges = dto.priority !== undefined && dto.priority !== quest.priority;
    const deliveryChanges = dto.delivery !== undefined && dto.delivery !== quest.delivery;
    const newDate = dto.date !== undefined ? dto.date : quest.date;
    const dateChanges = newDate !== quest.date;
    if (quest.doneOn && (priorityChanges || deliveryChanges || dateChanges)) {
      throw new BusinessRuleError('QUEST_DONE_LOCKED');
    }
    if (deliveryChanges) data.delivery = dto.delivery;
    if (newDate) this.ensureValidDate(newDate);

    let priority = quest.priority;
    let priorityDropped = false;
    if (priorityChanges && dto.priority) {
      if (quest.cancelled) throw new BusinessRuleError('QUEST_CANCELLED');
      await this.ensurePriorityAllowed(newDate, quest.id);
      priority = true;
    } else if (priorityChanges) {
      priority = false;
    }

    const row = await this.transactions.run(async (tx) => {
      if (dateChanges) {
        await this.quests.addMove(
          {
            questId: quest.id,
            from: quest.date,
            to: newDate,
            on: today,
            estimateMin: quest.estimateMin,
            priority: quest.priority,
            kind: 'reschedule',
          },
          tx,
        );
        data.date = newDate;
        // Prioridade que já existia vai para um dia cheio ou sem data: a quest fica, a prioridade sai.
        if (priority && quest.priority && (await this.isPriorityBlocked(newDate, quest.id, tx))) {
          priority = false;
          priorityDropped = true;
        }
      }
      data.priority = priority;
      let saved = await this.quests.update(id, data, tx);
      // Concluída: o atributo congelado acompanha título, categoria e tipo novos.
      if (saved.doneOn) {
        const earned = this.earnedFor(saved);
        if (earned !== saved.earnedAttribute) {
          saved = await this.quests.update(id, { earnedAttribute: earned }, tx);
        }
      }
      return saved;
    });
    return toResponse(row, priorityDropped);
  }

  async complete(id: number): Promise<QuestResponse> {
    const quest = await this.findExisting(id);
    if (quest.doneOn) throw new ConflictError('QUEST_ALREADY_DONE');
    if (quest.cancelled) throw new BusinessRuleError('QUEST_CANCELLED');
    const today = this.clock.today();
    let priorityDropped = false;

    const row = await this.transactions.run(async (tx) => {
      const data: Prisma.QuestUncheckedUpdateInput = {
        doneOn: today,
        doneAt: this.clock.now(),
        earnedAttribute: this.earnedFor(quest),
        xpBase: quest.xpBase ?? xpBase(quest.estimateMin),
      };
      // B3: concluir traz a quest para hoje com um movimento "completion" (não é adiamento).
      if (quest.date !== today) {
        await this.quests.addMove(
          {
            questId: quest.id,
            from: quest.date,
            to: today,
            on: today,
            estimateMin: quest.estimateMin,
            priority: quest.priority,
            kind: 'completion',
          },
          tx,
        );
        data.date = today;
        if (quest.priority && (await this.isPriorityBlocked(today, quest.id, tx))) {
          data.priority = false;
          priorityDropped = true;
        }
      }
      const done = await this.quests.update(id, data, tx);
      await this.plans.lock(today, await this.quests.priorityIds(today, tx), tx);
      return done;
    });
    return toResponse(row, priorityDropped);
  }

  async undo(id: number): Promise<QuestResponse> {
    const quest = await this.findExisting(id);
    if (!quest.doneOn) throw new BusinessRuleError('QUEST_NOT_DONE');
    let priorityDropped = false;

    const row = await this.transactions.run(async (tx) => {
      const data: Prisma.QuestUncheckedUpdateInput = {
        doneOn: null,
        doneAt: null,
        earnedAttribute: null,
      };
      // Devolve a data anterior à conclusão (a do último movimento "completion", que é apagado).
      const move = await this.quests.popCompletionMove(quest.id, tx);
      if (move) {
        data.date = move.from;
        if (quest.priority && (await this.isPriorityBlocked(move.from, quest.id, tx))) {
          data.priority = false;
          priorityDropped = true;
        }
      }
      return this.quests.update(id, data, tx);
    });
    return toResponse(row, priorityDropped);
  }

  async cancel(id: number): Promise<QuestResponse> {
    const quest = await this.findExisting(id);
    if (quest.doneOn) throw new BusinessRuleError('QUEST_DONE_LOCKED');
    if (quest.cancelled) throw new ConflictError('QUEST_ALREADY_CANCELLED');
    return toResponse(await this.quests.update(id, { cancelled: true }));
  }

  async reopen(id: number): Promise<QuestResponse> {
    const quest = await this.findExisting(id);
    if (!quest.cancelled) throw new BusinessRuleError('QUEST_NOT_CANCELLED');
    const dropPriority = quest.priority && (await this.isPriorityBlocked(quest.date, quest.id));
    const row = await this.quests.update(id, {
      cancelled: false,
      ...(dropPriority && { priority: false }),
    });
    return toResponse(row, dropPriority);
  }

  async move(id: number, dto: MoveQuestDto): Promise<QuestResponse> {
    const quest = await this.findExisting(id);
    if (quest.doneOn) throw new BusinessRuleError('QUEST_DONE_LOCKED');
    if (quest.cancelled) throw new BusinessRuleError('QUEST_CANCELLED');
    if (dto.date) this.ensureValidDate(dto.date);
    if (dto.date === quest.date) throw new BusinessRuleError('QUEST_SAME_DATE');
    if (dto.reasonId != null && !(await this.catalog.reasonExists(dto.reasonId))) {
      throw new NotFoundError('QUEST_REASON_NOT_FOUND');
    }
    const today = this.clock.today();
    let priorityDropped = false;

    const row = await this.transactions.run(async (tx) => {
      await this.quests.addMove(
        {
          questId: quest.id,
          from: quest.date,
          to: dto.date,
          on: today,
          estimateMin: quest.estimateMin,
          priority: quest.priority,
          reasonId: dto.reasonId,
          note: dto.note ?? '',
          kind: 'reschedule',
        },
        tx,
      );
      const data: Prisma.QuestUncheckedUpdateInput = { date: dto.date };
      if (quest.priority && (await this.isPriorityBlocked(dto.date, quest.id, tx))) {
        data.priority = false;
        priorityDropped = true;
      }
      return this.quests.update(id, data, tx);
    });
    return toResponse(row, priorityDropped);
  }

  /** Cria uma quest independente (sem histórico, sem prioridade), na mesma data. */
  async duplicate(id: number): Promise<QuestResponse> {
    const quest = await this.findExisting(id);
    const row = await this.quests.create({
      title: quest.title,
      description: quest.description,
      reference: quest.reference,
      date: quest.date,
      estimateMin: quest.estimateMin,
      categoryId: quest.categoryId,
      typeId: quest.typeId,
      priority: false,
      delivery: quest.delivery,
      attribute: quest.attribute,
      position: (await this.quests.maxPosition()) + 1,
      createdOn: this.clock.today(),
    });
    return toResponse(row);
  }

  /** Sobe ou desce a quest dentro da lista do dia (mesmo grupo: prioridades ou outras). */
  async reorder(id: number, dto: ReorderQuestDto): Promise<QuestResponse> {
    const quest = await this.findExisting(id);
    const group = await this.quests.listGroup(quest.date, quest.priority);
    const index = group.findIndex((q) => q.id === id);
    const neighbor = group[index + (dto.direction === 'up' ? -1 : 1)];
    if (!neighbor) return toResponse(quest);
    await this.transactions.run((tx) => this.quests.swapPositions(group[index], neighbor, tx));
    return toResponse(await this.findExisting(id));
  }

  /** Exclusão lógica: a quest some das listas, mas continua no banco. */
  async remove(id: number): Promise<void> {
    await this.findExisting(id);
    await this.quests.update(id, { removedAt: this.clock.now() });
  }

  /** Fatos de todas as quests, para o `ledger` do `@aether/domain`. */
  async facts(): Promise<QuestFact[]> {
    return (await this.quests.listAll()).map(toFact);
  }

  async listForDay(day: string | null): Promise<QuestResponse[]> {
    const rows = day ? await this.quests.listByDay(day) : await this.quests.listUndated();
    return rows.map((row) => toResponse(row));
  }

  // --- regras internas ---

  /** Atributo congelado na conclusão: só no modo automático. */
  private earnedFor(
    quest: Pick<QuestRow, 'title' | 'attribute' | 'category' | 'type'>,
  ): string | null {
    if (quest.attribute !== 'auto') return null;
    return (
      recommendAttribute({
        title: quest.title,
        categoryName: quest.category?.name ?? null,
        typeIndex: quest.type?.position ?? null,
      }) ?? 'none'
    );
  }

  private async findExisting(id: number): Promise<QuestRow> {
    const row = await this.quests.findById(id);
    if (!row) throw new NotFoundError('QUEST_NOT_FOUND');
    return row;
  }

  private cleanTitle(title: string): string {
    const clean = title.trim();
    if (!clean) throw new ValidationError('QUEST_TITLE_REQUIRED');
    return clean;
  }

  private ensureValidDate(date: string): void {
    if (!isValidDate(date)) throw new ValidationError('QUEST_DATE_INVALID');
  }

  private async ensureCatalog(
    categoryId: number | null | undefined,
    typeId: number | null | undefined,
  ): Promise<void> {
    if (categoryId != null && !(await this.catalog.categoryExists(categoryId))) {
      throw new NotFoundError('QUEST_CATEGORY_NOT_FOUND');
    }
    if (typeId != null && !(await this.catalog.typeExists(typeId))) {
      throw new NotFoundError('QUEST_TYPE_NOT_FOUND');
    }
  }

  /** Dia sem data não tem prioridade; dia com 3 prioridades não aceita mais. */
  private async ensurePriorityAllowed(date: string | null, exceptId?: number): Promise<void> {
    if (!date) throw new BusinessRuleError('QUEST_PRIORITY_NEEDS_DATE');
    if ((await this.quests.countPriorities(date, exceptId)) >= MAX_PRIORITIES) {
      throw new BusinessRuleError('QUEST_PRIORITY_LIMIT');
    }
  }

  private async isPriorityBlocked(
    date: string | null,
    exceptId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (!date) return true;
    return (await this.quests.countPriorities(date, exceptId, tx)) >= MAX_PRIORITIES;
  }
}
