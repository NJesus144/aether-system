import {
  add,
  breakLimit,
  focusLimit,
  isLongBreak,
  partMs,
  runElapsed,
  runPaused,
  todayIn,
  zonedTime,
} from '@aether/domain';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../common/errors/index.js';
import { TransactionService } from '../../database/transaction.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { PlayerResponse } from '../player/dto/player.response.js';
import { PlayerService } from '../player/player.service.js';
import type { QuestResponse } from '../quests/dto/quest.response.js';
import { QuestsService, type QuestClosing } from '../quests/quests.service.js';
import type {
  ActiveRunResponse,
  FinishedRunResponse,
  FocusStateResponse,
} from './dto/focus-state.response.js';
import type { PauseRunDto } from './dto/pause-run.dto.js';
import type { StartRunDto } from './dto/start-run.dto.js';
import { FocusRepository, type RunRow } from './focus.repository.js';
import { FocusSessionsService, runClock } from './focus-sessions.service.js';

/** Margem para o pedido do relógio chegar um pouco antes do limite (relógios em descompasso). */
const LIMIT_TOLERANCE_SEC = 1;
const EXTEND_SEC = 300;

/** O dia não tem espaço para gravar a sessão: o jogador precisa corrigir o registro. */
class NoFreeSlot extends Error {}

/**
 * Cronômetro de foco (uma sessão ativa por vez). O tempo vem sempre da diferença de marcas de
 * tempo do servidor; a tela só desenha. Regras de `focus.js` da V8 com as correções B5, B8, B11,
 * B14 e B17 e a decisão D7 (virada da meia-noite).
 */
@Injectable()
export class FocusService implements OnModuleInit {
  constructor(
    private readonly focus: FocusRepository,
    private readonly sessions: FocusSessionsService,
    private readonly quests: QuestsService,
    private readonly player: PlayerService,
    private readonly transactions: TransactionService,
    private readonly clock: ClockService,
  ) {}

  onModuleInit(): void {
    this.quests.onClosing((questId, reason) => this.questClosing(questId, reason));
  }

  async state(): Promise<FocusStateResponse> {
    return this.respond(await this.focus.findRun(), null);
  }

  /** Inicia o foco (ou o intervalo) numa quest pendente de hoje. */
  async start(dto: StartRunDto): Promise<FocusStateResponse> {
    const today = this.clock.today();
    const isBreak = dto.isBreak ?? false;
    const quest = await this.quests.find(dto.questId);
    if (!quest) throw new NotFoundError('QUEST_NOT_FOUND');
    this.ensureAvailable(quest, today, isBreak);
    const player = await this.player.get();
    const limitSec = isBreak
      ? breakLimit(dto.mode, await this.player.focusCycle(today), player)
      : focusLimit(dto.mode, player);

    const run = await this.locked(async (tx, now) => {
      if (await this.focus.findRun(tx)) throw new ConflictError('FOCUS_RUN_ACTIVE');
      if (!isBreak) {
        // Iniciar fixa o plano do dia e congela a XP base da quest.
        await this.quests.markActivity(quest.id, today, tx);
        // O modo escolhido vira o padrão.
        if (player.focusMode !== dto.mode) await this.player.setFocusMode(dto.mode, tx);
      }
      return this.focus.createRun(
        {
          questId: quest.id,
          day: today,
          mode: dto.mode,
          isBreak,
          limitSec,
          startedAt: now,
          resumedAt: now,
          spentMs: 0,
          pausedMs: 0,
          pauses: 0,
          pausedAt: null,
          offsetSec: 0,
          checkpointAt: now,
        },
        tx,
      );
    });
    return this.respond(run, null);
  }

  async pause(dto: PauseRunDto): Promise<FocusStateResponse> {
    if (dto.recover) return this.recover();
    const run = await this.locked(async (tx, now) => {
      const current = await this.syncDay(await this.requireRun(tx), now, tx);
      if (!current.resumedAt) throw new BusinessRuleError('FOCUS_RUN_PAUSED');
      return this.focus.updateRun(
        {
          spentMs: partMs(runClock(current), now.getTime()),
          resumedAt: null,
          pausedAt: now,
          pauses: current.pauses + 1,
          checkpointAt: now,
        },
        tx,
      );
    });
    return this.respond(run, null);
  }

  async resume(): Promise<FocusStateResponse> {
    const run = await this.locked(async (tx, now) => {
      const current = await this.requireRun(tx);
      if (current.resumedAt) throw new BusinessRuleError('FOCUS_RUN_RUNNING');
      // Sessão pausada de um dia anterior: só Encerrar ou Corrigir (D7).
      if (current.day !== this.clock.today()) throw new BusinessRuleError('FOCUS_RUN_OLD_DAY');
      const pausedAt = current.pausedAt?.getTime() ?? now.getTime();
      return this.focus.updateRun(
        {
          pausedMs: current.pausedMs + Math.max(0, now.getTime() - pausedAt),
          pausedAt: null,
          resumedAt: now,
          checkpointAt: now,
        },
        tx,
      );
    });
    return this.respond(run, null);
  }

  /** Estender 5 min: soma 300 s ao limite. */
  async extend(): Promise<FocusStateResponse> {
    const run = await this.locked(async (tx, now) => {
      const current = await this.syncDay(await this.requireRun(tx), now, tx);
      if (!current.limitSec) throw new BusinessRuleError('FOCUS_RUN_NO_LIMIT');
      return this.focus.updateRun(
        {
          limitSec: current.limitSec + EXTEND_SEC,
          ...(current.resumedAt && { checkpointAt: now }),
        },
        tx,
      );
    });
    return this.respond(run, null);
  }

  /**
   * B5 · Trocar de quest: a parte anterior vira uma sessão não interrompida e o foco continua na
   * nova quest sem parar o relógio (mesmo modo, limite restante preservado).
   */
  async switchQuest(questId: number): Promise<FocusStateResponse> {
    const today = this.clock.today();
    const target = await this.quests.find(questId);
    if (!target) throw new NotFoundError('QUEST_NOT_FOUND');
    const run = await this.withSlot(() =>
      this.locked(async (tx, now) => {
        const current = await this.syncDay(await this.requireRun(tx), now, tx);
        if (current.questId === questId) return current;
        this.ensureAvailable(target, today, current.isBreak);
        if (current.isBreak) return this.focus.updateRun({ questId }, tx);
        if (current.day !== today) throw new BusinessRuleError('FOCUS_RUN_OLD_DAY');

        const clock = runClock(current);
        const ms = partMs(clock, now.getTime());
        const seconds = this.capped(current, Math.floor(ms / 1000));
        if (seconds > 0) {
          const saved = await this.sessions.recordPart(
            {
              questId: current.questId,
              day: current.day,
              startedAt: current.startedAt,
              effectiveSec: seconds,
              pausedSec: runPaused(clock, now.getTime()),
              pauses: current.pauses,
              plannedSec: current.limitSec,
              interrupted: false,
            },
            { strict: true },
            tx,
          );
          if (!saved) throw new NoFreeSlot();
        }
        await this.quests.markActivity(questId, today, tx);
        const running = current.resumedAt !== null;
        return this.focus.updateRun(
          {
            questId,
            startedAt: now,
            resumedAt: running ? now : null,
            pausedAt: running ? null : now,
            spentMs: Math.max(0, ms - seconds * 1000),
            pausedMs: 0,
            pauses: 0,
            offsetSec: current.offsetSec + seconds,
            checkpointAt: now,
          },
          tx,
        );
      }),
    );
    return this.respond(run, null);
  }

  /**
   * Encerra a sessão. No limite (fim do ciclo), conta como concluída e soma 1 ao ciclo;
   * antes do limite, fica marcada como interrompida. A quest continua aberta.
   */
  async finish(auto = false): Promise<FocusStateResponse> {
    return this.close(auto ? 'auto' : 'manual');
  }

  /**
   * `manual`: o jogador encerrou (antes do limite, fica interrompida). `auto`: o cliente viu o
   * limite chegar; recusa se a sessão está pausada ou se o limite ainda não chegou no servidor
   * (o cliente tenta de novo), para nunca gravar como interrompida. `recovered`: B8, a recuperação
   * achou o limite atingido com a sessão já pausada. `onlyQuest`: só encerra se o foco ainda
   * estiver nessa quest (quest concluída, cancelada ou excluída).
   */
  private async close(
    kind: 'manual' | 'auto' | 'recovered',
    onlyQuest?: number,
  ): Promise<FocusStateResponse> {
    const player = await this.player.get();
    const finished = await this.withSlot(() =>
      this.locked(async (tx, now) => {
        const found = await this.focus.findRun(tx);
        if (onlyQuest !== undefined && found?.questId !== onlyQuest) return null;
        if (!found) throw new NotFoundError('FOCUS_RUN_NOT_FOUND');
        const today = this.clock.today();
        // B8 de uma sessão de dia anterior: o ciclo que avança é o de hoje (ele zera a cada dia).
        const cycle = await this.player.focusCycle(today);
        const current = await this.syncDay(found, now, tx);
        const clock = runClock(current);
        const total = runElapsed(clock, now.getTime());
        const limit = current.limitSec;
        if (kind === 'auto') {
          if (!current.resumedAt) throw new BusinessRuleError('FOCUS_RUN_PAUSED');
          if (!limit || total < limit - LIMIT_TOLERANCE_SEC) {
            throw new BusinessRuleError('FOCUS_RUN_NOT_DUE');
          }
        }
        const completed = limit > 0 && total >= limit - (kind === 'auto' ? LIMIT_TOLERANCE_SEC : 0);
        const seconds = completed
          ? Math.max(0, limit - current.offsetSec)
          : this.capped(current, total - current.offsetSec);

        if (!current.isBreak && seconds > 0) {
          const saved = await this.sessions.recordPart(
            {
              questId: current.questId,
              day: current.day,
              startedAt: current.startedAt,
              effectiveSec: seconds,
              pausedSec: runPaused(clock, now.getTime()),
              pauses: current.pauses,
              plannedSec: limit,
              interrupted: limit > 0 && !completed,
            },
            { strict: true },
            tx,
          );
          if (!saved) throw new NoFreeSlot();
        }
        if (!current.isBreak && completed) await this.player.setFocusCycle(cycle + 1, today, tx);
        // B11: o ciclo zera depois da pausa longa.
        if (current.isBreak && limit > 0 && isLongBreak(cycle, player)) {
          await this.player.setFocusCycle(0, today, tx);
        }
        await this.focus.deleteRun(tx);
        const quest = await this.quests.find(current.questId);
        return {
          questId: current.questId,
          questTitle: quest?.title ?? null,
          isBreak: current.isBreak,
          effectiveSec: current.isBreak ? 0 : seconds,
          completed,
        } satisfies FinishedRunResponse;
      }),
    );
    // Encerramento pedido pela quest, mas o foco já estava em outra: nada mudou.
    if (!finished) return this.state();
    return this.respond(null, finished);
  }

  /** Descartar: apaga a sessão sem registrar tempo. */
  async discard(): Promise<void> {
    await this.locked(async (tx) => {
      await this.requireRun(tx);
      await this.focus.deleteRun(tx);
    });
  }

  /**
   * Checkpoint (a cada 10 s, a cada alteração e quando a aba fica oculta ou fecha: B17).
   * A recuperação conta o tempo só até aqui. Também divide a sessão na virada do dia (D7).
   */
  async checkpoint(): Promise<FocusStateResponse> {
    const run = await this.locked(async (tx, now) => {
      const current = await this.focus.findRun(tx);
      if (!current?.resumedAt) return current;
      await this.syncDay(current, now, tx);
      return this.focus.updateRun({ checkpointAt: now }, tx);
    });
    return this.respond(run, null);
  }

  // --- regras internas ---

  /**
   * Recuperação ao abrir o app: a sessão volta pausada, contando só até o último checkpoint
   * confirmado. B8: se o tempo já atingiu o limite, encerra como concluída e o ciclo avança.
   */
  private async recover(): Promise<FocusStateResponse> {
    const run = await this.locked(async (tx, now) => {
      const current = await this.focus.findRun(tx);
      if (!current?.resumedAt) return current;
      const until =
        current.checkpointAt > current.resumedAt ? current.checkpointAt : current.resumedAt;
      const synced = await this.syncDay(current, until, tx);
      const resumedAt = synced.resumedAt ?? until;
      return this.focus.updateRun(
        {
          spentMs: synced.spentMs + Math.max(0, until.getTime() - resumedAt.getTime()),
          resumedAt: null,
          pausedAt: now,
          checkpointAt: now,
        },
        tx,
      );
    });
    // Pausada, o tempo não anda: o "agora" não muda a conta.
    if (
      run &&
      run.limitSec > 0 &&
      runElapsed(runClock(run), this.clock.now().getTime()) >= run.limitSec
    ) {
      return this.close('recovered');
    }
    return this.respond(run, null);
  }

  /**
   * D7 · Virada da meia-noite com a sessão contando: a parte até 23:59:59 vira uma sessão do dia
   * anterior e o relógio continua no dia novo (que tem o plano fixado). Pausada, não divide.
   */
  private async syncDay(run: RunRow, at: Date, tx: Prisma.TransactionClient): Promise<RunRow> {
    const tz = this.clock.timeZone();
    let current = run;
    while (current.resumedAt && todayIn(tz, at) > current.day) {
      const nextDay = add(current.day, 1);
      const boundary = zonedTime(nextDay, 0, tz);
      const clock = runClock(current);
      const ms = partMs(clock, boundary.getTime());
      const seconds = Math.floor(ms / 1000);
      // O limite chegou antes da meia-noite: o encerramento grava a sessão no dia dela.
      if (current.limitSec && current.offsetSec + seconds >= current.limitSec) break;
      if (!current.isBreak) {
        if (seconds > 0) {
          await this.sessions.recordPart(
            {
              questId: current.questId,
              day: current.day,
              startedAt: current.startedAt,
              effectiveSec: seconds,
              pausedSec: runPaused(clock, boundary.getTime()),
              pauses: current.pauses,
              plannedSec: current.limitSec,
              interrupted: false,
            },
            { strict: false },
            tx,
          );
        }
        await this.quests.markActivity(current.questId, nextDay, tx);
      }
      const resumedAt = current.resumedAt > boundary ? current.resumedAt : boundary;
      current = await this.focus.updateRun(
        {
          day: nextDay,
          startedAt: boundary,
          resumedAt,
          spentMs: current.isBreak ? ms : ms - seconds * 1000,
          pausedMs: 0,
          pauses: 0,
          offsetSec: current.isBreak ? current.offsetSec : current.offsetSec + seconds,
        },
        tx,
      );
    }
    return current;
  }

  /** Antes de a quest sair do plano: fecha o foco nela, ou recusa mudar a data dela em foco. */
  private async questClosing(questId: number, reason: QuestClosing): Promise<void> {
    const run = await this.focus.findRun();
    if (!run || run.questId !== questId) return;
    if (reason === 'move') throw new BusinessRuleError('QUEST_IN_FOCUS');
    await this.close('manual', questId);
  }

  /** Tempo da parte atual sem passar do limite restante. */
  private capped(run: RunRow, seconds: number): number {
    const value = Math.max(0, seconds);
    return run.limitSec ? Math.min(value, Math.max(0, run.limitSec - run.offsetSec)) : value;
  }

  /**
   * Sem horário livre para gravar: a sessão fica pausada e o jogador corrige pelo tempo manual
   * (diálogo "Ajuste de tempo", como na V8).
   */
  private async withSlot<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (!(error instanceof NoFreeSlot)) throw error;
      await this.locked(async (tx, now) => {
        const run = await this.focus.findRun(tx);
        if (!run?.resumedAt) return;
        await this.focus.updateRun(
          {
            spentMs: partMs(runClock(run), now.getTime()),
            resumedAt: null,
            pausedAt: now,
            checkpointAt: now,
          },
          tx,
        );
      });
      throw new BusinessRuleError('FOCUS_NO_FREE_SLOT');
    }
  }

  /** Foco só em quest pendente de hoje; intervalo, em quest ainda aberta. */
  private ensureAvailable(quest: QuestResponse, today: string, isBreak: boolean): void {
    const open = !quest.doneOn && !quest.cancelled;
    if (!open || (!isBreak && quest.date !== today)) {
      throw new BusinessRuleError('FOCUS_QUEST_NOT_AVAILABLE');
    }
  }

  /**
   * Transação com a trava do cronômetro: as operações do run rodam uma de cada vez, e o "agora"
   * é lido depois da trava (uma operação que esperou não grava com o horário de antes).
   */
  private locked<T>(
    operation: (tx: Prisma.TransactionClient, now: Date) => Promise<T>,
  ): Promise<T> {
    return this.transactions.run(async (tx) => {
      await this.focus.lockRun(tx);
      return operation(tx, this.clock.now());
    });
  }

  private async requireRun(tx?: Prisma.TransactionClient): Promise<RunRow> {
    const run = await this.focus.findRun(tx);
    if (!run) throw new NotFoundError('FOCUS_RUN_NOT_FOUND');
    return run;
  }

  private async respond(
    run: RunRow | null,
    finished: FinishedRunResponse | null,
  ): Promise<FocusStateResponse> {
    const now = this.clock.now();
    const player: PlayerResponse = await this.player.get();
    const cycle = await this.player.focusCycle(this.clock.today());
    let active: ActiveRunResponse | null = null;
    if (run) {
      const quest = await this.quests.find(run.questId);
      active = {
        ...run,
        // B19: quest inexistente aparece como "Quest removida".
        questTitle: quest?.title ?? null,
        elapsedSec: runElapsed(runClock(run), now.getTime()),
      };
    }
    return { run: active, cycle, mode: player.focusMode, serverTime: now, finished };
  }
}
