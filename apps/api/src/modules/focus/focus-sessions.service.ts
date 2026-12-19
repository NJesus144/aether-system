import {
  DAY_SECONDS,
  firstFree,
  freeSlot,
  isValidDate,
  MANUAL_DEFAULT_START,
  overlaps,
  pad,
  partMs,
  runPaused,
  secondsOfDay,
  zonedTime,
  type Block,
  type SessionFact,
} from '@aether/domain';
import { Injectable } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import { BusinessRuleError, NotFoundError, ValidationError } from '../../common/errors/index.js';
import { TransactionService } from '../../database/transaction.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { QuestsService } from '../quests/quests.service.js';
import type { FocusSessionResponse } from './dto/focus-session.response.js';
import type { ListSessionsQuery } from './dto/list-sessions.query.js';
import type { ManualSessionDto } from './dto/manual-session.dto.js';
import type { UpdateSessionDto } from './dto/update-session.dto.js';
import { FocusRepository, type RunRow, type SessionRow } from './focus.repository.js';

/** Uma parte do cronômetro a gravar como sessão. */
export interface RunPart {
  questId: number;
  day: string;
  startedAt: Date;
  effectiveSec: number;
  pausedSec: number;
  pauses: number;
  plannedSec: number;
  interrupted: boolean;
}

/** O relógio do cronômetro em milissegundos (formato do `@aether/domain`). */
export function runClock(run: RunRow) {
  return {
    offsetSec: run.offsetSec,
    spentMs: run.spentMs,
    resumedAt: run.resumedAt?.getTime() ?? null,
    pausedMs: run.pausedMs,
    pausedAt: run.pausedAt?.getTime() ?? null,
  };
}

const hhmm = (seconds: number) =>
  `${pad(Math.floor(seconds / 3600) % 24)}:${pad(Math.floor((seconds % 3600) / 60))}`;

/**
 * Sessões registradas: gravação das partes do cronômetro, tempo manual, correção e remoção.
 * B14: sessões do mesmo dia não se sobrepõem (contando a sessão em curso).
 */
@Injectable()
export class FocusSessionsService {
  constructor(
    private readonly focus: FocusRepository,
    private readonly quests: QuestsService,
    private readonly transactions: TransactionService,
    private readonly clock: ClockService,
  ) {}

  async list(query: ListSessionsQuery): Promise<FocusSessionResponse[]> {
    if (query.day === undefined && query.questId === undefined && query.categoryId === undefined) {
      throw new ValidationError('FOCUS_FILTER_REQUIRED');
    }
    if (query.day !== undefined) this.ensureValidDay(query.day);
    const rows = await this.focus.listSessions({
      day: query.day,
      questId: query.questId,
      categoryId: query.categoryId,
    });
    return rows.map((row) => this.toResponse(row));
  }

  /** As sessões com os ids dados (o Dashboard lista as do período), da mais recente à mais antiga. */
  async listByIds(ids: number[]): Promise<FocusSessionResponse[]> {
    if (!ids.length) return [];
    const rows = await this.focus.listSessionsByIds(ids);
    return rows.map((row) => this.toResponse(row));
  }

  /** Tempo manual: entra no tempo efetivo e fica marcado como manual. */
  async create(dto: ManualSessionDto): Promise<FocusSessionResponse> {
    const today = this.clock.today();
    this.ensureManualDay(dto.day, today);
    const seconds = dto.minutes * 60;
    const row = await this.transactions.run(async (tx) => {
      await this.focus.lockRun(tx);
      const run = await this.focus.findRun(tx);
      // Corrigir a sessão recuperada: o registro substitui o cronômetro (que não entra nos blocos).
      const replacing = dto.replaceRun && run ? run : null;
      const quest = await this.eligibleQuest(dto.questId, today, replacing?.questId);
      const blocks = await this.blocks(dto.day, replacing ? null : run, undefined, tx);
      const start = this.placeManual(blocks, dto.start ?? null, seconds);
      if (replacing) await this.focus.deleteRun(tx);
      const created = await this.focus.createSession(
        {
          questId: quest.id,
          day: dto.day,
          startedAt: this.at(dto.day, start),
          endedAt: this.at(dto.day, start + seconds),
          plannedSec: 0,
          effectiveSec: seconds,
          pausedSec: 0,
          pauses: 0,
          manual: true,
          interrupted: false,
          note: dto.note ?? '',
          categoryId: quest.categoryId,
          typeId: quest.typeId,
        },
        tx,
      );
      await this.quests.markActivity(quest.id, dto.day, tx);
      return created;
    });
    return this.toResponse(row);
  }

  /** Corrigir registro: a sessão vira um registro manual com os valores novos. */
  async update(id: number, dto: UpdateSessionDto): Promise<FocusSessionResponse> {
    const today = this.clock.today();
    const existing = await this.findExisting(id);
    const day = dto.day ?? existing.day;
    this.ensureManualDay(day, today);
    const questId = dto.questId ?? existing.questId;
    if (questId === null) throw new NotFoundError('QUEST_NOT_FOUND');
    const seconds = (dto.minutes ?? Math.max(1, Math.ceil(existing.effectiveSec / 60))) * 60;
    const start =
      dto.start === undefined
        ? hhmm(secondsOfDay(this.clock.timeZone(), existing.startedAt))
        : dto.start;
    const row = await this.transactions.run(async (tx) => {
      await this.focus.lockRun(tx);
      const quest = await this.eligibleQuest(questId, today, existing.questId);
      const blocks = await this.blocks(day, await this.focus.findRun(tx), id, tx);
      const at = this.placeManual(blocks, start, seconds);
      const saved = await this.focus.updateSession(
        id,
        {
          questId: quest.id,
          day,
          startedAt: this.at(day, at),
          endedAt: this.at(day, at + seconds),
          plannedSec: 0,
          effectiveSec: seconds,
          pausedSec: 0,
          pauses: 0,
          interrupted: false,
          note: dto.note ?? existing.note,
          categoryId: quest.categoryId,
          typeId: quest.typeId,
        },
        tx,
      );
      await this.quests.markActivity(quest.id, day, tx);
      return saved;
    });
    return this.toResponse(row);
  }

  async remove(id: number): Promise<void> {
    await this.findExisting(id);
    await this.focus.deleteSession(id);
  }

  /**
   * Grava uma parte do cronômetro no horário real; se ele estiver ocupado, no primeiro horário
   * livre do dia. Com `strict`, devolve `false` quando o dia não tem espaço (o jogador corrige);
   * sem `strict` (virada da meia-noite), grava no horário real para não perder tempo.
   */
  async recordPart(
    part: RunPart,
    options: { strict: boolean },
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const start = secondsOfDay(this.clock.timeZone(), part.startedAt);
    // A pausa que passa do fim do dia não empurra a sessão para fora dele.
    let length = part.effectiveSec + part.pausedSec;
    if (start + length > DAY_SECONDS) length = Math.max(part.effectiveSec, DAY_SECONDS - start);
    const blocks = await this.blocks(part.day, null, undefined, tx);
    let slot = freeSlot(blocks, start, length);
    if (slot < 0) {
      if (options.strict) return false;
      slot = start;
    }
    const quest = await this.quests.find(part.questId);
    await this.focus.createSession(
      {
        questId: part.questId,
        day: part.day,
        startedAt: this.at(part.day, slot),
        endedAt: this.at(part.day, slot + length),
        plannedSec: part.plannedSec,
        effectiveSec: part.effectiveSec,
        pausedSec: part.pausedSec,
        pauses: part.pauses,
        manual: false,
        interrupted: part.interrupted,
        note: '',
        categoryId: quest?.categoryId ?? null,
        typeId: quest?.typeId ?? null,
      },
      tx,
    );
    await this.quests.markActivity(part.questId, part.day, tx);
    return true;
  }

  /** Fatos das sessões para o `ledger`. */
  async facts(tx?: Prisma.TransactionClient): Promise<SessionFact[]> {
    return (await this.focus.listFacts(tx)).map((s) => ({
      day: s.day,
      seconds: s.effectiveSec,
      category: s.categoryId,
    }));
  }

  /** Tempo registrado no dia (sessões e tempo manual), em segundos. */
  sumDay(day: string): Promise<number> {
    return this.focus.sumDay(day);
  }

  // --- regras internas ---

  /**
   * Faixas ocupadas do dia: as sessões gravadas (menos `exceptId`) e a sessão em curso, do início
   * até o maior entre o tempo decorrido (com pausas) e o limite (B14).
   */
  private async blocks(
    day: string,
    run: RunRow | null,
    exceptId: number | undefined,
    tx: Prisma.TransactionClient,
  ): Promise<Block[]> {
    const tz = this.clock.timeZone();
    const dayStart = this.at(day, 0).getTime();
    const blocks: Block[] = (await this.focus.listDayBlocks(day, exceptId, tx)).map((s) => {
      const start = Math.floor((s.startedAt.getTime() - dayStart) / 1000);
      return [start, start + Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 1000)];
    });
    if (run && !run.isBreak && run.day === day) {
      const now = this.clock.now().getTime();
      const clock = runClock(run);
      const start = secondsOfDay(tz, run.startedAt);
      const used = Math.floor(partMs(clock, now) / 1000) + runPaused(clock, now);
      const remaining = run.limitSec ? Math.max(0, run.limitSec - run.offsetSec) : 0;
      blocks.push([start, start + Math.max(used, remaining || 1)]);
    }
    return blocks;
  }

  /** Início do registro manual: o informado, ou o primeiro horário livre a partir das 07:00. */
  private placeManual(blocks: Block[], start: string | null, seconds: number): number {
    const at = start
      ? Number(start.slice(0, 2)) * 3600 + Number(start.slice(3, 5)) * 60
      : firstFree(blocks, MANUAL_DEFAULT_START, seconds);
    if (at < 0 || at + seconds > DAY_SECONDS || overlaps(blocks, at, seconds)) {
      throw new BusinessRuleError(
        'FOCUS_TIME_CONFLICT',
        'O horário coincide com outra sessão ou excede o dia. Ajuste o início em Horário e observação.',
      );
    }
    return at;
  }

  /**
   * Quest que pode receber tempo: não cancelada e com data até hoje (ou sem data). A quest atual
   * do registro (a do cronômetro ou a da sessão corrigida) vale sempre.
   */
  private async eligibleQuest(questId: number, today: string, current?: number | null) {
    const quest = await this.quests.find(questId);
    if (!quest) throw new NotFoundError('QUEST_NOT_FOUND');
    // Pendentes até hoje (nem concluídas nem canceladas), mais a quest atual do registro.
    const open = !quest.cancelled && !quest.doneOn && (quest.date === null || quest.date <= today);
    if (questId !== current && !open) throw new BusinessRuleError('FOCUS_QUEST_NOT_ELIGIBLE');
    return quest;
  }

  private ensureValidDay(day: string): void {
    if (!isValidDate(day)) throw new ValidationError('FOCUS_DAY_INVALID');
  }

  private ensureManualDay(day: string, today: string): void {
    this.ensureValidDay(day);
    if (day > today) throw new ValidationError('FOCUS_DAY_INVALID');
  }

  private async findExisting(id: number): Promise<SessionRow> {
    const row = await this.focus.findSession(id);
    if (!row) throw new NotFoundError('FOCUS_SESSION_NOT_FOUND');
    return row;
  }

  private at(day: string, seconds: number): Date {
    return zonedTime(day, seconds, this.clock.timeZone());
  }

  private toResponse(row: SessionRow): FocusSessionResponse {
    const tz = this.clock.timeZone();
    return {
      id: row.id,
      questId: row.questId,
      // B19: quest inexistente não derruba a tela.
      questTitle: row.quest?.title ?? null,
      day: row.day,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      startTime: hhmm(secondsOfDay(tz, row.startedAt)),
      endTime: hhmm(secondsOfDay(tz, row.endedAt)),
      plannedSec: row.plannedSec,
      effectiveSec: row.effectiveSec,
      pausedSec: row.pausedSec,
      pauses: row.pauses,
      manual: row.manual,
      interrupted: row.interrupted,
      note: row.note,
      categoryId: row.categoryId,
      typeId: row.typeId,
    };
  }
}
