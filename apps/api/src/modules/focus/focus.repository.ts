import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

const RUN_ID = 1;
/** Chave da trava das operações do cronômetro (`pg_advisory_xact_lock`). */
const RUN_LOCK_KEY = 4_041;

const runSelect = {
  questId: true,
  day: true,
  mode: true,
  isBreak: true,
  limitSec: true,
  startedAt: true,
  resumedAt: true,
  spentMs: true,
  pausedMs: true,
  pauses: true,
  pausedAt: true,
  offsetSec: true,
  checkpointAt: true,
} satisfies Prisma.ActiveRunSelect;

export type RunRow = Prisma.ActiveRunGetPayload<{ select: typeof runSelect }>;

const sessionSelect = {
  id: true,
  questId: true,
  day: true,
  startedAt: true,
  endedAt: true,
  plannedSec: true,
  effectiveSec: true,
  pausedSec: true,
  pauses: true,
  manual: true,
  interrupted: true,
  note: true,
  categoryId: true,
  typeId: true,
  quest: { select: { title: true } },
} satisfies Prisma.FocusSessionSelect;

export type SessionRow = Prisma.FocusSessionGetPayload<{ select: typeof sessionSelect }>;

export interface NewSession {
  questId: number;
  day: string;
  startedAt: Date;
  endedAt: Date;
  plannedSec: number;
  effectiveSec: number;
  pausedSec: number;
  pauses: number;
  manual: boolean;
  interrupted: boolean;
  note: string;
  categoryId: number | null;
  typeId: number | null;
}

@Injectable()
export class FocusRepository {
  constructor(private readonly prisma: PrismaService) {}

  // --- cronômetro em curso (linha única) ---

  /**
   * Serializa as operações do cronômetro: trava da transação no Postgres, solta no commit ou no
   * rollback. Duas operações ao mesmo tempo (clique duplo, fim do ciclo junto com Encerrar,
   * checkpoint na meia-noite) leem o run uma depois da outra, e a segunda já vê o que a primeira
   * gravou. Vale também para o início, quando ainda não existe linha para `FOR UPDATE` travar.
   */
  async lockRun(tx: Prisma.TransactionClient): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${RUN_LOCK_KEY}::bigint)`;
  }

  findRun(tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).activeRun.findUnique({ where: { id: RUN_ID }, select: runSelect });
  }

  createRun(data: RunRow, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).activeRun.create({
      data: {
        id: RUN_ID,
        questId: data.questId,
        day: data.day,
        mode: data.mode,
        isBreak: data.isBreak,
        limitSec: data.limitSec,
        startedAt: data.startedAt,
        resumedAt: data.resumedAt,
        spentMs: data.spentMs,
        pausedMs: data.pausedMs,
        pauses: data.pauses,
        pausedAt: data.pausedAt,
        offsetSec: data.offsetSec,
        checkpointAt: data.checkpointAt,
      },
      select: runSelect,
    });
  }

  updateRun(data: Partial<RunRow>, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).activeRun.update({
      where: { id: RUN_ID },
      data,
      select: runSelect,
    });
  }

  async deleteRun(tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.prisma).activeRun.deleteMany({ where: { id: RUN_ID } });
  }

  // --- sessões registradas ---

  findSession(id: number, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).focusSession.findUnique({ where: { id }, select: sessionSelect });
  }

  listSessions(filter: { day?: string; questId?: number; categoryId?: number }) {
    return this.prisma.focusSession.findMany({
      where: {
        ...(filter.day !== undefined && { day: filter.day }),
        ...(filter.questId !== undefined && { questId: filter.questId }),
        ...(filter.categoryId !== undefined && { categoryId: filter.categoryId }),
      },
      select: sessionSelect,
      orderBy: [{ day: 'desc' }, { startedAt: 'desc' }, { id: 'desc' }],
    });
  }

  /** Sessões pelos ids, da mais recente para a mais antiga. */
  listSessionsByIds(ids: number[]) {
    return this.prisma.focusSession.findMany({
      where: { id: { in: ids } },
      select: sessionSelect,
      orderBy: [{ day: 'desc' }, { startedAt: 'desc' }, { id: 'desc' }],
    });
  }

  /** Faixas ocupadas do dia (início e fim), sem contar `exceptId`. */
  listDayBlocks(day: string, exceptId?: number, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).focusSession.findMany({
      where: { day, ...(exceptId !== undefined && { id: { not: exceptId } }) },
      select: { startedAt: true, endedAt: true },
    });
  }

  /** Fatos das sessões para o `ledger` (dia, segundos e categoria). */
  listFacts(tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).focusSession.findMany({
      select: { day: true, effectiveSec: true, categoryId: true },
    });
  }

  async sumDay(day: string): Promise<number> {
    const result = await this.prisma.focusSession.aggregate({
      where: { day },
      _sum: { effectiveSec: true },
    });
    return result._sum.effectiveSec ?? 0;
  }

  createSession(data: NewSession, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).focusSession.create({
      data: {
        questId: data.questId,
        day: data.day,
        startedAt: data.startedAt,
        endedAt: data.endedAt,
        plannedSec: data.plannedSec,
        effectiveSec: data.effectiveSec,
        pausedSec: data.pausedSec,
        pauses: data.pauses,
        manual: data.manual,
        interrupted: data.interrupted,
        note: data.note,
        categoryId: data.categoryId,
        typeId: data.typeId,
      },
      select: sessionSelect,
    });
  }

  updateSession(id: number, data: Omit<NewSession, 'manual'>, tx?: Prisma.TransactionClient) {
    return (tx ?? this.prisma).focusSession.update({
      where: { id },
      data: {
        questId: data.questId,
        day: data.day,
        startedAt: data.startedAt,
        endedAt: data.endedAt,
        plannedSec: data.plannedSec,
        effectiveSec: data.effectiveSec,
        pausedSec: data.pausedSec,
        pauses: data.pauses,
        manual: true,
        interrupted: data.interrupted,
        note: data.note,
        categoryId: data.categoryId,
        typeId: data.typeId,
      },
      select: sessionSelect,
    });
  }

  async deleteSession(id: number, tx?: Prisma.TransactionClient): Promise<void> {
    await (tx ?? this.prisma).focusSession.delete({ where: { id } });
  }
}
