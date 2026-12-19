import type { Mocked } from 'vitest';
import type { ClockService } from '../../common/clock/clock.service.js';
import type { CatalogService } from '../catalog/catalog.service.js';
import type { FocusSessionsService } from '../focus/focus-sessions.service.js';
import type { PlayerService } from '../player/player.service.js';
import type { ProgressService } from '../progress/progress.service.js';
import { DashboardService } from './dashboard.service.js';
import type { DashboardRepository } from './dashboard.repository.js';

const TODAY = '2026-12-18';

describe('DashboardService', () => {
  let service: DashboardService;
  let repository: Mocked<DashboardRepository>;
  let sessions: Mocked<FocusSessionsService>;

  beforeEach(() => {
    repository = {
      quests: vi.fn().mockResolvedValue([
        {
          id: 1,
          title: 'Estudar',
          date: TODAY,
          estimateMin: 30,
          categoryId: 1,
          typeId: null,
          priority: false,
          delivery: false,
          doneOn: TODAY,
          cancelled: false,
          removedAt: null,
          xpBase: 20,
          moves: [],
        },
      ]),
      sessions: vi.fn().mockResolvedValue([
        {
          id: 10,
          questId: 1,
          day: TODAY,
          effectiveSec: 3600,
          categoryId: 1,
          typeId: null,
          manual: false,
        },
      ]),
      plans: vi.fn().mockResolvedValue([]),
      reviews: vi.fn().mockResolvedValue([]),
      goals: vi.fn().mockResolvedValue([]),
    } as unknown as Mocked<DashboardRepository>;
    sessions = {
      list: vi.fn().mockResolvedValue([{ id: 10 }, { id: 11 }]),
    } as unknown as Mocked<FocusSessionsService>;
    service = new DashboardService(
      repository,
      {
        get: vi.fn().mockResolvedValue({ weekStart: 1, restDays: [0], dailyGoalMin: 0 }),
      } as unknown as PlayerService,
      {
        get: vi.fn().mockResolvedValue({
          categories: [{ id: 1, name: 'IA', color: '#6ccfff' }],
          types: [],
          reasons: [],
        }),
      } as unknown as CatalogService,
      sessions,
      {
        stats: vi.fn().mockResolvedValue({ xpByDay: { [TODAY]: 60 } }),
      } as unknown as ProgressService,
      { today: () => TODAY } as ClockService,
    );
  });

  describe('overview', () => {
    it('monta o período, a comparação e os indicadores', async () => {
      const result = await service.overview({});
      expect(result).toMatchObject({
        period: 'week',
        match: true,
        today: TODAY,
        empty: false,
        range: {
          start: '2026-12-14',
          end: TODAY,
          compareStart: '2026-12-07',
          compareEnd: '2026-12-11',
        },
      });
      expect(result.indicators[0]).toEqual({ key: 'focus', value: 3600, previous: 0 });
      expect(result.categories[0]).toMatchObject({ name: 'IA', seconds: 3600, share: 100 });
    });

    it('período sem registros vem vazio', async () => {
      const result = await service.overview({ period: 'lastMonth' });
      expect(result.empty).toBe(true);
      expect(result.indicators[2].value).toBeNull();
    });

    it('filtro sem resultado deixa o período vazio e devolve o filtro aplicado', async () => {
      const result = await service.overview({ category: 'none' });
      expect(result.empty).toBe(true);
      expect(result.filters.category).toBe('none');
    });

    it('personalizado de 366 dias é aceito', async () => {
      await expect(
        service.overview({ period: 'custom', start: '2025-12-18', end: TODAY }),
      ).resolves.toMatchObject({ period: 'custom' });
    });

    it('personalizado com 400 dias recusa com o limite', async () => {
      await expect(
        service.overview({ period: 'custom', start: '2025-11-14', end: TODAY }),
      ).rejects.toMatchObject({ code: 'DASHBOARD_PERIOD_LIMIT' });
    });

    it('personalizado sem datas, invertido ou no futuro é inválido', async () => {
      for (const query of [
        { period: 'custom' as const },
        { period: 'custom' as const, start: TODAY, end: '2026-12-10' },
        { period: 'custom' as const, start: '2026-12-10', end: '2026-12-19' },
      ]) {
        await expect(service.overview(query)).rejects.toMatchObject({
          code: 'DASHBOARD_PERIOD_INVALID',
        });
      }
    });
  });

  describe('day', () => {
    it('traz só as sessões do recorte e o XP do dia', async () => {
      const detail = await service.day(TODAY, {});
      expect(detail.xp).toBe(60);
      expect(detail.sessions).toEqual([{ id: 10 }]);
      expect(detail.completed).toBe(1);
    });

    it('com `filtered`, os filtros valem para o dia', async () => {
      const detail = await service.day(TODAY, { filtered: true, category: '2' });
      expect(detail.planned).toBe(0);
      expect(detail.sessions).toEqual([]);
    });

    it('sem `filtered`, os filtros são ignorados', async () => {
      expect((await service.day(TODAY, { category: '2' })).planned).toBe(1);
    });

    it('dia inválido é recusado', async () => {
      await expect(service.day('2026-02-30', {})).rejects.toMatchObject({
        code: 'DASHBOARD_DAY_INVALID',
      });
    });
  });

  describe('category', () => {
    it('detalha a categoria pelo id e a "não categorizado" por `none`', async () => {
      expect(await service.category('1', {})).toMatchObject({ categoryId: 1, completed: 1 });
      expect(await service.category('none', {})).toMatchObject({ categoryId: null, completed: 0 });
    });

    it('id inválido é recusado', async () => {
      await expect(service.category('abc', {})).rejects.toMatchObject({
        code: 'DASHBOARD_CATEGORY_INVALID',
      });
    });
  });

  describe('evidence', () => {
    it('insight inexistente responde 404', async () => {
      await expect(service.evidence('attention:nada', {})).rejects.toMatchObject({
        code: 'DASHBOARD_INSIGHT_NOT_FOUND',
        statusCode: 404,
      });
    });
  });
});
