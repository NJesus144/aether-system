import {
  add,
  isValidDate,
  recommendAttribute,
  xpBase,
  type AttributeKey,
  type QuestFact,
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
import { DayPlansService } from '../days/day-plans.service.js';
import { SeriesService, type SeriesModel } from '../series/series.service.js';
import type { CreateQuestDto } from './dto/create-quest.dto.js';
import type { ListQuestsQuery } from './dto/list-quests.query.js';
import type { MoveQuestDto } from './dto/move-quest.dto.js';
import type {
  QuestDetailResponse,
  QuestMoveResponse,
  QuestResponse,
} from './dto/quest.response.js';
import { MAX_PRIORITIES, type RecurrenceFrequency } from './dto/quest-fields.js';
import type { ReorderQuestDto } from './dto/reorder-quest.dto.js';
import type { UpdateQuestDto } from './dto/update-quest.dto.js';
import { attributeOf, toDetail, toFact, toResponse } from './quest.mapper.js';
import { QuestsRepository, type QuestRow } from './quests.repository.js';

export { MAX_PRIORITIES };

/**
 * Por que a quest está saindo do plano:
 * - `close`: concluir, cancelar ou excluir (o foco em curso nela é encerrado e o tempo salvo antes);
 * - `move`: mudar a data ou pular a ocorrência (recusado enquanto ela estiver em foco).
 */
export type QuestClosing = 'close' | 'move';

/** Registrado por outro módulo (o foco) para agir antes de a quest sair do plano. */
export type QuestClosingHandler = (questId: number, reason: QuestClosing) => Promise<void>;

/** Modelo da série a partir do estado final da quest. */
function modelOf(row: QuestRow): SeriesModel {
  return {
    title: row.title,
    description: row.description,
    reference: row.reference,
    estimateMin: row.estimateMin,
    categoryId: row.categoryId,
    typeId: row.typeId,
    priority: row.priority,
    delivery: row.delivery,
    attribute: row.attribute,
  };
}

@Injectable()
export class QuestsService {
  private readonly closingHandlers: QuestClosingHandler[] = [];

  constructor(
    private readonly quests: QuestsRepository,
    private readonly catalog: CatalogService,
    private readonly plans: DayPlansService,
    private readonly transactions: TransactionService,
    private readonly clock: ClockService,
    private readonly series: SeriesService,
  ) {}

  /**
   * O módulo de foco depende deste; para não criar dependência circular, ele se registra aqui
   * (ex.: fechar a sessão em curso antes de concluir a quest).
   */
  onClosing(handler: QuestClosingHandler): void {
    this.closingHandlers.push(handler);
  }

  async list(query: ListQuestsQuery): Promise<QuestResponse[]> {
    if ([query.day, query.undated, query.open].filter(Boolean).length > 1) {
      throw new ValidationError('QUEST_DAY_REQUIRED');
    }
    if (query.open) {
      return (await this.quests.listOpenUntil(this.clock.today())).map((row) => toResponse(row));
    }
    if (query.day) {
      this.ensureValidDate(query.day);
      await this.series.materializeDay(query.day);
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
    const recurrence = dto.recurrence ?? null;
    const weekdays = recurrence ? this.series.validate(recurrence, date) : [];
    const data = {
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
    };
    if (!recurrence || !date) return toResponse(await this.quests.create(data));

    // B15: série e primeira ocorrência nascem juntas; se a data é passada, os dias até hoje também.
    const row = await this.transactions.run(async (tx) => {
      const seriesId = await this.series.create(
        recurrence,
        weekdays,
        date,
        {
          title: data.title,
          description: data.description,
          reference: data.reference,
          estimateMin: data.estimateMin,
          categoryId: data.categoryId,
          typeId: data.typeId,
          priority: data.priority,
          delivery: data.delivery,
          attribute: data.attribute,
        },
        tx,
      );
      const first = await this.quests.create({ ...data, seriesId, occasion: date }, tx);
      if (date < today) await this.series.generate(seriesId, add(date, 1), today, tx);
      return first;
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
    await this.ensureCatalog(dto.categoryId, dto.typeId, quest);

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
    if (dateChanges) await this.closing(quest.id, 'move');

    // Recorrência: numa ocorrência só vale "esta e as futuras" (ou tornar avulsa em recorrente).
    const scope = dto.scope ?? 'single';
    const endsSeries = quest.seriesId !== null && scope === 'future';
    // Em "esta e as futuras", `recurrence` ausente mantém a regra da série antiga; só `null` a encerra.
    const kept =
      quest.series && dto.recurrence === undefined
        ? {
            frequency: quest.series.frequency as RecurrenceFrequency,
            ...(quest.series.frequency === 'days' && { weekdays: quest.series.weekdays }),
          }
        : null;
    const recurrence = endsSeries
      ? dto.recurrence === undefined
        ? kept
        : dto.recurrence
      : quest.seriesId === null
        ? (dto.recurrence ?? null)
        : null;
    const weekdays = recurrence ? this.series.validate(recurrence, newDate) : [];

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
      if (endsSeries && quest.seriesId !== null) {
        // B9: a série antiga termina em min(nova data, ocorrência) e as pendentes dali em diante saem,
        // para a série nova gerar as suas sem duplicar. Esta quest deixa a série antiga.
        const occasion = quest.occasion ?? quest.date ?? today;
        const cutoff = newDate && newDate < occasion ? newDate : occasion;
        await this.series.endAt(
          quest.seriesId,
          cutoff,
          { inclusive: true, exceptQuestId: quest.id },
          tx,
        );
        data.seriesId = null;
        data.occasion = null;
      }
      let saved = await this.quests.update(id, data, tx);
      // Concluída: o atributo congelado acompanha título, categoria e tipo novos.
      if (saved.doneOn) {
        const earned = this.earnedFor(saved);
        if (earned !== saved.earnedAttribute) {
          saved = await this.quests.update(id, { earnedAttribute: earned }, tx);
        }
      }
      if (recurrence && newDate) {
        const seriesId = await this.series.create(
          recurrence,
          weekdays,
          newDate,
          modelOf(saved),
          tx,
        );
        saved = await this.quests.update(id, { seriesId, occasion: newDate }, tx);
        if (newDate < today) await this.series.generate(seriesId, add(newDate, 1), today, tx);
      }
      return saved;
    });
    return toResponse(row, priorityDropped);
  }

  async complete(id: number): Promise<QuestResponse> {
    const quest = await this.findExisting(id);
    if (quest.doneOn) throw new ConflictError('QUEST_ALREADY_DONE');
    if (quest.cancelled) throw new BusinessRuleError('QUEST_CANCELLED');
    // Concluir durante o foco fecha antes o tempo da sessão.
    await this.closing(quest.id, 'close');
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
    await this.closing(quest.id, 'close');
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
    await this.closing(quest.id, 'move');
    if (dto.reasonId != null) await this.ensureReasonUsable(dto.reasonId);
    const today = this.clock.today();
    const moved = await this.transactions.run((tx) =>
      this.reschedule(quest, dto.date, { on: today, reasonId: dto.reasonId, note: dto.note }, tx),
    );
    return toResponse(moved.row, moved.priorityDropped);
  }

  /**
   * Muda a data de uma quest pendente e grava o movimento (`reschedule`) com motivo e nota.
   * Se o destino já tem 3 prioridades (ou não tem data), a prioridade sai e `priorityDropped` avisa.
   */
  async reschedule(
    quest: QuestRow,
    date: string | null,
    meta: { on: string; reasonId?: number | null; note?: string },
    tx: Prisma.TransactionClient,
  ): Promise<{ row: QuestRow; priorityDropped: boolean }> {
    let priorityDropped = false;
    await this.quests.addMove(
      {
        questId: quest.id,
        from: quest.date,
        to: date,
        on: meta.on,
        estimateMin: quest.estimateMin,
        priority: quest.priority,
        reasonId: meta.reasonId,
        note: meta.note ?? '',
        kind: 'reschedule',
      },
      tx,
    );
    const data: Prisma.QuestUncheckedUpdateInput = { date };
    if (quest.priority && (await this.isPriorityBlocked(date, quest.id, tx))) {
      data.priority = false;
      priorityDropped = true;
    }
    return { row: await this.quests.update(quest.id, data, tx), priorityDropped };
  }

  /** Cancela uma quest pendente dentro de uma transação (a revisão do dia). */
  cancelIn(id: number, tx: Prisma.TransactionClient): Promise<QuestRow> {
    return this.quests.update(id, { cancelled: true }, tx);
  }

  /** Quests pendentes (não concluídas nem canceladas) de um dia, lidas dentro da transação. */
  pendingOn(day: string, tx?: Prisma.TransactionClient): Promise<QuestRow[]> {
    return this.quests.listPendingOn(day, tx);
  }

  /** Quests que saíram do dia por um movimento (adiadas ou transferidas), para o resumo. */
  movedFrom(day: string): Promise<{ id: number; title: string; deferred: boolean }[]> {
    return this.quests.listMovedFrom(day).then((rows) =>
      rows.map((r) => ({
        id: r.id,
        title: r.title,
        deferred: r.moves.some(
          (m) => m.kind === 'reschedule' && m.from === day && m.to !== null && m.to > day,
        ),
      })),
    );
  }

  /** Antes de a quest sair do plano (move: recusa se estiver em foco; close: salva o tempo). */
  beforeLeaving(id: number, reason: QuestClosing): Promise<void> {
    return this.closing(id, reason);
  }

  /** Fixa o plano do dia (D6) com as prioridades vigentes, dentro de uma transação. */
  async lockPlan(day: string, tx: Prisma.TransactionClient): Promise<void> {
    await this.plans.lock(day, await this.quests.priorityIds(day, tx), tx);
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

  /** B16: grava o dia em `skip` da série e remove a ocorrência, que não volta a ser gerada. */
  async skip(id: number): Promise<void> {
    const quest = await this.findExisting(id);
    if (quest.seriesId === null || !quest.occasion)
      throw new BusinessRuleError('QUEST_NOT_RECURRING');
    if (quest.doneOn) throw new BusinessRuleError('QUEST_DONE_LOCKED');
    await this.closing(quest.id, 'move');
    const { seriesId, occasion } = { seriesId: quest.seriesId, occasion: quest.occasion };
    await this.transactions.run(async (tx) => {
      await this.series.skipDay(seriesId, occasion, tx);
      await this.quests.update(id, { removedAt: this.clock.now() }, tx);
    });
  }

  /** Encerra a série nesta ocorrência: as futuras pendentes e sem tempo saem; o resto fica. */
  async endSeries(id: number): Promise<void> {
    const quest = await this.findExisting(id);
    if (quest.seriesId === null || !quest.occasion)
      throw new BusinessRuleError('QUEST_NOT_RECURRING');
    const { seriesId, occasion } = { seriesId: quest.seriesId, occasion: quest.occasion };
    await this.transactions.run((tx) =>
      this.series.endAt(seriesId, occasion, { inclusive: false }, tx),
    );
  }

  /** Exclusão lógica: a quest some das listas, mas continua no banco. */
  async remove(id: number): Promise<void> {
    await this.findExisting(id);
    await this.closing(id, 'close');
    await this.quests.update(id, { removedAt: this.clock.now() });
  }

  /** Fatos de todas as quests, para o `ledger` do `@aether/domain`. */
  async facts(tx?: Prisma.TransactionClient): Promise<QuestFact[]> {
    return (await this.quests.listAll(tx)).map(toFact);
  }

  /** Pontos de atributo: um por quest concluída, no atributo efetivo (congelado na conclusão). */
  async attributeTotals(tx?: Prisma.TransactionClient): Promise<Record<AttributeKey, number>> {
    const totals: Record<AttributeKey, number> = { STR: 0, INT: 0, FE: 0 };
    for (const row of await this.quests.listAll(tx)) {
      if (!row.doneOn || row.cancelled) continue;
      const key = attributeOf(row);
      if (key) totals[key] += 1;
    }
    return totals;
  }

  /** Quests concluídas (não canceladas), da conclusão mais recente à mais antiga. */
  async completed(): Promise<QuestResponse[]> {
    const rows = (await this.quests.listAll()).filter((row) => row.doneOn && !row.cancelled);
    rows.sort(
      (a, b) =>
        b.doneOn!.localeCompare(a.doneOn!) ||
        (b.doneAt?.getTime() ?? 0) - (a.doneAt?.getTime() ?? 0) ||
        b.id - a.id,
    );
    return rows.map((row) => toResponse(row));
  }

  async listForDay(day: string | null): Promise<QuestResponse[]> {
    if (day) await this.series.materializeDay(day);
    const rows = day ? await this.quests.listByDay(day) : await this.quests.listUndated();
    return rows.map((row) => toResponse(row));
  }

  /** A quest (não removida) ou nulo. */
  async find(id: number): Promise<QuestResponse | null> {
    const row = await this.quests.findById(id);
    return row ? toResponse(row) : null;
  }

  /**
   * Primeira atividade numa quest (foco ou tempo registrado): fixa o plano do dia `day` e congela
   * a XP base da quest.
   */
  async markActivity(id: number, day: string, tx?: Prisma.TransactionClient): Promise<void> {
    const quest = await this.quests.findById(id, tx);
    if (quest && quest.xpBase === null) {
      await this.quests.freezeXpBase(id, xpBase(quest.estimateMin), tx);
    }
    await this.plans.lock(day, await this.quests.priorityIds(day, tx), tx);
  }

  // --- regras internas ---

  private async closing(questId: number, reason: QuestClosing): Promise<void> {
    for (const handler of this.closingHandlers) await handler(questId, reason);
  }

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

  /** Categoria e tipo precisam existir; os arquivados só continuam valendo onde já estavam. */
  private async ensureCatalog(
    categoryId: number | null | undefined,
    typeId: number | null | undefined,
    current?: { categoryId: number | null; typeId: number | null },
  ): Promise<void> {
    if (categoryId != null) {
      const status = await this.catalog.categoryStatus(categoryId);
      if (status === 'missing') throw new NotFoundError('QUEST_CATEGORY_NOT_FOUND');
      if (status === 'archived' && categoryId !== current?.categoryId) {
        throw new BusinessRuleError('QUEST_CATEGORY_ARCHIVED');
      }
    }
    if (typeId != null) {
      const status = await this.catalog.typeStatus(typeId);
      if (status === 'missing') throw new NotFoundError('QUEST_TYPE_NOT_FOUND');
      if (status === 'archived' && typeId !== current?.typeId) {
        throw new BusinessRuleError('QUEST_TYPE_ARCHIVED');
      }
    }
  }

  /** Motivo de um reagendamento: precisa existir e estar ativo (arquivado não aceita novos usos). */
  private async ensureReasonUsable(reasonId: number): Promise<void> {
    const status = await this.catalog.reasonStatus(reasonId);
    if (status === 'missing') throw new NotFoundError('QUEST_REASON_NOT_FOUND');
    if (status === 'archived') throw new BusinessRuleError('QUEST_REASON_ARCHIVED');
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
