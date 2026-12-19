import { dow, isValidDate, occurrencesBetween, type SeriesRule } from '@aether/domain';
import { Injectable } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import { ValidationError } from '../../common/errors/index.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { TransactionService } from '../../database/transaction.service.js';
import { MAX_PRIORITIES } from '../quests/dto/quest-fields.js';
import { SeriesRepository, type SeriesRow } from './series.repository.js';

export type SeriesFrequency = 'daily' | 'workdays' | 'weekly' | 'days';

export interface RecurrenceInput {
  frequency: SeriesFrequency;
  weekdays?: number[];
}

/** Modelo da quest que a série repete. */
export interface SeriesModel {
  title: string;
  description: string;
  reference: string;
  estimateMin: number | null;
  categoryId: number | null;
  typeId: number | null;
  priority: boolean;
  delivery: boolean;
  attribute: string;
}

export function ruleOf(series: SeriesRow): SeriesRule {
  return {
    freq: series.frequency as SeriesFrequency,
    first: series.first,
    until: series.until,
    skip: series.skip,
    days: series.weekdays,
  };
}

@Injectable()
export class SeriesService {
  constructor(
    private readonly series: SeriesRepository,
    private readonly transactions: TransactionService,
    private readonly clock: ClockService,
  ) {}

  /** Regra 4: a primeira data precisa existir e coincidir com a frequência. Devolve os dias salvos. */
  validate(recurrence: RecurrenceInput, first: string | null): number[] {
    if (!first) throw new ValidationError('SERIES_FIRST_DATE_REQUIRED');
    if (!isValidDate(first)) throw new ValidationError('QUEST_DATE_INVALID');
    const weekdays = [...new Set(recurrence.weekdays ?? [])].sort((a, b) => a - b);
    if (recurrence.frequency === 'days' && weekdays.length === 0) {
      throw new ValidationError('SERIES_DAYS_REQUIRED');
    }
    const weekday = dow(first);
    const mismatch =
      (recurrence.frequency === 'days' && !weekdays.includes(weekday)) ||
      (recurrence.frequency === 'weekly' && weekdays.length > 0 && !weekdays.includes(weekday)) ||
      (recurrence.frequency === 'workdays' && (weekday === 0 || weekday === 6));
    if (mismatch) throw new ValidationError('SERIES_FIRST_MISMATCH');
    if (recurrence.frequency === 'daily' || recurrence.frequency === 'workdays') return [];
    return recurrence.frequency === 'weekly' ? [weekday] : weekdays;
  }

  /** Cria a série (já validada) e devolve o id. */
  async create(
    recurrence: RecurrenceInput,
    weekdays: number[],
    first: string,
    model: SeriesModel,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const row = await this.series.create(
      { frequency: recurrence.frequency, weekdays, first, ...model },
      tx,
    );
    return row.id;
  }

  /** B15: gera as ocorrências de `from` até hoje (ou `to`) que ainda não existem. */
  async generate(
    seriesId: number,
    from: string,
    to: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const row = await this.series.findById(seriesId, tx);
    if (row) await this.fill([row], from, to, tx);
  }

  /** Regra 1: gera as ocorrências que faltam de um dia. */
  materializeDay(day: string): Promise<void> {
    return this.materializeRange(day, day);
  }

  /** Regra 2 (recuperação): gera os dias de `from` até `to`. */
  async materializeRange(from: string, to: string, tx?: Prisma.TransactionClient): Promise<void> {
    if (from > to) return;
    const run = async (client: Prisma.TransactionClient) => {
      const list = await this.series.listOverlapping(from, to, client);
      await this.fill(list, from, to, client);
    };
    if (tx) await run(tx);
    else await this.transactions.run(run);
  }

  /** Regra 8 (B16): o dia vira `skip`, para a série não gerá-lo de novo. */
  async skipDay(seriesId: number, occasion: string, tx: Prisma.TransactionClient): Promise<void> {
    const row = await this.series.findById(seriesId, tx);
    if (!row || row.skip.includes(occasion)) return;
    await this.series.update(seriesId, { skip: [...row.skip, occasion] }, tx);
  }

  /**
   * Termina a série em `cutoff` (exclusivo) e remove as ocorrências pendentes e sem tempo a partir
   * dali. `inclusive` decide se a própria data de corte também sai (B9); `exceptQuestId` é a quest
   * que está sendo editada.
   */
  async endAt(
    seriesId: number,
    cutoff: string,
    options: { inclusive: boolean; exceptQuestId?: number },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const row = await this.series.findById(seriesId, tx);
    if (!row) return;
    const until = row.until && row.until < cutoff ? row.until : cutoff;
    await this.series.update(seriesId, { until }, tx);
    await this.series.removePending(
      seriesId,
      options.inclusive ? { gte: cutoff } : { gt: cutoff },
      this.clock.now(),
      options.exceptQuestId,
      tx,
    );
  }

  /** Uma consulta de existentes, uma de posição, uma de prioridades e um `createMany` por série, qualquer que seja o intervalo. */
  private async fill(
    list: SeriesRow[],
    from: string,
    to: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const candidates = list.map((row) => ({
      row,
      days: occurrencesBetween(ruleOf(row), from > row.first ? from : row.first, to),
    }));
    if (candidates.every((c) => c.days.length === 0)) return;

    // Só o que falta entra no plano: as já existentes (e as removidas) não contam prioridade nem posição.
    const existing = await this.series.existingOccurrences(
      list.map((row) => row.id),
      from,
      to,
      tx,
    );
    const plan = candidates.map(({ row, days }) => ({
      row,
      days: days.filter((day) => !existing.has(`${row.id}|${day}`)),
    }));
    const total = plan.reduce((sum, p) => sum + p.days.length, 0);
    if (total === 0) return;

    const today = this.clock.today();
    let position = (await this.series.maxPosition(tx)) + 1;
    const priorities = plan.some((p) => p.row.priority && p.days.length > 0)
      ? await this.series.countPrioritiesByDay(from, to, tx)
      : new Map<string, number>();

    for (const { row, days } of plan) {
      const occurrences = days.map((day) => {
        const taken = priorities.get(day) ?? 0;
        const priority = row.priority && taken < MAX_PRIORITIES;
        if (priority) priorities.set(day, taken + 1);
        return {
          seriesId: row.id,
          occasion: day,
          priority,
          position: position++,
          createdOn: day < today ? day : today,
        };
      });
      await this.series.insertOccurrences(row, occurrences, tx);
    }
  }
}
