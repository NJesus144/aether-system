import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { TransactionService } from '../../database/transaction.service.js';
import type { CatalogService } from '../catalog/catalog.service.js';
import type { DayPlansService } from '../days/day-plans.service.js';
import type { CreateQuestDto } from './dto/create-quest.dto.js';
import { QuestsService } from './quests.service.js';
import type { QuestRow, QuestsRepository } from './quests.repository.js';

const TODAY = '2026-12-18';
const TOMORROW = '2026-12-19';

function row(partial: Partial<QuestRow> = {}): QuestRow {
  return {
    id: 1,
    title: 'Escrever relatório',
    description: '',
    reference: '',
    date: TODAY,
    estimateMin: null,
    categoryId: null,
    typeId: null,
    priority: false,
    delivery: false,
    attribute: 'auto',
    earnedAttribute: null,
    doneOn: null,
    doneAt: null,
    cancelled: false,
    xpBase: null,
    position: 1,
    createdOn: TODAY,
    seriesId: null,
    category: null,
    type: null,
    moves: [],
    ...partial,
  };
}

describe('QuestsService', () => {
  let service: QuestsService;
  let repo: Mocked<QuestsRepository>;
  let catalog: Mocked<CatalogService>;
  let plans: Mocked<DayPlansService>;

  beforeEach(() => {
    repo = {
      findById: vi.fn(),
      create: vi.fn(async (data) => row({ ...data, id: 9 })),
      update: vi.fn(async (id, data) => row({ id, ...(data as Partial<QuestRow>) })),
      maxPosition: vi.fn().mockResolvedValue(4),
      countPriorities: vi.fn().mockResolvedValue(0),
      priorityIds: vi.fn().mockResolvedValue([]),
      addMove: vi.fn(),
      popCompletionMove: vi.fn(),
      listGroup: vi.fn(),
      swapPositions: vi.fn(),
      listMoves: vi.fn().mockResolvedValue([]),
    } as unknown as Mocked<QuestsRepository>;
    catalog = {
      categoryExists: vi.fn().mockResolvedValue(true),
      typeExists: vi.fn().mockResolvedValue(true),
      reasonExists: vi.fn().mockResolvedValue(true),
    } as unknown as Mocked<CatalogService>;
    plans = { lock: vi.fn() } as unknown as Mocked<DayPlansService>;
    const transactions = { run: vi.fn((fn) => fn({})) } as unknown as TransactionService;
    const clock = {
      today: () => TODAY,
      now: () => new Date('2026-12-18T15:00:00Z'),
    } as ClockService;
    service = new QuestsService(repo, catalog, plans, transactions, clock);
  });

  describe('create', () => {
    const dto = (partial: Partial<CreateQuestDto> = {}): CreateQuestDto => ({
      title: 'Nova',
      date: TODAY,
      ...partial,
    });

    it('creates with only the title, trimmed, at the end of the list', async () => {
      await service.create(dto({ title: '  Nova  ' }));
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Nova', position: 5, attribute: 'auto', priority: false }),
      );
    });

    it('rejects a blank title', async () => {
      await expect(service.create(dto({ title: '   ' }))).rejects.toMatchObject({
        code: 'QUEST_TITLE_REQUIRED',
      });
      expect(repo.create).not.toHaveBeenCalled();
    });

    it('rejects an invalid date', async () => {
      await expect(service.create(dto({ date: '1999-01-01' }))).rejects.toMatchObject({
        code: 'QUEST_DATE_INVALID',
      });
    });

    it('rejects a priority without date', async () => {
      await expect(service.create(dto({ date: null, priority: true }))).rejects.toMatchObject({
        code: 'QUEST_PRIORITY_NEEDS_DATE',
      });
    });

    it('rejects the 4th priority of a day', async () => {
      repo.countPriorities.mockResolvedValue(3);
      await expect(service.create(dto({ priority: true }))).rejects.toMatchObject({
        code: 'QUEST_PRIORITY_LIMIT',
      });
      expect(repo.create).not.toHaveBeenCalled();
    });

    it('accepts the 3rd priority of a day', async () => {
      repo.countPriorities.mockResolvedValue(2);
      await service.create(dto({ priority: true }));
      expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ priority: true }));
    });

    it('rejects an unknown category', async () => {
      catalog.categoryExists.mockResolvedValue(false);
      await expect(service.create(dto({ categoryId: 99 }))).rejects.toMatchObject({
        code: 'QUEST_CATEGORY_NOT_FOUND',
      });
    });

    it('records the creation day as today for a future date and as the date for a past one', async () => {
      await service.create(dto({ date: TOMORROW }));
      expect(repo.create).toHaveBeenLastCalledWith(expect.objectContaining({ createdOn: TODAY }));
      await service.create(dto({ date: '2026-12-01' }));
      expect(repo.create).toHaveBeenLastCalledWith(
        expect.objectContaining({ createdOn: '2026-12-01' }),
      );
    });
  });

  describe('complete', () => {
    it('answers 404 for a missing or removed quest', async () => {
      repo.findById.mockResolvedValue(null);
      await expect(service.complete(1)).rejects.toMatchObject({ code: 'QUEST_NOT_FOUND' });
    });

    it('stores the completion day, freezes base XP and the automatic attribute, and locks the plan', async () => {
      repo.findById.mockResolvedValue(
        row({ title: 'Estudar inglês', estimateMin: 45, priority: true }),
      );
      repo.priorityIds.mockResolvedValue([1]);
      await service.complete(1);
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ doneOn: TODAY, xpBase: 40, earnedAttribute: 'INT' }),
        expect.anything(),
      );
      expect(plans.lock).toHaveBeenCalledWith(TODAY, [1], expect.anything());
      expect(repo.addMove).not.toHaveBeenCalled();
    });

    it('does not overwrite an already frozen base XP', async () => {
      repo.findById.mockResolvedValue(row({ xpBase: 100, estimateMin: 5 }));
      await service.complete(1);
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ xpBase: 100 }),
        expect.anything(),
      );
    });

    it('freezes "none" when the automatic attribute finds nothing', async () => {
      repo.findById.mockResolvedValue(row({ title: 'Ligar para o banco' }));
      await service.complete(1);
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ earnedAttribute: 'none' }),
        expect.anything(),
      );
    });

    it('B3: bringing an undated quest to today records a completion move, not a reschedule', async () => {
      repo.findById.mockResolvedValue(row({ date: null }));
      await service.complete(1);
      expect(repo.addMove).toHaveBeenCalledWith(
        expect.objectContaining({ from: null, to: TODAY, kind: 'completion' }),
        expect.anything(),
      );
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ date: TODAY }),
        expect.anything(),
      );
    });

    it('B3: keeps the priority when the quest comes to today with room', async () => {
      repo.findById.mockResolvedValue(row({ date: '2026-12-10', priority: true }));
      repo.countPriorities.mockResolvedValue(2);
      const result = await service.complete(1);
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.not.objectContaining({ priority: false }),
        expect.anything(),
      );
      expect(result.priorityDropped).toBe(false);
    });

    it('drops the priority only when today is already full', async () => {
      repo.findById.mockResolvedValue(row({ date: '2026-12-10', priority: true }));
      repo.countPriorities.mockResolvedValue(3);
      const result = await service.complete(1);
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ priority: false }),
        expect.anything(),
      );
      expect(result.priorityDropped).toBe(true);
    });

    it('rejects a quest that is already done or cancelled', async () => {
      repo.findById.mockResolvedValue(row({ doneOn: TODAY }));
      await expect(service.complete(1)).rejects.toMatchObject({ code: 'QUEST_ALREADY_DONE' });
      repo.findById.mockResolvedValue(row({ cancelled: true }));
      await expect(service.complete(1)).rejects.toMatchObject({ code: 'QUEST_CANCELLED' });
    });
  });

  describe('undo', () => {
    it('reopens the quest and gives back the date before the completion', async () => {
      repo.findById.mockResolvedValue(row({ doneOn: TODAY, date: TODAY, earnedAttribute: 'INT' }));
      repo.popCompletionMove.mockResolvedValue({ id: 7, from: null });
      await service.undo(1);
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ doneOn: null, doneAt: null, earnedAttribute: null, date: null }),
        expect.anything(),
      );
    });

    it('keeps the date when the quest was done on its own day', async () => {
      repo.findById.mockResolvedValue(row({ doneOn: TODAY }));
      repo.popCompletionMove.mockResolvedValue(null);
      await service.undo(1);
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.not.objectContaining({ date: expect.anything() }),
        expect.anything(),
      );
    });

    it('rejects a quest that is not done', async () => {
      repo.findById.mockResolvedValue(row());
      await expect(service.undo(1)).rejects.toMatchObject({ code: 'QUEST_NOT_DONE' });
    });
  });

  describe('update', () => {
    it('B4: blocks priority and delivery changes on a done quest', async () => {
      repo.findById.mockResolvedValue(row({ doneOn: TODAY }));
      await expect(service.update(1, { priority: true })).rejects.toMatchObject({
        code: 'QUEST_DONE_LOCKED',
      });
      await expect(service.update(1, { delivery: true })).rejects.toMatchObject({
        code: 'QUEST_DONE_LOCKED',
      });
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('B4: accepts the same priority and delivery values on a done quest', async () => {
      repo.findById.mockResolvedValue(row({ doneOn: TODAY, priority: true, delivery: true }));
      await service.update(1, { priority: true, delivery: true, title: 'Outro título' });
      expect(repo.update).toHaveBeenCalled();
    });

    it('blocks a date change on a done quest', async () => {
      repo.findById.mockResolvedValue(row({ doneOn: TODAY }));
      await expect(service.update(1, { date: TOMORROW })).rejects.toMatchObject({
        code: 'QUEST_DONE_LOCKED',
      });
    });

    it('rejects turning a priority on when the day has three', async () => {
      repo.findById.mockResolvedValue(row());
      repo.countPriorities.mockResolvedValue(3);
      await expect(service.update(1, { priority: true })).rejects.toMatchObject({
        code: 'QUEST_PRIORITY_LIMIT',
      });
    });

    it('rejects a priority on an undated quest', async () => {
      repo.findById.mockResolvedValue(row({ date: null }));
      await expect(service.update(1, { priority: true })).rejects.toMatchObject({
        code: 'QUEST_PRIORITY_NEEDS_DATE',
      });
    });

    it('moving a priority to a full day keeps the quest and drops the priority', async () => {
      repo.findById.mockResolvedValue(row({ priority: true }));
      repo.countPriorities.mockResolvedValue(3);
      const result = await service.update(1, { date: TOMORROW });
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ date: TOMORROW, priority: false }),
        expect.anything(),
      );
      expect(repo.addMove).toHaveBeenCalledWith(
        expect.objectContaining({ from: TODAY, to: TOMORROW, priority: true, kind: 'reschedule' }),
        expect.anything(),
      );
      expect(result.priorityDropped).toBe(true);
    });

    it('rejects a blank title', async () => {
      repo.findById.mockResolvedValue(row());
      await expect(service.update(1, { title: ' ' })).rejects.toMatchObject({
        code: 'QUEST_TITLE_REQUIRED',
      });
    });
  });

  describe('move', () => {
    it('records origin, destination, operation day, estimate, priority, reason and note', async () => {
      repo.findById.mockResolvedValue(row({ estimateMin: 30, priority: true }));
      await service.move(1, { date: TOMORROW, reasonId: 3, note: 'Reunião' });
      expect(repo.addMove).toHaveBeenCalledWith(
        {
          questId: 1,
          from: TODAY,
          to: TOMORROW,
          on: TODAY,
          estimateMin: 30,
          priority: true,
          reasonId: 3,
          note: 'Reunião',
          kind: 'reschedule',
        },
        expect.anything(),
      );
    });

    it('moving to "sem data" drops the priority', async () => {
      repo.findById.mockResolvedValue(row({ priority: true }));
      const result = await service.move(1, { date: null });
      expect(repo.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ date: null, priority: false }),
        expect.anything(),
      );
      expect(result.priorityDropped).toBe(true);
    });

    it('rejects the same date, a done quest and an unknown reason', async () => {
      repo.findById.mockResolvedValue(row());
      await expect(service.move(1, { date: TODAY })).rejects.toMatchObject({
        code: 'QUEST_SAME_DATE',
      });
      catalog.reasonExists.mockResolvedValue(false);
      await expect(service.move(1, { date: TOMORROW, reasonId: 9 })).rejects.toMatchObject({
        code: 'QUEST_REASON_NOT_FOUND',
      });
      repo.findById.mockResolvedValue(row({ doneOn: TODAY }));
      await expect(service.move(1, { date: TOMORROW })).rejects.toMatchObject({
        code: 'QUEST_DONE_LOCKED',
      });
    });
  });

  describe('cancel and reopen', () => {
    it('cancels a pending quest and reopens it', async () => {
      repo.findById.mockResolvedValue(row());
      await service.cancel(1);
      expect(repo.update).toHaveBeenCalledWith(1, { cancelled: true });
      repo.findById.mockResolvedValue(row({ cancelled: true }));
      await service.reopen(1);
      expect(repo.update).toHaveBeenLastCalledWith(1, { cancelled: false });
    });

    it('does not cancel a done quest', async () => {
      repo.findById.mockResolvedValue(row({ doneOn: TODAY }));
      await expect(service.cancel(1)).rejects.toMatchObject({ code: 'QUEST_DONE_LOCKED' });
    });

    it('reopening into a full day drops the priority', async () => {
      repo.findById.mockResolvedValue(row({ cancelled: true, priority: true }));
      repo.countPriorities.mockResolvedValue(3);
      await service.reopen(1);
      expect(repo.update).toHaveBeenCalledWith(1, { cancelled: false, priority: false });
    });
  });

  describe('duplicate, reorder and remove', () => {
    it('duplicates as an independent quest: same date, no priority, no history', async () => {
      repo.findById.mockResolvedValue(
        row({
          priority: true,
          delivery: true,
          estimateMin: 20,
          doneOn: TODAY,
          xpBase: 20,
          cancelled: false,
        }),
      );
      await service.duplicate(1);
      const data = repo.create.mock.calls[0][0];
      expect(data).toMatchObject({
        date: TODAY,
        priority: false,
        delivery: true,
        estimateMin: 20,
        position: 5,
      });
      expect(data).not.toHaveProperty('doneOn');
      expect(repo.addMove).not.toHaveBeenCalled();
    });

    it('swaps positions with the neighbor in the same group', async () => {
      repo.findById.mockResolvedValue(row({ id: 2 }));
      repo.listGroup.mockResolvedValue([
        { id: 1, position: 1 },
        { id: 2, position: 2 },
        { id: 3, position: 3 },
      ]);
      await service.reorder(2, { direction: 'up' });
      expect(repo.swapPositions).toHaveBeenCalledWith(
        { id: 2, position: 2 },
        { id: 1, position: 1 },
        expect.anything(),
      );
    });

    it('does nothing when there is no neighbor', async () => {
      repo.findById.mockResolvedValue(row({ id: 1 }));
      repo.listGroup.mockResolvedValue([{ id: 1, position: 1 }]);
      await service.reorder(1, { direction: 'up' });
      expect(repo.swapPositions).not.toHaveBeenCalled();
    });

    it('removes logically with removedAt', async () => {
      repo.findById.mockResolvedValue(row());
      await service.remove(1);
      expect(repo.update).toHaveBeenCalledWith(1, { removedAt: new Date('2026-12-18T15:00:00Z') });
    });
  });

  describe('list', () => {
    it('requires a day or the undated flag, but not both', async () => {
      await expect(service.list({})).rejects.toMatchObject({ code: 'QUEST_DAY_REQUIRED' });
      await expect(service.list({ day: TODAY, undated: true })).rejects.toMatchObject({
        code: 'QUEST_DAY_REQUIRED',
      });
    });
  });

  describe('findOne', () => {
    it('marks a quest with moves as having relevant history', async () => {
      repo.findById.mockResolvedValue(
        row({ moves: [{ from: TODAY, to: TOMORROW, kind: 'reschedule' }] }),
      );
      repo.listMoves.mockResolvedValue([
        {
          id: 1,
          from: TODAY,
          to: TOMORROW,
          on: TODAY,
          estimateMin: null,
          priority: false,
          note: '',
          kind: 'reschedule',
          reason: { name: 'Imprevisto' },
        },
      ]);
      const detail = await service.findOne(1);
      expect(detail.hasHistory).toBe(true);
      expect(detail.moves[0]).toMatchObject({ reasonName: 'Imprevisto', kind: 'reschedule' });
      expect(detail.deferrals).toBe(1);
    });
  });
});
