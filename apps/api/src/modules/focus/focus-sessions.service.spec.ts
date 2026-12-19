import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { TransactionService } from '../../database/transaction.service.js';
import type { QuestResponse } from '../quests/dto/quest.response.js';
import type { QuestsService } from '../quests/quests.service.js';
import type { FocusRepository, NewSession, RunRow, SessionRow } from './focus.repository.js';
import { FocusSessionsService } from './focus-sessions.service.js';

const TODAY = '2026-12-18';
const TZ = 'America/Sao_Paulo';
/** Instante do horário `hh:mm` de um dia em São Paulo (UTC−3). */
const at = (time: string, day = TODAY) => new Date(`${day}T${time}:00-03:00`);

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

function session(partial: Partial<SessionRow> = {}): SessionRow {
  return {
    id: 7,
    questId: 1,
    day: TODAY,
    startedAt: at('09:00'),
    endedAt: at('09:30'),
    plannedSec: 0,
    effectiveSec: 1800,
    pausedSec: 0,
    pauses: 0,
    manual: true,
    interrupted: false,
    note: '',
    categoryId: 3,
    typeId: 2,
    quest: { title: 'Implementar busca' },
    ...partial,
  };
}

describe('FocusSessionsService', () => {
  let service: FocusSessionsService;
  let repo: Mocked<FocusRepository>;
  let quests: Mocked<QuestsService>;
  let blocks: Array<{ startedAt: Date; endedAt: Date }>;
  let run: RunRow | null;
  let now: Date;

  const created = (): NewSession => repo.createSession.mock.calls[0][0];

  beforeEach(() => {
    blocks = [];
    run = null;
    now = at('15:00');
    repo = {
      lockRun: vi.fn(),
      findRun: vi.fn(async () => run),
      deleteRun: vi.fn(),
      listDayBlocks: vi.fn(async () => blocks),
      createSession: vi.fn(async (data: NewSession) => session({ ...data, id: 9 })),
      updateSession: vi.fn(async (id: number, data) => session({ ...data, id })),
      findSession: vi.fn(),
      deleteSession: vi.fn(),
      listSessions: vi.fn().mockResolvedValue([]),
      listSessionsByIds: vi.fn().mockResolvedValue([]),
    } as unknown as Mocked<FocusRepository>;
    quests = {
      find: vi.fn(async (id: number) => (id === 99 ? null : quest({ id }))),
      markActivity: vi.fn(),
    } as unknown as Mocked<QuestsService>;
    const clock = {
      now: () => now,
      today: () => TODAY,
      timeZone: () => TZ,
    } as unknown as ClockService;
    const transactions = { run: vi.fn((fn) => fn({})) } as unknown as TransactionService;
    service = new FocusSessionsService(repo, quests, transactions, clock);
  });

  describe('manual time (rule 13)', () => {
    it('without a start, fits in the first free time from 07:00', async () => {
      blocks = [{ startedAt: at('07:00'), endedAt: at('08:00') }];
      const result = await service.create({ questId: 1, day: TODAY, minutes: 30 });
      expect(created()).toMatchObject({
        manual: true,
        effectiveSec: 1800,
        plannedSec: 0,
        startedAt: at('08:00'),
        endedAt: at('08:30'),
        categoryId: 3,
        typeId: 2,
      });
      expect(result).toMatchObject({ manual: true });
      // o tempo registrado fixa o plano do dia e congela a XP base
      expect(quests.markActivity).toHaveBeenCalledWith(1, TODAY, {});
    });

    it('B14: a start that overlaps another session is refused and nothing is recorded', async () => {
      blocks = [{ startedAt: at('09:00'), endedAt: at('09:30') }];
      await expect(
        service.create({ questId: 1, day: TODAY, minutes: 30, start: '09:15' }),
      ).rejects.toMatchObject({
        code: 'FOCUS_TIME_CONFLICT',
        message:
          'O horário coincide com outra sessão ou excede o dia. Ajuste o início em Horário e observação.',
      });
      expect(repo.createSession).not.toHaveBeenCalled();
    });

    it('B14: the session in progress counts until the larger of elapsed time and limit', async () => {
      run = {
        questId: 1,
        day: TODAY,
        mode: 0,
        isBreak: false,
        limitSec: 1500,
        startedAt: at('14:50'),
        resumedAt: at('14:50'),
        spentMs: 0,
        pausedMs: 0,
        pauses: 0,
        pausedAt: null,
        offsetSec: 0,
        checkpointAt: at('14:50'),
      };
      await expect(
        service.create({ questId: 1, day: TODAY, minutes: 10, start: '15:05' }),
      ).rejects.toMatchObject({ code: 'FOCUS_TIME_CONFLICT' });
      await service.create({ questId: 1, day: TODAY, minutes: 10, start: '15:15' });
      expect(created()).toMatchObject({ startedAt: at('15:15') });
    });

    it('a session that would pass the end of the day is refused', async () => {
      await expect(
        service.create({ questId: 1, day: TODAY, minutes: 60, start: '23:30' }),
      ).rejects.toMatchObject({ code: 'FOCUS_TIME_CONFLICT' });
    });

    it('only days until today', async () => {
      await expect(
        service.create({ questId: 1, day: '2026-12-19', minutes: 10 }),
      ).rejects.toMatchObject({ code: 'FOCUS_DAY_INVALID' });
      await expect(
        service.create({ questId: 1, day: '2026-02-31', minutes: 10 }),
      ).rejects.toMatchObject({ code: 'FOCUS_DAY_INVALID' });
    });

    it('only quests pending until today (not done, not cancelled, not in the future)', async () => {
      quests.find.mockResolvedValueOnce(quest({ id: 6, doneOn: TODAY }));
      await expect(service.create({ questId: 6, day: TODAY, minutes: 10 })).rejects.toMatchObject({
        code: 'FOCUS_QUEST_NOT_ELIGIBLE',
      });
      quests.find.mockResolvedValueOnce(quest({ id: 4, date: '2026-12-20' }));
      await expect(service.create({ questId: 4, day: TODAY, minutes: 10 })).rejects.toMatchObject({
        code: 'FOCUS_QUEST_NOT_ELIGIBLE',
      });
      quests.find.mockResolvedValueOnce(quest({ id: 5, cancelled: true }));
      await expect(service.create({ questId: 5, day: TODAY, minutes: 10 })).rejects.toMatchObject({
        code: 'FOCUS_QUEST_NOT_ELIGIBLE',
      });
      await expect(service.create({ questId: 99, day: TODAY, minutes: 10 })).rejects.toMatchObject({
        code: 'QUEST_NOT_FOUND',
      });
      expect(repo.createSession).not.toHaveBeenCalled();
    });

    it('records under the timer lock (no double record with a finish at the same time)', async () => {
      await service.create({ questId: 1, day: TODAY, minutes: 10 });
      expect(repo.lockRun.mock.invocationCallOrder[0]).toBeLessThan(
        repo.findRun.mock.invocationCallOrder[0],
      );
    });

    it('correcting the recovered session replaces the timer (which does not block the time)', async () => {
      run = {
        questId: 1,
        day: TODAY,
        mode: 0,
        isBreak: false,
        limitSec: 1500,
        startedAt: at('09:00'),
        resumedAt: null,
        spentMs: 600_000,
        pausedMs: 0,
        pauses: 0,
        pausedAt: at('09:10'),
        offsetSec: 0,
        checkpointAt: at('09:10'),
      };
      await service.create({
        questId: 1,
        day: TODAY,
        minutes: 12,
        start: '09:00',
        replaceRun: true,
      });
      expect(repo.deleteRun).toHaveBeenCalled();
      expect(created()).toMatchObject({ effectiveSec: 720, startedAt: at('09:00') });
    });
  });

  describe('correct and remove', () => {
    it('correcting turns the record into a manual one and ignores its own time', async () => {
      repo.findSession.mockResolvedValue(
        session({ manual: false, interrupted: true, pausedSec: 60 }),
      );
      blocks = [];
      await service.update(7, { minutes: 45, start: '09:00', note: 'Revisado' });
      expect(repo.listDayBlocks).toHaveBeenCalledWith(TODAY, 7, {});
      expect(repo.updateSession).toHaveBeenCalledWith(
        7,
        expect.objectContaining({
          effectiveSec: 2700,
          interrupted: false,
          pausedSec: 0,
          note: 'Revisado',
          startedAt: at('09:00'),
        }),
        {},
      );
    });

    it('an unknown record answers 404', async () => {
      repo.findSession.mockResolvedValue(null);
      await expect(service.remove(1)).rejects.toMatchObject({ code: 'FOCUS_SESSION_NOT_FOUND' });
    });
  });

  describe('timer parts', () => {
    const part = {
      questId: 1,
      day: TODAY,
      startedAt: at('10:00'),
      effectiveSec: 1500,
      pausedSec: 0,
      pauses: 0,
      plannedSec: 1500,
      interrupted: false,
    };

    it('records at the real time when it is free', async () => {
      expect(await service.recordPart(part, { strict: true }, {} as never)).toBe(true);
      expect(created()).toMatchObject({
        startedAt: at('10:00'),
        endedAt: at('10:25'),
        manual: false,
      });
    });

    it('moves after the session it would overlap', async () => {
      blocks = [{ startedAt: at('10:10'), endedAt: at('10:40') }];
      await service.recordPart(part, { strict: true }, {} as never);
      expect(created()).toMatchObject({ startedAt: at('10:40') });
    });

    it('with no room in the day, strict mode records nothing', async () => {
      blocks = [{ startedAt: at('00:00'), endedAt: at('23:59') }];
      expect(await service.recordPart(part, { strict: true }, {} as never)).toBe(false);
      expect(repo.createSession).not.toHaveBeenCalled();
    });
  });

  it('B19: a session whose quest no longer exists has no title (shown as "Quest removida")', async () => {
    repo.listSessions.mockResolvedValue([session({ questId: null, quest: null })]);
    expect(await service.list({ day: TODAY })).toEqual([
      expect.objectContaining({
        questId: null,
        questTitle: null,
        startTime: '09:00',
        endTime: '09:30',
      }),
    ]);
  });

  it('lists sessions by id for the dashboard, and skips the query when there are none', async () => {
    repo.listSessionsByIds.mockResolvedValue([session({ id: 4 })]);
    expect(await service.listByIds([4])).toEqual([expect.objectContaining({ id: 4 })]);
    expect(await service.listByIds([])).toEqual([]);
    expect(repo.listSessionsByIds).toHaveBeenCalledTimes(1);
  });

  it('asks for a day or a quest to list', async () => {
    await expect(service.list({})).rejects.toMatchObject({ code: 'FOCUS_FILTER_REQUIRED' });
  });
});
