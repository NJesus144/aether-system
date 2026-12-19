import { isValidDate, secondsOfDay } from '@aether/domain';
import { Injectable } from '@nestjs/common';
import { ClockService } from '../../common/clock/clock.service.js';
import { NotFoundError, ValidationError } from '../../common/errors/index.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { FocusSessionsService } from '../focus/focus-sessions.service.js';
import { PlayerService } from '../player/player.service.js';
import { ProgressService } from '../progress/progress.service.js';
import {
  analyze,
  buildInsights,
  calendar,
  categoryDetail,
  categoryShares,
  dayDetail,
  goalsView,
  indicators,
  insightEvidence,
  insightsSummary,
  isEmpty,
  Ledger,
  NO_FILTERS,
  obstacles,
  estimateErrors,
  type Analysis,
  type DashboardData,
  type Filters,
} from './dashboard-analytics.js';
import { customProblem, periodBounds, type PeriodRequest } from './dashboard-periods.js';
import {
  chartWithErrors,
  completion,
  concentration,
  deferredTasks,
  deliveries,
  reflections,
  typeDetail,
  typeShares,
} from './dashboard-tabs.js';
import { DashboardRepository } from './dashboard.repository.js';
import type { DashboardQuery, DayDetailQuery } from './dto/dashboard.query.js';
import type {
  CategoryDetailResponse,
  DayDetailResponse,
  DiagnosisResponse,
  EvidenceResponse,
  ExecutionResponse,
  OverviewResponse,
  TypeDetailResponse,
} from './dto/dashboard.response.js';

interface Prepared {
  ledger: Ledger;
  request: PeriodRequest;
  filters: Filters;
  a: Analysis;
  b: Analysis;
  range: OverviewResponse['range'];
}

/**
 * Dashboard: lê os fatos e entrega os números calculados por `dashboard-analytics` (puro).
 * Aqui ficam só a validação do pedido, a leitura dos dados e a montagem da resposta.
 */
@Injectable()
export class DashboardService {
  constructor(
    private readonly repository: DashboardRepository,
    private readonly player: PlayerService,
    private readonly catalog: CatalogService,
    private readonly sessions: FocusSessionsService,
    private readonly progress: ProgressService,
    private readonly clock: ClockService,
  ) {}

  async overview(query: DashboardQuery): Promise<OverviewResponse> {
    const { ledger, request, filters, a, b, range } = await this.prepare(query);
    return {
      period: request.period,
      match: request.match,
      today: ledger.data.today,
      weekStart: ledger.data.weekStart,
      range,
      filters: {
        category: filters.category === null ? null : String(filters.category),
        type: filters.type,
        priority: filters.priority,
        delivery: filters.delivery,
      },
      empty: isEmpty(a),
      indicators: indicators(a, b),
      calendar: calendar(ledger, a, request.period),
      categories: categoryShares(ledger, a),
      goals: goalsView(ledger, a, filters),
      insights: insightsSummary(buildInsights(ledger, a, b, filters)),
    };
  }

  /** Aba Execução: previsto × realizado, conclusão, entregas, concentração e tipos. */
  async execution(query: DashboardQuery): Promise<ExecutionResponse> {
    const { ledger, filters, a, b } = await this.prepare(query);
    const { recordIds, ...focus } = concentration(a);
    return {
      chart: chartWithErrors(ledger, a, filters),
      completion: completion(ledger, a),
      deliveries: deliveries(ledger, a, b),
      concentration: { ...focus, records: await this.sessions.listByIds(recordIds) },
      types: typeShares(ledger, a),
    };
  }

  /** Aba Diagnóstico: impedimentos, adiadas, erros de estimativa, padrões e reflexões. */
  async diagnosis(query: DashboardQuery): Promise<DiagnosisResponse> {
    const { ledger, filters, a, b } = await this.prepare(query);
    return {
      obstacles: obstacles(ledger, a, b),
      deferred: deferredTasks(ledger, a),
      estimateErrors: estimateErrors(ledger, a),
      insights: insightsSummary(buildInsights(ledger, a, b, filters), true),
      reflections: reflections(ledger, a, filters),
    };
  }

  /** Detalhe de um dia; `filtered` aplica os filtros da tela (o calendário), senão olha o dia inteiro. */
  async day(day: string, query: DayDetailQuery): Promise<DayDetailResponse> {
    if (!isValidDate(day)) throw new ValidationError('DASHBOARD_DAY_INVALID');
    const ledger = await this.load();
    const filters = query.filtered ? this.filtersOf(query) : NO_FILTERS;
    const [stats, onDay] = await Promise.all([this.progress.stats(), this.sessions.list({ day })]);
    const { sessionIds, ...detail } = dayDetail(ledger, day, filters, stats.xpByDay[day] ?? 0);
    const ids = new Set(sessionIds);
    return { ...detail, sessions: onDay.filter((s) => ids.has(s.id)) };
  }

  /** As quests que contribuíram com o tempo de uma categoria (`none` = não categorizado). */
  async category(id: string, query: DashboardQuery): Promise<CategoryDetailResponse> {
    if (!/^(none|[1-9]\d{0,9})$/.test(id)) throw new ValidationError('DASHBOARD_CATEGORY_INVALID');
    const { ledger, a, b } = await this.prepare(query);
    return categoryDetail(ledger, a, b, id === 'none' ? null : Number(id));
  }

  /** Concluídas e sessões de um tipo de atividade (`none` = sem tipo). */
  async type(id: string, query: DashboardQuery): Promise<TypeDetailResponse> {
    if (!/^(none|[1-9]\d{0,9})$/.test(id)) throw new ValidationError('DASHBOARD_TYPE_INVALID');
    const { ledger, a, b } = await this.prepare(query);
    return typeDetail(ledger, a, b, id === 'none' ? null : Number(id));
  }

  /** Os dados que originaram um insight, recalculados com o mesmo período e filtros. */
  async evidence(key: string, query: DashboardQuery): Promise<EvidenceResponse> {
    const { ledger, filters, a, b } = await this.prepare(query);
    const found = insightEvidence(buildInsights(ledger, a, b, filters), key);
    if (!found) throw new NotFoundError('DASHBOARD_INSIGHT_NOT_FOUND');
    return found;
  }

  private filtersOf(query: DashboardQuery): Filters {
    return {
      category:
        query.category === undefined
          ? null
          : query.category === 'none'
            ? 'none'
            : Number(query.category),
      type: query.type ?? null,
      priority: query.priority ?? false,
      delivery: query.delivery ?? false,
    };
  }

  private async prepare(query: DashboardQuery): Promise<Prepared> {
    const ledger = await this.load();
    const { today, weekStart } = ledger.data;
    const request: PeriodRequest = {
      period: query.period ?? 'week',
      start: query.start,
      end: query.end,
      match: query.match ?? true,
    };
    if (request.period === 'custom') {
      const problem = customProblem(request.start ?? '', request.end ?? '', today);
      if (problem === 'limit') throw new ValidationError('DASHBOARD_PERIOD_LIMIT');
      if (problem) throw new ValidationError('DASHBOARD_PERIOD_INVALID');
    }
    const range = periodBounds(request, today, weekStart);
    const filters = this.filtersOf(query);
    return {
      ledger,
      request,
      filters,
      range,
      a: analyze(ledger, range.start, range.end, filters),
      b: analyze(ledger, range.compareStart, range.compareEnd, filters),
    };
  }

  private async load(): Promise<Ledger> {
    const [player, catalog, quests, sessions, plans, reviews, goals] = await Promise.all([
      this.player.get(),
      this.catalog.get(),
      this.repository.quests(),
      this.repository.sessions(),
      this.repository.plans(),
      this.repository.reviews(),
      this.repository.goals(),
    ]);
    const timeZone = this.clock.timeZone();
    const data: DashboardData = {
      today: this.clock.today(),
      weekStart: player.weekStart,
      restDays: player.restDays,
      dailyGoalMin: player.dailyGoalMin,
      quests: quests.map((q) => ({
        id: q.id,
        title: q.title,
        date: q.date,
        estimateMin: q.estimateMin,
        categoryId: q.categoryId,
        typeId: q.typeId,
        priority: q.priority,
        delivery: q.delivery,
        reference: q.reference,
        doneOn: q.doneOn,
        cancelled: q.cancelled,
        removed: q.removedAt !== null,
        started: q.xpBase !== null,
        moves: q.moves,
      })),
      sessions: sessions.map((s) => ({
        id: s.id,
        questId: s.questId,
        day: s.day,
        seconds: s.effectiveSec,
        categoryId: s.categoryId,
        typeId: s.typeId,
        manual: s.manual,
        startSec: secondsOfDay(timeZone, s.startedAt),
        interrupted: s.interrupted,
        pauses: s.pauses,
      })),
      plans,
      reviews,
      goals,
      categories: catalog.categories.map((c) => ({ id: c.id, name: c.name, color: c.color })),
      reasons: catalog.reasons.map((r) => ({ id: r.id, name: r.name })),
      typePositions: Object.fromEntries(catalog.types.map((t) => [t.id, t.position])),
      types: catalog.types.map((t) => ({ id: t.id, name: t.name, position: t.position })),
    };
    return new Ledger(data);
  }
}
