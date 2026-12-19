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
import { useCatalog } from '@/features/player/hooks';
import { openSettings, SETTINGS_TAB } from '@/features/settings/components/settings-dialog';
import { getErrorMessage } from '@/lib/errors';
import { CalendarPanel, CategoriesPanel, GoalsPanel, InsightsPanel } from '../components/panels';
import {
  CategoryBody,
  dayTitle,
  DayBody,
  EvidenceDialogBody,
  FiltersBody,
  PeriodBody,
} from '../components/dialogs';
import { useOverview } from '../hooks';
import {
  DEFAULT_FILTERS,
  parseParams,
  PERIODS,
  TABS,
  toQuery,
  toSearch,
  type DashboardParams,
} from '../params';

/** Tela `/dashboard` (`dashboard()` da V8): cabeçalho, abas e a Visão geral. */
export function DashboardPage() {
  const ui = useAetherUi();
  const focus = useFocus();
  const router = useRouter();
  const pathname = usePathname();
  const params = parseParams(useSearchParams());
  const query = toQuery(params);
  const overview = useOverview(query);
  const catalog = useCatalog();

  const change = (patch: Partial<DashboardParams>) =>
    router.replace(`${pathname}${toSearch({ ...params, ...patch })}`, { scroll: false });
  const clearFilters = () => {
    ui.closeDialog();
    change(DEFAULT_FILTERS);
  };

  if (!overview.data) {
    return (
      <Panel title="Dashboard" icon="dash">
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
    );
  }
  const data = overview.data;
  const { range } = data;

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
          today={data.today}
          fallback={{ start: range.start, end: range.end }}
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
            router.push(d === data.today ? '/' : `/?dia=${d}`);
          }}
        />
      ),
    });
  const openCategory = (id: number | null) =>
    ui.openDialog({
      title: data.categories.find((c) => c.categoryId === id)?.name ?? '',
      body: (
        <CategoryBody
          id={id === null ? 'none' : String(id)}
          query={query}
          onOpenQuest={openQuest}
        />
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
          <small>
            {fmt(range.start)} – {fmt(range.end)} · Comparação com {fmt(range.compareStart)} –{' '}
            {fmt(range.compareEnd)}
          </small>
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

  const goals = (
    <GoalsPanel
      goals={data.goals}
      onManage={manageGoals}
      onCreate={() => openGoalEditor(ui, { back: ui.closeDialog })}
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

  if (params.tab > 0) {
    // Execução e Diagnóstico chegam na etapa 10.
    return (
      <>
        {header}
        <Panel>
          <Empty>Esta aba chega na próxima etapa.</Empty>
        </Panel>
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
