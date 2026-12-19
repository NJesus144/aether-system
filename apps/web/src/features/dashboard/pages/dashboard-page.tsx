'use client';

import { fmt, indicatorNote, indicatorValue, INDICATORS, INDICATOR_LABELS } from '@aether/domain';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Icon } from '@/components/aether/icons';
import {
  Btn,
  Buttons,
  Empty,
  Heading,
  Metrics,
  Minor,
  Panel,
  Row,
  Tabs,
} from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useFocus } from '@/features/focus/components/focus-provider';
import { openGoalEditor } from '@/features/goals/components/goal-editor';
import { openGoalHistory } from '@/features/goals/components/goal-history';
import { useCatalog, usePlayer } from '@/features/player/hooks';
import { openSettings, SETTINGS_TAB } from '@/features/settings/components/settings-dialog';
import { getErrorMessage } from '@/lib/errors';
import {
  DeferredPanel,
  EstimateErrorsPanel,
  ObstaclesPanel,
  ReflectionsPanel,
} from '../components/diagnosis';
import {
  CompletionPanel,
  ConcentrationPanel,
  DeliveriesPanel,
  PlannedActualPanel,
  WeekBody,
} from '../components/execution';
import {
  CalendarPanel,
  CategoriesPanel,
  GoalsPanel,
  InsightsPanel,
  TypesPanel,
} from '../components/panels';
import {
  CategoryBody,
  dayTitle,
  DayBody,
  EvidenceDialogBody,
  FiltersBody,
  PeriodBody,
  TypeBody,
} from '../components/dialogs';
import type { Execution } from '../api';
import { useDiagnosis, useExecution, useOverview } from '../hooks';
import {
  DEFAULT_FILTERS,
  parseParams,
  PERIODS,
  TABS,
  toQuery,
  toSearch,
  type DashboardParams,
} from '../params';

type ChartBin = Execution['chart']['bins'][number];

/** Tela `/dashboard` (`dashboard()` da V8): cabeçalho, abas e as três abas (Visão geral, Execução, Diagnóstico). */
export function DashboardPage() {
  const ui = useAetherUi();
  const focus = useFocus();
  const router = useRouter();
  const pathname = usePathname();
  const params = parseParams(useSearchParams());
  const query = toQuery(params);
  const overview = useOverview(query);
  const execution = useExecution(query, params.tab === 1);
  const diagnosis = useDiagnosis(query, params.tab === 2);
  const catalog = useCatalog();
  const player = usePlayer();

  const change = (patch: Partial<DashboardParams>) =>
    router.replace(`${pathname}${toSearch({ ...params, ...patch })}`, { scroll: false });
  const clearFilters = () => {
    ui.closeDialog();
    change(DEFAULT_FILTERS);
  };

  const data = overview.data;
  const today = data?.today ?? player.data?.today ?? '';
  const labels = [
    params.category === null
      ? ''
      : params.category === 'none'
        ? 'Não categorizado'
        : (catalog.data?.categories.find((c) => String(c.id) === params.category)?.name ?? ''),
    params.type === null ? '' : (catalog.data?.types.find((t) => t.id === params.type)?.name ?? ''),
    params.priority ? 'Prioridades' : '',
    params.delivery ? 'Entregas' : '',
  ].filter(Boolean);
  const filterCount = [
    params.category !== null,
    params.type !== null,
    params.priority,
    params.delivery,
  ].filter(Boolean).length;
  const filtered = filterCount > 0;

  const openQuest = focus.actions.openQuest;
  const openPeriod = () =>
    ui.openDialog({
      title: 'Período',
      body: (
        <PeriodBody
          params={params}
          today={today}
          fallback={{ start: data?.range.start ?? today, end: data?.range.end ?? today }}
          onApply={change}
        />
      ),
    });
  const openFilters = () =>
    ui.openDialog({
      title: 'Filtros',
      body: <FiltersBody params={params} onApply={change} onClear={clearFilters} />,
    });
  const openDay = (day: string) =>
    ui.openDialog({
      title: dayTitle(day),
      wide: true,
      body: (
        <DayBody
          day={day}
          query={query}
          filtered
          onOpenQuest={openQuest}
          onOpenSession={focus.actions.openSession}
          onOpenDay={(d) => {
            ui.closeDialog();
            router.push(d === today ? '/' : `/?dia=${d}`);
          }}
        />
      ),
    });
  const openWeek = (bin: ChartBin) =>
    ui.openDialog({
      title: `Semana · ${fmt(bin.day)}`,
      body: <WeekBody bin={bin} onOpenDay={openDay} />,
    });
  const openCategory = (id: number | null) =>
    ui.openDialog({
      title: data?.categories.find((c) => c.categoryId === id)?.name ?? '',
      body: (
        <CategoryBody
          id={id === null ? 'none' : String(id)}
          query={query}
          onOpenQuest={openQuest}
        />
      ),
    });
  const openType = (id: number | null) =>
    ui.openDialog({
      title: execution.data?.types.find((t) => t.typeId === id)?.name ?? '',
      body: (
        <TypeBody id={id === null ? 'none' : String(id)} query={query} onOpenQuest={openQuest} />
      ),
    });
  const openEvidence = (key: string) =>
    ui.openDialog({
      title: 'Evidências',
      wide: true,
      body: <EvidenceDialogBody insightKey={key} query={query} onOpenQuest={openQuest} />,
    });
  const manageGoals = () =>
    openSettings(ui, SETTINGS_TAB.goals, { openSession: focus.actions.openSession });

  const header = (
    <>
      <Row className="titlebar">
        <div>
          <Heading>Dashboard</Heading>
          {data && (
            <small>
              {fmt(data.range.start)} – {fmt(data.range.end)} · Comparação com{' '}
              {fmt(data.range.compareStart)} – {fmt(data.range.compareEnd)}
            </small>
          )}
        </div>
        <Buttons>
          <Minor onClick={openPeriod}>
            <Icon name="calendar" />
            {PERIODS.find((p) => p.key === params.period)?.label}
          </Minor>
          <Minor onClick={openFilters}>
            <Icon name="filter" />
            Filtros{filtered ? ` · ${filterCount}` : ''}
          </Minor>
        </Buttons>
      </Row>
      {filtered && (
        <Btn className="pill" onClick={clearFilters}>
          {labels.join(' · ')} ×
        </Btn>
      )}
      <Tabs
        labels={TABS.map((t) => t.label)}
        current={params.tab}
        onChange={(tab) => change({ tab })}
      />
    </>
  );

  // O cabeçalho fica também no erro, para o jogador poder trocar o período ou os filtros.
  if (!data) {
    return (
      <>
        {header}
        <Panel>
          <Empty
            action={
              overview.isError ? (
                <Minor onClick={() => void overview.refetch()}>Tentar novamente</Minor>
              ) : null
            }
          >
            {overview.isError ? getErrorMessage(overview.error) : 'Carregando…'}
          </Empty>
        </Panel>
      </>
    );
  }

  const goals = (
    <GoalsPanel
      goals={data.goals}
      onManage={manageGoals}
      onCreate={() => openGoalEditor(ui, { week: data.goals.week, back: ui.closeDialog })}
      onOpenGoal={(id) => openGoalHistory(ui, id, ui.closeDialog)}
    />
  );

  if (data.empty) {
    return (
      <>
        {header}
        <Panel>
          <Empty
            action={
              <Buttons>
                <Minor onClick={filtered ? clearFilters : openPeriod}>
                  {filtered ? 'Limpar filtros' : 'Mudar período'}
                </Minor>
                <Minor onClick={() => router.push('/')}>Planejar hoje</Minor>
              </Buttons>
            }
          >
            {filtered ? 'Nenhum resultado para os filtros.' : 'Sem registros neste período.'}
          </Empty>
        </Panel>
        {goals}
      </>
    );
  }

  if (params.tab === 1 || params.tab === 2) {
    const tab = params.tab === 1 ? execution : diagnosis;
    if (!tab.data) {
      return (
        <>
          {header}
          <Panel>
            <Empty
              action={
                tab.isError ? (
                  <Minor onClick={() => void tab.refetch()}>Tentar novamente</Minor>
                ) : null
              }
            >
              {tab.isError ? getErrorMessage(tab.error) : 'Carregando…'}
            </Empty>
          </Panel>
        </>
      );
    }
  }

  if (params.tab === 1 && execution.data) {
    const e = execution.data;
    return (
      <>
        {header}
        <div className="duo">
          <div className="column">
            <PlannedActualPanel
              chart={e.chart}
              onOpenDay={openDay}
              onOpenWeek={openWeek}
              onOpenQuest={openQuest}
            />
            <CompletionPanel completion={e.completion} onOpenQuest={openQuest} />
            <DeliveriesPanel deliveries={e.deliveries} onOpenQuest={openQuest} />
          </div>
          <div className="column">
            <ConcentrationPanel
              concentration={e.concentration}
              onOpenSession={focus.actions.openSession}
            />
            <TypesPanel types={e.types} onOpen={openType} />
          </div>
        </div>
      </>
    );
  }

  if (params.tab === 2 && diagnosis.data) {
    const d = diagnosis.data;
    return (
      <>
        {header}
        <div className="duo">
          <div className="column">
            <ObstaclesPanel obstacles={d.obstacles} onOpenQuest={openQuest} />
            <DeferredPanel items={d.deferred} onOpenQuest={openQuest} />
            <EstimateErrorsPanel errors={d.estimateErrors} onOpenQuest={openQuest} />
          </div>
          <div className="column">
            <InsightsPanel
              title="Padrões recorrentes"
              insights={d.insights}
              onOpen={openEvidence}
            />
            <ReflectionsPanel reflections={d.reflections} />
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      <Metrics
        items={data.indicators.map((i, n) => {
          const key = INDICATORS[n];
          return [
            INDICATOR_LABELS[key],
            indicatorValue(i.value, key),
            indicatorNote(i.value, i.previous, key),
          ];
        })}
      />
      <div className="duo">
        <div className="column">
          <CalendarPanel calendar={data.calendar} onOpenDay={openDay} />
          <CategoriesPanel categories={data.categories} onOpen={openCategory} />
        </div>
        <div className="column">
          <InsightsPanel insights={data.insights} onOpen={openEvidence} />
          {goals}
        </div>
      </div>
    </>
  );
}
