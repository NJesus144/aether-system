import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { TransactionService } from '../../database/transaction.service.js';
import type { CatalogService } from '../catalog/catalog.service.js';
import type { QuestRow } from '../quests/quests.repository.js';
import type { QuestsService } from '../quests/quests.service.js';
import type { SaveReviewDto } from './dto/save-review.dto.js';
import type { ReviewRow, ReviewsRepository } from './reviews.repository.js';
import { ReviewsService } from './reviews.service.js';

const TODAY = '2026-12-18';
const NOW = new Date('2026-12-18T21:00:00Z');

const pendingQuest = (id: number) => ({ id, date: TODAY, priority: false }) as unknown as QuestRow;

function reviewRow(items: { questId: number }[] = []): ReviewRow {
  return {
    day: TODAY,
    rating: null,
    wentWell: '',
    hindered: '',
    changeTomorrow: '',
    closedAt: NOW,
    items: items.map((i) => ({
      questId: i.questId,
      action: 'keep',
      targetDay: null,
      reasonId: null,
      note: '',
      quest: { title: 'T' },
      reason: null,
    })),
  } as unknown as ReviewRow;
}

describe('ReviewsService', () => {
  let service: ReviewsService;
  let repo: Mocked<ReviewsRepository>;
  let quests: Mocked<QuestsService>;
  let catalog: Mocked<CatalogService>;
  let stored: ReviewRow | null;

  const dto = (over: Partial<SaveReviewDto> = {}): SaveReviewDto => ({ items: [], ...over });

  beforeEach(() => {
    stored = null;
    repo = {
      lockDay: vi.fn(),
      find: vi.fn(async () => stored ?? reviewRow()),
      days: vi.fn().mockResolvedValue([]),
      upsert: vi.fn(),
      upsertItem: vi.fn(),
    } as unknown as Mocked<ReviewsRepository>;
    quests = {
      pendingOn: vi.fn().mockResolvedValue([pendingQuest(1), pendingQuest(2)]),
      beforeLeaving: vi.fn(),
      lockPlan: vi.fn(),
      cancelIn: vi.fn(),
      reschedule: vi.fn(),
    } as unknown as Mocked<QuestsService>;
    catalog = {
      reasonStatus: vi.fn().mockResolvedValue('active'),
    } as unknown as Mocked<CatalogService>;
    const transactions = {
      run: vi.fn((fn: (tx: unknown) => unknown) => fn({})),
    } as unknown as TransactionService;
    service = new ReviewsService(repo, quests, catalog, transactions, {
      today: () => TODAY,
      now: () => NOW,
    } as ClockService);
  });

  it('regra 3: "Escolher data" needs a future date', async () => {
    for (const targetDay of [undefined, TODAY, '2026-12-01', '2026-02-31']) {
      await expect(
        service.save(TODAY, dto({ items: [{ questId: 1, action: 'date', targetDay }] })),
      ).rejects.toMatchObject({ code: 'REVIEW_DATE_FUTURE_REQUIRED' });
    }
    expect(repo.upsert).not.toHaveBeenCalled();
  });

  it('regra 5: tomorrow, date and undated become reschedules with reason and note', async () => {
    await service.save(
      TODAY,
      dto({
        items: [
          { questId: 1, action: 'tomorrow', reasonId: 7, note: 'cansado' },
          { questId: 2, action: 'date', targetDay: '2026-12-25' },
        ],
      }),
    );
    expect(quests.reschedule).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ id: 1 }),
      '2026-12-19',
      { on: TODAY, reasonId: 7, note: 'cansado' },
      expect.anything(),
    );
    expect(quests.reschedule).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ id: 2 }),
      '2026-12-25',
      expect.anything(),
      expect.anything(),
    );
    expect(repo.upsertItem).toHaveBeenCalledTimes(2);
  });

  it('regra 5: undated moves to no date, cancel cancels and keep keeps', async () => {
    quests.pendingOn.mockResolvedValue([pendingQuest(1), pendingQuest(2), pendingQuest(3)]);
    await service.save(
      TODAY,
      dto({
        items: [
          { questId: 1, action: 'undated' },
          { questId: 2, action: 'cancel' },
          { questId: 3, action: 'keep', reasonId: 4 },
        ],
      }),
    );
    expect(quests.reschedule).toHaveBeenCalledTimes(1);
    expect(quests.reschedule).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1 }),
      null,
      expect.anything(),
      expect.anything(),
    );
    expect(quests.cancelIn).toHaveBeenCalledWith(2, expect.anything());
    expect(repo.upsertItem).toHaveBeenCalledTimes(3);
  });

  it('regra 5: fixes the day plan before changing anything, inside the day lock', async () => {
    const order: string[] = [];
    repo.lockDay.mockImplementation(async () => void order.push('lock'));
    quests.lockPlan.mockImplementation(async () => void order.push('plan'));
    quests.reschedule.mockImplementation(async () => {
      order.push('move');
      return { row: pendingQuest(1), priorityDropped: false };
    });
    await service.save(TODAY, dto({ items: [{ questId: 1, action: 'tomorrow' }] }));
    expect(order).toEqual(['lock', 'plan', 'move']);
  });

  it('regra 5: the review row is written before its items (the items point to it)', async () => {
    const order: string[] = [];
    repo.upsert.mockImplementation(async () => void order.push('review'));
    repo.upsertItem.mockImplementation(async () => void order.push('item'));
    await service.save(TODAY, dto({ items: [{ questId: 1, action: 'keep' }] }));
    expect(order).toEqual(['review', 'item']);
  });

  it('regra 1 (etapa 6): an archived reason is refused before anything is written', async () => {
    catalog.reasonStatus.mockResolvedValue('archived');
    await expect(
      service.save(TODAY, dto({ items: [{ questId: 1, action: 'keep', reasonId: 5 }] })),
    ).rejects.toMatchObject({ code: 'QUEST_REASON_ARCHIVED' });
  });

  it('regra 5: an unknown reason is refused before anything is written', async () => {
    catalog.reasonStatus.mockResolvedValue('missing');
    await expect(
      service.save(TODAY, dto({ items: [{ questId: 1, action: 'keep', reasonId: 99 }] })),
    ).rejects.toMatchObject({ code: 'QUEST_REASON_NOT_FOUND' });
    expect(repo.upsert).not.toHaveBeenCalled();
  });

  it('refuses a quest that is not pending, and the same quest twice', async () => {
    await expect(
      service.save(TODAY, dto({ items: [{ questId: 99, action: 'keep' }] })),
    ).rejects.toMatchObject({ code: 'REVIEW_QUEST_NOT_PENDING' });
    await expect(
      service.save(
        TODAY,
        dto({
          items: [
            { questId: 1, action: 'keep' },
            { questId: 1, action: 'cancel' },
          ],
        }),
      ),
    ).rejects.toMatchObject({ code: 'REVIEW_ITEM_DUPLICATED' });
  });

  it('refuses a future day', async () => {
    await expect(service.save('2026-12-19', dto())).rejects.toMatchObject({
      code: 'REVIEW_DAY_FUTURE',
    });
  });

  it('regra 6: closing again updates the review and does not repeat the moves', async () => {
    // 1 já foi encaminhada na primeira vez: não está mais pendente, mas tem item gravado.
    stored = reviewRow([{ questId: 1 }]);
    quests.pendingOn.mockResolvedValue([pendingQuest(2)]);
    await service.save(
      TODAY,
      dto({
        rating: 4,
        items: [
          { questId: 1, action: 'tomorrow' },
          { questId: 2, action: 'keep' },
        ],
      }),
    );
    expect(quests.reschedule).not.toHaveBeenCalled();
    expect(repo.upsertItem).toHaveBeenCalledTimes(1);
    expect(repo.upsert).toHaveBeenCalledWith(
      TODAY,
      expect.objectContaining({ rating: 4 }),
      NOW,
      expect.anything(),
    );
  });

  it('regra 6: the review is one row per day (upsert), so the bonus is paid once', async () => {
    await service.save(TODAY, dto());
    await service.save(TODAY, dto({ rating: 2 }));
    expect(repo.upsert).toHaveBeenCalledTimes(2);
    expect(repo.upsert.mock.calls.every((c) => c[0] === TODAY)).toBe(true);
  });

  it('a move out of focus is checked before the transaction (cancel closes it, move refuses)', async () => {
    quests.pendingOn.mockResolvedValue([pendingQuest(1), pendingQuest(2), pendingQuest(3)]);
    await service.save(
      TODAY,
      dto({
        items: [
          { questId: 1, action: 'cancel' },
          { questId: 2, action: 'tomorrow' },
          { questId: 3, action: 'keep' },
        ],
      }),
    );
    expect(quests.beforeLeaving).toHaveBeenCalledWith(1, 'close');
    expect(quests.beforeLeaving).toHaveBeenCalledWith(2, 'move');
    expect(quests.beforeLeaving).toHaveBeenCalledTimes(2);
  });

  it('rating and reflections are optional', async () => {
    await service.save(TODAY, dto());
    expect(repo.upsert).toHaveBeenCalledWith(
      TODAY,
      { rating: null, wentWell: '', hindered: '', changeTomorrow: '' },
      NOW,
      expect.anything(),
    );
  });
});
