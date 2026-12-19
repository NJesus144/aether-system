import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { TransactionService } from '../../database/transaction.service.js';
import type { SeriesRepository, SeriesRow } from './series.repository.js';
import { SeriesService } from './series.service.js';

// 2026-12-16 é quarta-feira.
const TODAY = '2026-12-18';

function series(partial: Partial<SeriesRow> = {}): SeriesRow {
  return {
    id: 5,
    frequency: 'daily',
    weekdays: [],
    first: '2026-12-16',
    until: null,
    skip: [],
    title: 'Devocional',
    description: '',
    reference: '',
    estimateMin: null,
    categoryId: null,
    typeId: null,
    priority: false,
    delivery: false,
    attribute: 'auto',
    ...partial,
  };
}

describe('SeriesService', () => {
  let service: SeriesService;
  let repo: Mocked<SeriesRepository>;
  const tx = {} as never;

  beforeEach(() => {
    repo = {
      create: vi.fn(async () => series({ id: 9 })),
      findById: vi.fn(),
      update: vi.fn(),
      listOverlapping: vi.fn().mockResolvedValue([]),
      maxPosition: vi.fn().mockResolvedValue(10),
      existingOccurrences: vi.fn().mockResolvedValue(new Set()),
      countPrioritiesByDay: vi.fn().mockResolvedValue(new Map()),
      insertOccurrences: vi.fn().mockResolvedValue(0),
      removePending: vi.fn(),
    } as unknown as Mocked<SeriesRepository>;
    service = new SeriesService(
      repo,
      { run: vi.fn((fn) => fn(tx)) } as unknown as TransactionService,
      { today: () => TODAY, now: () => new Date('2026-12-18T15:00:00Z') } as ClockService,
    );
  });

  const occasions = () =>
    repo.insertOccurrences.mock.calls.flatMap((c) => c[1].map((o) => o.occasion));
  const flat = () => repo.insertOccurrences.mock.calls.flatMap((c) => c[1]);

  describe('validate (regra 4)', () => {
    it('requires the first date', () => {
      expect(() => service.validate({ frequency: 'daily' }, null)).toThrowError(
        expect.objectContaining({ code: 'SERIES_FIRST_DATE_REQUIRED' }),
      );
    });

    it('requires at least one weekday for "days"', () => {
      expect(() => service.validate({ frequency: 'days', weekdays: [] }, TODAY)).toThrowError(
        expect.objectContaining({ code: 'SERIES_DAYS_REQUIRED' }),
      );
    });

    it('rejects a first date outside the chosen weekdays', () => {
      // 2026-12-18 é sexta (5).
      expect(() => service.validate({ frequency: 'days', weekdays: [1, 3] }, TODAY)).toThrowError(
        expect.objectContaining({ code: 'SERIES_FIRST_MISMATCH' }),
      );
      expect(() => service.validate({ frequency: 'weekly', weekdays: [1] }, TODAY)).toThrowError(
        expect.objectContaining({ code: 'SERIES_FIRST_MISMATCH' }),
      );
    });

    it('rejects workdays starting on a weekend', () => {
      expect(() => service.validate({ frequency: 'workdays' }, '2026-12-19')).toThrowError(
        expect.objectContaining({ code: 'SERIES_FIRST_MISMATCH' }),
      );
    });

    it('accepts matching dates and returns the stored weekdays', () => {
      expect(service.validate({ frequency: 'days', weekdays: [5, 1, 5] }, TODAY)).toEqual([1, 5]);
      expect(service.validate({ frequency: 'weekly' }, TODAY)).toEqual([5]);
      expect(service.validate({ frequency: 'daily' }, TODAY)).toEqual([]);
    });
  });

  describe('generation', () => {
    it('regra 1: materializes only the occurrences of the day, through the unique identity', async () => {
      repo.listOverlapping.mockResolvedValue([series()]);
      await service.materializeDay('2026-12-19');
      expect(occasions()).toEqual(['2026-12-19']);
      expect(flat()[0]).toMatchObject({ seriesId: 5 });
    });

    it('does not generate before the first date nor on skipped or workday-excluded days', async () => {
      repo.listOverlapping.mockResolvedValue([
        series({ frequency: 'workdays', first: '2026-12-18', skip: ['2026-12-21'] }),
      ]);
      await service.materializeRange('2026-12-17', '2026-12-23');
      // 18 sex, 19 sáb, 20 dom, 21 seg (pulada), 22 ter, 23 qua
      expect(occasions()).toEqual(['2026-12-18', '2026-12-22', '2026-12-23']);
    });

    it('regra 2: recovery generates every day of the gap, each on its own day', async () => {
      repo.listOverlapping.mockResolvedValue([series()]);
      await service.materializeRange('2026-12-16', TODAY);
      expect(occasions()).toEqual(['2026-12-16', '2026-12-17', '2026-12-18']);
      expect(flat().map((o) => o.createdOn)).toEqual(['2026-12-16', '2026-12-17', '2026-12-18']);
    });

    it('B15: generate fills from a date up to today', async () => {
      repo.findById.mockResolvedValue(series({ first: '2026-12-15' }));
      await service.generate(5, '2026-12-15', TODAY, tx);
      expect(occasions()).toEqual(['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
    });

    it('regra 5: the occurrence is a priority only while the day has room', async () => {
      repo.listOverlapping.mockResolvedValue([series({ priority: true })]);
      repo.countPrioritiesByDay.mockResolvedValue(
        new Map([
          ['2026-12-17', 2],
          ['2026-12-18', 3],
        ]),
      );
      await service.materializeRange('2026-12-17', '2026-12-18');
      expect(flat().map((o) => o.priority)).toEqual([true, false]);
    });

    it('regra 5: an occurrence that already exists is not counted twice against the day limit', async () => {
      repo.listOverlapping.mockResolvedValue([
        series({ id: 1, priority: true }),
        series({ id: 2, priority: true }),
      ]);
      // O dia já tem 2 prioridades, uma delas a da série 1.
      repo.countPrioritiesByDay.mockResolvedValue(new Map([[TODAY, 2]]));
      repo.existingOccurrences.mockResolvedValue(new Set([`1|${TODAY}`]));
      await service.materializeDay(TODAY);
      expect(flat()).toHaveLength(1);
      expect(flat()[0]).toMatchObject({ seriesId: 2, priority: true });
    });

    it('never regenerates removed occurrences nor spends positions on existing ones', async () => {
      repo.listOverlapping.mockResolvedValue([series({ id: 1 })]);
      repo.existingOccurrences.mockResolvedValue(new Set(['1|2026-12-17']));
      await service.materializeRange('2026-12-16', TODAY);
      expect(occasions()).toEqual(['2026-12-16', '2026-12-18']);
      expect(flat().map((o) => o.position)).toEqual([11, 12]);
    });

    it('a long recovery costs a fixed number of repository calls, not one per day', async () => {
      repo.listOverlapping.mockResolvedValue([
        series({ id: 1, priority: true }),
        series({ id: 2 }),
        series({ id: 3, frequency: 'workdays' }),
      ]);
      await service.materializeRange('2026-12-16', '2027-05-16'); // ~150 dias
      expect(occasions().length).toBeGreaterThan(400);
      expect(repo.existingOccurrences).toHaveBeenCalledTimes(1);
      expect(repo.maxPosition).toHaveBeenCalledTimes(1);
      expect(repo.countPrioritiesByDay).toHaveBeenCalledTimes(1);
      expect(repo.insertOccurrences).toHaveBeenCalledTimes(3);
      const positions = flat().map((o) => o.position);
      expect(new Set(positions).size).toBe(positions.length);
    });
  });

  describe('endAt', () => {
    it('regra 7 (B9): ends at the cutoff and removes pending occurrences from it, except the edited one', async () => {
      repo.findById.mockResolvedValue(series());
      await service.endAt(5, '2026-12-17', { inclusive: true, exceptQuestId: 3 }, tx);
      expect(repo.update).toHaveBeenCalledWith(5, { until: '2026-12-17' }, tx);
      expect(repo.removePending).toHaveBeenCalledWith(
        5,
        { gte: '2026-12-17' },
        expect.any(Date),
        3,
        tx,
      );
    });

    it('regra 9: ending a series removes only what comes after the chosen occurrence', async () => {
      repo.findById.mockResolvedValue(series());
      await service.endAt(5, TODAY, { inclusive: false }, tx);
      expect(repo.update).toHaveBeenCalledWith(5, { until: TODAY }, tx);
      expect(repo.removePending).toHaveBeenCalledWith(
        5,
        { gt: TODAY },
        expect.any(Date),
        undefined,
        tx,
      );
    });

    it('never extends a series that already ended earlier', async () => {
      repo.findById.mockResolvedValue(series({ until: '2026-12-17' }));
      await service.endAt(5, TODAY, { inclusive: false }, tx);
      expect(repo.update).toHaveBeenCalledWith(5, { until: '2026-12-17' }, tx);
    });
  });

  describe('skipDay', () => {
    it('regra 8 (B16): records the day in skip once', async () => {
      repo.findById.mockResolvedValue(series({ skip: ['2026-12-20'] }));
      await service.skipDay(5, '2026-12-19', tx);
      expect(repo.update).toHaveBeenCalledWith(5, { skip: ['2026-12-20', '2026-12-19'] }, tx);
      repo.update.mockClear();
      await service.skipDay(5, '2026-12-20', tx);
      expect(repo.update).not.toHaveBeenCalled();
    });
  });
});
