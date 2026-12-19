import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

const seriesSelect = {
  id: true,
  frequency: true,
  weekdays: true,
  first: true,
  until: true,
  skip: true,
  title: true,
  description: true,
  reference: true,
  estimateMin: true,
  categoryId: true,
  typeId: true,
  priority: true,
  delivery: true,
  attribute: true,
} satisfies Prisma.SeriesSelect;

export type SeriesRow = Prisma.SeriesGetPayload<{ select: typeof seriesSelect }>;

export interface NewOccurrence {
  seriesId: number;
  occasion: string;
  priority: boolean;
  position: number;
  createdOn: string;
}

const db = (prisma: PrismaService, tx?: Prisma.TransactionClient) => tx ?? prisma;

@Injectable()
export class SeriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: Prisma.SeriesUncheckedCreateInput, tx?: Prisma.TransactionClient) {
    return db(this.prisma, tx).series.create({ data, select: seriesSelect });
  }

  findById(id: number, tx?: Prisma.TransactionClient) {
    return db(this.prisma, tx).series.findUnique({ where: { id }, select: seriesSelect });
  }

  update(id: number, data: Prisma.SeriesUncheckedUpdateInput, tx?: Prisma.TransactionClient) {
    return db(this.prisma, tx).series.update({ where: { id }, data, select: seriesSelect });
  }

  /** Séries que podem ter ocorrência entre `from` e `to` (inclusive). */
  listOverlapping(from: string, to: string, tx?: Prisma.TransactionClient) {
    return db(this.prisma, tx).series.findMany({
      where: { first: { lte: to }, OR: [{ until: null }, { until: { gt: from } }] },
      select: seriesSelect,
      orderBy: { id: 'asc' },
    });
  }

  async maxPosition(tx?: Prisma.TransactionClient): Promise<number> {
    const result = await db(this.prisma, tx).quest.aggregate({ _max: { position: true } });
    return result._max.position ?? 0;
  }

  /** Pares `seriesId|occasion` que já existem no intervalo, inclusive os removidos (uma consulta). */
  async existingOccurrences(
    seriesIds: number[],
    from: string,
    to: string,
    tx?: Prisma.TransactionClient,
  ): Promise<Set<string>> {
    const rows = await db(this.prisma, tx).quest.findMany({
      where: { seriesId: { in: seriesIds }, occasion: { gte: from, lte: to } },
      select: { seriesId: true, occasion: true },
    });
    return new Set(rows.map((r) => `${r.seriesId}|${r.occasion}`));
  }

  /** Prioridades vigentes por dia, de `from` a `to` (uma consulta para o intervalo todo). */
  async countPrioritiesByDay(
    from: string,
    to: string,
    tx?: Prisma.TransactionClient,
  ): Promise<Map<string, number>> {
    const rows = await db(this.prisma, tx).quest.groupBy({
      by: ['date'],
      where: {
        date: { gte: from, lte: to },
        priority: true,
        cancelled: false,
        removedAt: null,
      },
      _count: { _all: true },
    });
    return new Map(rows.flatMap((r) => (r.date ? [[r.date, r._count._all] as const] : [])));
  }

  /**
   * Gera as ocorrências que ainda não existem, numa só ida ao banco. A identidade é
   * `(seriesId, occasion)` e o índice único resolve a disputa entre requisições simultâneas;
   * ocorrência removida também conta como existente.
   */
  async insertOccurrences(
    series: SeriesRow,
    occurrences: NewOccurrence[],
    tx?: Prisma.TransactionClient,
  ): Promise<number> {
    if (occurrences.length === 0) return 0;
    const result = await db(this.prisma, tx).quest.createMany({
      data: occurrences.map((occurrence) => ({
        title: series.title,
        description: series.description,
        reference: series.reference,
        date: occurrence.occasion,
        estimateMin: series.estimateMin,
        categoryId: series.categoryId,
        typeId: series.typeId,
        priority: occurrence.priority,
        delivery: series.delivery,
        attribute: series.attribute,
        position: occurrence.position,
        createdOn: occurrence.createdOn,
        seriesId: occurrence.seriesId,
        occasion: occurrence.occasion,
      })),
      skipDuplicates: true,
    });
    return result.count;
  }

  /** Remove (lógico) as ocorrências pendentes e sem atividade registrada da série. */
  async removePending(
    seriesId: number,
    occasion: Prisma.StringFilter,
    removedAt: Date,
    exceptQuestId: number | undefined,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.quest.updateMany({
      where: {
        seriesId,
        occasion,
        doneOn: null,
        // sem atividade: a primeira (foco ou tempo) congela o XP base; e sem tempo registrado
        xpBase: null,
        sessions: { none: {} },
        runs: { none: {} },
        removedAt: null,
        ...(exceptQuestId !== undefined && { id: { not: exceptQuestId } }),
      },
      data: { removedAt },
    });
  }
}
