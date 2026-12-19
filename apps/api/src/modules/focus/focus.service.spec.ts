import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { TransactionService } from '../../database/transaction.service.js';
import type { PlayerService } from '../player/player.service.js';
import type { QuestResponse } from '../quests/dto/quest.response.js';
import type { QuestClosingHandler, QuestsService } from '../quests/quests.service.js';
import type { FocusRepository, RunRow } from './focus.repository.js';
import type { FocusSessionsService } from './focus-sessions.service.js';
import { FocusService } from './focus.service.js';

const TODAY = '2026-12-18';
const TZ = 'America/Sao_Paulo';
// 18/12/2026 10:00 em São Paulo (UTC−3).
const T0 = new Date('2026-12-18T13:00:00Z').getTime();
const MIN = 60_000;

function quest(partial: Partial<QuestResponse> = {}): QuestResponse {
  return {
    id: 1,
    title: 'Implementar busca',
    date: TODAY,
    doneOn: null,
    cancelled: false,
    categoryId: 3,
    typeId: 2,
    ...partial,
  } as QuestResponse;
}

describe('FocusService', () => {
  let service: FocusService;
  let run: RunRow | null;
  let now: number;
  let today: string;
  let repo: Mocked<FocusRepository>;
  let sessions: Mocked<FocusSessionsService>;
  let quests: Mocked<QuestsService>;
  let player: Mocked<PlayerService>;
  let cycle: number;
  let quests_: Record<number, QuestResponse>;
  let closing: QuestClosingHandler | undefined;

  const recorded = () => sessions.recordPart.mock.calls.map((call) => call[0]);
  const advance = (ms: number) => (now += ms);
  // Lido por função: o TypeScript não estreita o valor entre as chamadas assíncronas.
  const current = (): RunRow | null => run;

  beforeEach(() => {
    run = null;
    now = T0;
    today = TODAY;
    cycle = 0;
    quests_ = { 1: quest(), 2: quest({ id: 2, title: 'Escrever artigo' }) };
    // Trava do cronômetro como no Postgres: a próxima transação espera a anterior terminar.
    let queue: Promise<void> = Promise.resolve();
    const releases = new WeakMap<object, () => void>();
    repo = {
      lockRun: vi.fn(async (tx: object) => {
        const previous = queue;
        queue = new Promise((release) => releases.set(tx, release));
        await previous;
      }),
      findRun: vi.fn(async () => run && { ...run }),
      createRun: vi.fn(async (data: RunRow) => (run = { ...data })),
      updateRun: vi.fn(async (data: Partial<RunRow>) => {
        if (!run) throw new Error('sem sessão');
        run = {
          ...run,
          ...Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)),
        };
        return { ...run };
      }),
      deleteRun: vi.fn(async () => {
        run = null;
      }),
    } as unknown as Mocked<FocusRepository>;
    sessions = {
      recordPart: vi.fn().mockResolvedValue(true),
    } as unknown as Mocked<FocusSessionsService>;
    quests = {
      find: vi.fn(async (id: number) => quests_[id] ?? null),
      markActivity: vi.fn(),
      onClosing: vi.fn((handler: QuestClosingHandler) => (closing = handler)),
    } as unknown as Mocked<QuestsService>;
    player = {
      get: vi.fn().mockResolvedValue({
        focusMode: 0,
        focusMin: 40,
        shortBreakMin: 5,
        longBreakMin: 20,
        longBreakEvery: 4,
      }),
      focusCycle: vi.fn(async () => cycle),
      setFocusCycle: vi.fn(async (value: number) => {
        cycle = value;
      }),
      setFocusMode: vi.fn(),
    } as unknown as Mocked<PlayerService>;
    const clock = {
      now: () => new Date(now),
      today: () => today,
      timeZone: () => TZ,
    } as unknown as ClockService;
    const transactions = {
      run: vi.fn(async (fn: (tx: object) => Promise<unknown>) => {
        const tx = {};
        try {
          return await fn(tx);
        } finally {
          releases.get(tx)?.();
        }
      }),
    } as unknown as TransactionService;
    service = new FocusService(repo, sessions, quests, player, transactions, clock);
    service.onModuleInit();
  });

  describe('start', () => {
    it('starts the Classic mode with 25 min, fixing the day plan and the quest XP base', async () => {
      const state = await service.start({ questId: 1, mode: 0 });
      expect(state.run).toMatchObject({ questId: 1, day: TODAY, limitSec: 1500, elapsedSec: 0 });
      expect(quests.markActivity).toHaveBeenCalledWith(1, TODAY, {});
    });

    it('limits each mode and the chosen mode becomes the default', async () => {
      await service.start({ questId: 1, mode: 3 });
      expect(current()?.limitSec).toBe(2400);
      expect(player.setFocusMode).toHaveBeenCalledWith(3, {});
      run = null;
      await service.start({ questId: 1, mode: 4 });
      expect(current()?.limitSec).toBe(0);
    });

    it('rule 1: only one active session at a time', async () => {
      await service.start({ questId: 1, mode: 0 });
      await expect(service.start({ questId: 2, mode: 0 })).rejects.toMatchObject({
        code: 'FOCUS_RUN_ACTIVE',
      });
    });

    it('only pending quests of today', async () => {
      quests_[3] = quest({ id: 3, date: '2026-12-19' });
      quests_[4] = quest({ id: 4, doneOn: TODAY });
      await expect(service.start({ questId: 3, mode: 0 })).rejects.toMatchObject({
        code: 'FOCUS_QUEST_NOT_AVAILABLE',
      });
      await expect(service.start({ questId: 4, mode: 0 })).rejects.toMatchObject({
        code: 'FOCUS_QUEST_NOT_AVAILABLE',
      });
      await expect(service.start({ questId: 99, mode: 0 })).rejects.toMatchObject({
        code: 'QUEST_NOT_FOUND',
      });
    });

    it('a break uses the short break, and the long one after N complete cycles', async () => {
      await service.start({ questId: 1, mode: 0, isBreak: true });
      expect(current()).toMatchObject({ isBreak: true, limitSec: 300 });
      expect(quests.markActivity).not.toHaveBeenCalled();
      run = null;
      cycle = 4;
      await service.start({ questId: 1, mode: 0, isBreak: true });
      expect(current()?.limitSec).toBe(1200);
    });
  });

  describe('pause and resume', () => {
    it('the paused time does not enter the effective time', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(MIN);
      await service.pause({});
      advance(5 * MIN);
      expect((await service.state()).run?.elapsedSec).toBe(60);
      await service.resume();
      advance(MIN);
      const finished = (await service.finish()).finished;
      expect(finished).toMatchObject({ effectiveSec: 120, completed: false });
      expect(recorded()[0]).toMatchObject({ effectiveSec: 120, pausedSec: 300, pauses: 1 });
    });

    it('rejects pausing twice and resuming a running session', async () => {
      await service.start({ questId: 1, mode: 0 });
      await expect(service.resume()).rejects.toMatchObject({ code: 'FOCUS_RUN_RUNNING' });
      await service.pause({});
      await expect(service.pause({})).rejects.toMatchObject({ code: 'FOCUS_RUN_PAUSED' });
    });
  });

  describe('finish', () => {
    it('rule 4: at the limit it is recorded as completed, the cycle advances and the quest stays open', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(25 * MIN + 400);
      const state = await service.finish(true);
      expect(state.finished).toMatchObject({ completed: true, effectiveSec: 1500 });
      expect(recorded()[0]).toMatchObject({
        interrupted: false,
        effectiveSec: 1500,
        plannedSec: 1500,
      });
      expect(cycle).toBe(1);
      expect(state.run).toBeNull();
      expect(quests.markActivity).toHaveBeenCalledTimes(1);
    });

    it('rule 5: ending before the limit marks the session as interrupted', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(10 * MIN);
      await service.finish(false);
      expect(recorded()[0]).toMatchObject({ interrupted: true, effectiveSec: 600 });
      expect(cycle).toBe(0);
    });

    it('the free timer is never interrupted', async () => {
      await service.start({ questId: 1, mode: 4 });
      advance(90 * MIN);
      await service.finish(false);
      expect(recorded()[0]).toMatchObject({
        interrupted: false,
        effectiveSec: 5400,
        plannedSec: 0,
      });
    });

    it('rule 5: discarding deletes the session without recording time', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(MIN);
      await service.discard();
      expect(current()).toBeNull();
      expect(sessions.recordPart).not.toHaveBeenCalled();
    });

    it('rule 7: a break produces no productive time and the cycle resets after the long break (B11)', async () => {
      cycle = 4;
      await service.start({ questId: 1, mode: 0, isBreak: true });
      advance(20 * MIN);
      const state = await service.finish(true);
      expect(sessions.recordPart).not.toHaveBeenCalled();
      expect(state.finished).toMatchObject({ isBreak: true, effectiveSec: 0 });
      expect(cycle).toBe(0);
    });

    it('a short break keeps the cycle', async () => {
      cycle = 2;
      await service.start({ questId: 1, mode: 0, isBreak: true });
      await service.finish(false);
      expect(cycle).toBe(2);
    });

    it('two finishes at the same time record the session only once', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(10 * MIN);
      const results = await Promise.allSettled([service.finish(), service.finish(true)]);
      expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected']);
      expect(results[1]).toMatchObject({ reason: { code: 'FOCUS_RUN_NOT_FOUND' } });
      expect(recorded()).toHaveLength(1);
      expect(current()).toBeNull();
    });

    it('the automatic end is refused while the session is paused', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(MIN);
      await service.pause({});
      advance(30 * MIN);
      await expect(service.finish(true)).rejects.toMatchObject({ code: 'FOCUS_RUN_PAUSED' });
      expect(sessions.recordPart).not.toHaveBeenCalled();
      expect(current()).not.toBeNull();
    });

    it('the automatic end is refused before the limit (the client tries again)', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(20 * MIN);
      await expect(service.finish(true)).rejects.toMatchObject({ code: 'FOCUS_RUN_NOT_DUE' });
      expect(sessions.recordPart).not.toHaveBeenCalled();
      expect(current()).toMatchObject({ questId: 1 });
      advance(5 * MIN - 500);
      const state = await service.finish(true);
      expect(state.finished).toMatchObject({ completed: true, effectiveSec: 1500 });
    });

    it('with no free time in the day, pauses the session and asks for a correction', async () => {
      sessions.recordPart.mockResolvedValue(false);
      await service.start({ questId: 1, mode: 0 });
      advance(MIN);
      await expect(service.finish()).rejects.toMatchObject({ code: 'FOCUS_NO_FREE_SLOT' });
      expect(current()).toMatchObject({ resumedAt: null, spentMs: MIN });
    });
  });

  it('rule 6: extending adds 5 min to the limit (not in the free timer)', async () => {
    await service.start({ questId: 1, mode: 0 });
    expect((await service.extend()).run?.limitSec).toBe(1800);
    run = null;
    await service.start({ questId: 1, mode: 4 });
    await expect(service.extend()).rejects.toMatchObject({ code: 'FOCUS_RUN_NO_LIMIT' });
  });

  describe('B5 · switching quest', () => {
    it('records the previous part as not interrupted and keeps the clock running on the new quest', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(10 * MIN + 500);
      const state = await service.switchQuest(2);
      expect(recorded()[0]).toMatchObject({
        questId: 1,
        effectiveSec: 600,
        interrupted: false,
        plannedSec: 1500,
      });
      expect(state.run).toMatchObject({ questId: 2, limitSec: 1500, offsetSec: 600, mode: 0 });
      expect(state.run?.resumedAt).not.toBeNull();
      expect(state.run?.elapsedSec).toBe(600);
      advance(MIN);
      expect((await service.state()).run?.elapsedSec).toBe(660);
      expect(quests.markActivity).toHaveBeenLastCalledWith(2, TODAY, {});
    });

    it('at the end, the new part is recorded with the remaining limit', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(10 * MIN);
      await service.switchQuest(2);
      advance(15 * MIN);
      await service.finish(true);
      expect(recorded()[1]).toMatchObject({ questId: 2, effectiveSec: 900, interrupted: false });
      expect(cycle).toBe(1);
    });

    it('rejects a quest that is not pending today', async () => {
      quests_[5] = quest({ id: 5, cancelled: true });
      await service.start({ questId: 1, mode: 0 });
      await expect(service.switchQuest(5)).rejects.toMatchObject({
        code: 'FOCUS_QUEST_NOT_AVAILABLE',
      });
    });
  });

  it('a double switch to the same quest records the previous part only once', async () => {
    await service.start({ questId: 1, mode: 0 });
    advance(MIN);
    await Promise.all([service.switchQuest(2), service.switchQuest(2)]);
    expect(recorded()).toEqual([expect.objectContaining({ questId: 1, effectiveSec: 60 })]);
    expect(current()).toMatchObject({ questId: 2, offsetSec: 60 });
  });

  it('a checkpoint and a pause right after midnight record the previous day only once', async () => {
    now = new Date('2026-12-19T02:50:00Z').getTime(); // 23:50
    await service.start({ questId: 1, mode: 0 });
    advance(15 * MIN);
    today = '2026-12-19';
    await Promise.all([service.checkpoint(), service.pause({})]);
    expect(recorded()).toEqual([
      expect.objectContaining({ day: TODAY, effectiveSec: 600, questId: 1 }),
    ]);
    expect(current()).toMatchObject({ day: '2026-12-19', offsetSec: 600, resumedAt: null });
  });

  describe('rule 9 · the quest leaves the plan during the focus', () => {
    it('completing, cancelling or removing it closes the session time first', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(5 * MIN);
      await closing?.(1, 'close');
      expect(recorded()[0]).toMatchObject({ questId: 1, effectiveSec: 300, interrupted: true });
      expect(current()).toBeNull();
    });

    it('another quest does not touch the session', async () => {
      await service.start({ questId: 1, mode: 0 });
      await closing?.(2, 'close');
      expect(current()).not.toBeNull();
    });

    it('without a session, closing the quest goes on normally', async () => {
      await expect(closing?.(1, 'close')).resolves.toBeUndefined();
    });

    it('moving the quest in focus is refused', async () => {
      await service.start({ questId: 1, mode: 0 });
      await expect(closing?.(1, 'move')).rejects.toMatchObject({ code: 'QUEST_IN_FOCUS' });
    });
  });

  describe('rule 10 · recovery', () => {
    it('comes back paused, counting only until the last confirmed checkpoint', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(30_000);
      await service.checkpoint();
      advance(10 * MIN); // fora do app
      const state = await service.pause({ recover: true });
      expect(state.run).toMatchObject({ resumedAt: null, elapsedSec: 30, pauses: 0 });
      expect(state.finished).toBeNull();
    });

    it('B8: beyond the limit, ends as completed and the cycle advances', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(25 * MIN + 5000);
      await service.checkpoint();
      advance(MIN);
      const state = await service.pause({ recover: true });
      expect(state.run).toBeNull();
      expect(state.finished).toMatchObject({ completed: true, effectiveSec: 1500 });
      expect(recorded()[0]).toMatchObject({ interrupted: false, effectiveSec: 1500 });
      expect(cycle).toBe(1);
    });

    it('a session that was already paused stays as it is', async () => {
      await service.start({ questId: 1, mode: 0 });
      advance(MIN);
      await service.pause({});
      advance(MIN);
      expect((await service.pause({ recover: true })).run).toMatchObject({ elapsedSec: 60 });
    });
  });

  describe('D7 · midnight', () => {
    beforeEach(async () => {
      // 18/12 23:50 em São Paulo.
      now = new Date('2026-12-19T02:50:00Z').getTime();
      await service.start({ questId: 1, mode: 4 });
    });

    it('splits a running session in two, one on each day, without stopping the clock', async () => {
      advance(15 * MIN); // 00:05 do dia 19
      today = '2026-12-19';
      const state = await service.checkpoint();
      expect(recorded()[0]).toMatchObject({ day: TODAY, effectiveSec: 600, interrupted: false });
      expect(state.run).toMatchObject({ day: '2026-12-19', offsetSec: 600, elapsedSec: 900 });
      expect(state.run?.resumedAt).not.toBeNull();
      // o plano do novo dia é fixado
      expect(quests.markActivity).toHaveBeenLastCalledWith(1, '2026-12-19', {});
      advance(5 * MIN);
      await service.finish();
      expect(recorded()[1]).toMatchObject({ day: '2026-12-19', effectiveSec: 600 });
    });

    it('a paused session of a previous day does not split and cannot be resumed', async () => {
      advance(5 * MIN);
      await service.pause({});
      advance(15 * MIN);
      today = '2026-12-19';
      await service.checkpoint();
      expect(sessions.recordPart).not.toHaveBeenCalled();
      await expect(service.resume()).rejects.toMatchObject({ code: 'FOCUS_RUN_OLD_DAY' });
      await service.finish();
      expect(recorded()[0]).toMatchObject({ day: TODAY, effectiveSec: 300 });
    });
  });
});
