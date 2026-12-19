import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

const questSelect = {
  id: true,
  title: true,
  description: true,
  reference: true,
  date: true,
  estimateMin: true,
  categoryId: true,
  typeId: true,
  priority: true,
  delivery: true,
  attribute: true,
  earnedAttribute: true,
  doneOn: true,
  doneAt: true,
  cancelled: true,
  xpBase: true,
  position: true,
  createdOn: true,
  seriesId: true,
  occasion: true,
  series: { select: { frequency: true, weekdays: true } },
  category: { select: { name: true, color: true } },
  type: { select: { name: true, position: true } },
  moves: { select: { from: true, to: true, kind: true } },
  // tempo registrado (sessões de foco e tempo manual)
  sessions: { select: { effectiveSec: true } },
} satisfies Prisma.QuestSelect;

export type QuestRow = Prisma.QuestGetPayload<{ select: typeof questSelect }>;

const moveSelect = {
  id: true,
  from: true,
  to: true,
  on: true,
  estimateMin: true,
  priority: true,
  note: true,
  kind: true,
  reason: { select: { name: true } },
} satisfies Prisma.QuestMoveSelect;

export interface NewQuest {
  title: string;
  description: string;
  reference: string;
  date: string | null;
  estimateMin: number | null;
  categoryId: number | null;
  typeId: number | null;
  priority: boolean;
  delivery: boolean;
  attribute: string;
  position: number;
  createdOn: string;
  seriesId?: number;
  occasion?: string;
}

export interface NewMove {
  questId: number;
  from: string | null;
  to: string | null;
  on: string;
  estimateMin: number | null;
  priority: boolean;
  reasonId?: number | null;
  note?: string;
  kind: 'reschedule' | 'completion';
}

const live = { removedAt: null } as const;
const order = [{ position: 'asc' }, { id: 'asc' }] as const;

@Injectable()
export class QuestsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: number, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).quest.findFirst({ where: { id, ...live }, select: questSelect });
  }

  listByDay(day: string) {
    return this.prisma.quest.findMany({
      where: { date: day, ...live },
      select: questSelect,
      orderBy: [...order],
    });
  }

  listUndated() {
    return this.prisma.quest.findMany({
      where: { date: null, ...live },
      select: questSelect,
      orderBy: [...order],
    });
  }

  /** Abertas (não concluídas nem canceladas) com data até `today` ou sem data. */
  listOpenUntil(today: string) {
    return this.prisma.quest.findMany({
      where: {
        ...live,
        doneOn: null,
        cancelled: false,
        OR: [{ date: null }, { date: { lte: today } }],
      },
      select: questSelect,
      orderBy: [{ date: { sort: 'desc', nulls: 'last' } }, ...order],
    });
  }

  /** Pendentes do dia: não concluídas, não canceladas, não removidas. */
  listPendingOn(day: string, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).quest.findMany({
      where: { date: day, doneOn: null, cancelled: false, ...live },
      select: questSelect,
      orderBy: [...order],
    });
  }

  /** Quests que hoje estão em outra data mas já tiveram um movimento saindo de `day`. */
  listMovedFrom(day: string) {
    return this.prisma.quest.findMany({
      where: {
        ...live,
        OR: [{ date: null }, { date: { not: day } }],
        moves: { some: { from: day, kind: 'reschedule' } },
      },
      select: questSelect,
      orderBy: [...order],
    });
  }

  /** Todas as quests não removidas (para calcular o progresso). */
  listAll(tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).quest.findMany({ where: live, select: questSelect });
  }

  /** Quests do mesmo grupo de ordenação (mesmo dia e mesma condição de prioridade). */
  listGroup(date: string | null, priority: boolean) {
    return this.prisma.quest.findMany({
      where: { date, priority, ...live },
      select: { id: true, position: true },
      orderBy: [...order],
    });
  }

  async maxPosition(tx?: Prisma.TransactionClient): Promise<number> {
    const result = await (tx ?? this.prisma).quest.aggregate({ _max: { position: true } });
    return result._max.position ?? 0;
  }

  /** Quantas prioridades vigentes (não canceladas) o dia tem, sem contar `exceptId`. */
  countPriorities(day: string, exceptId?: number, tx?: Prisma.TransactionClient): Promise<number> {
    return (tx ?? this.prisma).quest.count({
      where: {
        date: day,
        priority: true,
        cancelled: false,
        ...live,
        ...(exceptId !== undefined && { id: { not: exceptId } }),
      },
    });
  }

  async priorityIds(day: string, tx?: Prisma.TransactionClient): Promise<number[]> {
    const rows = await (tx ?? this.prisma).quest.findMany({
      where: { date: day, priority: true, cancelled: false, ...live },
      select: { id: true },
      orderBy: [...order],
    });
    return rows.map((r) => r.id);
  }

  create(data: NewQuest, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).quest.create({ data, select: questSelect });
  }

  update(id: number, data: Prisma.QuestUncheckedUpdateInput, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).quest.update({ where: { id }, data, select: questSelect });
  }

  async swapPositions(
    a: { id: number; position: number },
    b: { id: number; position: number },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.quest.update({ where: { id: a.id }, data: { position: b.position } });
    await tx.quest.update({ where: { id: b.id }, data: { position: a.position } });
  }

  async addMove(move: NewMove, tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.prisma).questMove.create({
      data: {
        questId: move.questId,
        from: move.from,
        to: move.to,
        on: move.on,
        estimateMin: move.estimateMin,
        priority: move.priority,
        reasonId: move.reasonId ?? null,
        note: move.note ?? '',
        kind: move.kind,
      },
    });
  }

  /** Congela a XP base na primeira atividade (início do foco ou tempo registrado). */
  async freezeXpBase(id: number, base: number, tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.prisma).quest.updateMany({
      where: { id, xpBase: null },
      data: { xpBase: base },
    });
  }

  listMoves(questId: number) {
    return this.prisma.questMove.findMany({
      where: { questId },
      select: moveSelect,
      orderBy: { id: 'asc' },
    });
  }

  /** Apaga e devolve o último movimento `completion` da quest (usado ao desfazer a conclusão). */
  async popCompletionMove(questId: number, tx: Prisma.TransactionClient) {
    const move = await tx.questMove.findFirst({
      where: { questId, kind: 'completion' },
      orderBy: { id: 'desc' },
      select: { id: true, from: true },
    });
    if (move) await tx.questMove.delete({ where: { id: move.id } });
    return move;
  }
}
