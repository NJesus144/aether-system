'use client';

import { add, dow, dur, fmt, WEEKDAYS } from '@aether/domain';
import { Icon } from '@/components/aether/icons';
import { DailyClock, FocusPanel, useLiveQuest } from '@/features/focus/components/focus-panel';
import { useFocus } from '@/features/focus/components/focus-provider';
import {
  Btn,
  Empty,
  Heading,
  IconButton,
  Metrics,
  Minor,
  Mut,
  Panel,
  Primary,
  Row,
} from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import type { DayKey, Quest } from '@/features/quests/api';
import { QuestRow } from '@/features/quests/components/quest-row';
import { useQuestActions } from '@/features/quests/components/quest-dialogs';
import { useDaySummary, useQuests } from '@/features/quests/hooks';
import { useDayReview } from '@/features/review/hooks';
import { useReviewActions } from '@/features/review/components/use-review-actions';
import { getErrorMessage } from '@/lib/errors';
import { CalendarMenu } from '../components/calendar-menu';
import { AbsoluteHome } from '@/features/absolute/components/absolute-home';
import { Identity } from '../components/identity';
import { UpNext } from '../components/up-next';
import { useToday, useView } from '../hooks';

function dayTitle(view: DayKey, today: string, tomorrow: string): string {
  if (view === null) return 'Sem data';
  const base = view === today ? 'Hoje' : view === tomorrow ? 'Amanhã' : fmt(view);
  return `${base} · ${WEEKDAYS[dow(view)]} ${fmt(view)}`;
}

export function TodayPage() {
  const ui = useAetherUi();
  const focus = useFocus();
  const live = useLiveQuest();
  const today = useToday();
  const { view, choose, tomorrow } = useView(today);
  const quests = useQuests(view);
  const summary = useDaySummary(view);
  const actions = useQuestActions({
    onSaved: (saved) => view !== saved.date && choose(saved.date),
    focus: focus.actions,
  });

  const dayReview = useDayReview(today);
  const review = useReviewActions({
    today,
    tomorrow,
    hasRun: focus.run !== null,
    openDay: choose,
    openQuest: focus.actions.openQuest,
    openSession: focus.actions.openSession,
  });

  // Modo reduzido: só o painel do foco (como a V8).
  if (focus.compact) return <FocusPanel />;

  if (!today || !tomorrow || view === undefined || quests.isPending || summary.isPending) {
    return (
      <>
        <div className="hero homehero">
          <Identity />
        </div>
        <Panel title="Missões diárias" icon="quest">
          <Empty>Carregando…</Empty>
        </Panel>
      </>
    );
  }

  const failure = quests.error ?? summary.error;
  if (failure || !quests.data || !summary.data) {
    return (
      <Panel title="Missões diárias" icon="quest">
        <Empty
          action={
            <Minor
              onClick={() => {
                void quests.refetch();
                void summary.refetch();
              }}
            >
              Tentar novamente
            </Minor>
          }
        >
          {getErrorMessage(failure)}
        </Empty>
      </Panel>
    );
  }

  const list = quests.data;
  const data = summary.data;
  const isToday = view === today;
  const valid = list.filter((q) => !q.cancelled);
  const priorities = valid.filter((q) => q.priority);
  const others = list.filter((q) => !q.priority || q.cancelled);
  const doneIn = (l: Quest[]) => l.filter((q) => q.status === 'done').length;
  const overload = data.availableMin && data.plannedMin > data.availableMin;

  const group = (name: string, items: Quest[]) =>
    items.length === 0 ? null : (
      <>
        <div className="groupTitle">
          {name} <span>{`${doneIn(items)}/${items.length}`}</span>
        </div>
        {items.map((quest) => (
          <QuestRow
            key={quest.id}
            quest={quest}
            onToggleDone={(q) => void actions.toggleDone(q)}
            onReopen={(q) => void actions.reopenQuest(q)}
            onPrioritize={(q) => void actions.prioritize(q)}
            onOpen={(q) => actions.openDetail(q.id)}
            live={live.questId === quest.id ? (live.paused ? 'paused' : 'focus') : null}
            onFocus={
              quest.date === today
                ? (q) => focus.actions.selectTask({ id: q.id, title: q.title }, true)
                : undefined
            }
          />
        ))}
      </>
    );

  const footer = [
    data.missingEstimate ? `${data.missingEstimate} sem estimativa` : '',
    view && data.rest ? 'Descanso planejado' : '',
    view && !data.rest && data.needsPlan
      ? 'Defina uma prioridade ou meta de foco para o dia contar.'
      : '',
    view && data.originalPriorities > 0
      ? `Plano original · ${data.prioritiesDone}/${data.originalPriorities} prioridades`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const calendar = () =>
    ui.openDialog({
      title: 'Planejamento',
      body: <CalendarMenu current={view ?? today} tomorrow={tomorrow} onChoose={choose} />,
    });

  const measures = view ? (
    <Metrics
      items={[
        ['Foco', <DailyClock key="clock" day={view} recorded={data.focusSeconds} />],
        ['Quests', `${data.questsDone} / ${data.questsTotal}`],
        ['Prioridades', `${data.prioritiesDone} / ${data.prioritiesTotal}`],
        ['XP do dia', `+${data.xp}`],
      ]}
    />
  ) : null;

  const missions = (
    <Panel
      title={isToday ? 'Missões diárias' : 'Planejamento'}
      icon="quest"
      className="quest"
      tools={
        ui.flags.absolute ? (
          <div className="sessionActions">
            {view !== today && (
              <Btn className="link" onClick={() => choose(today)}>
                Hoje
              </Btn>
            )}
            <Btn className="calendarLink" onClick={calendar}>
              <Icon name="calendar" />
              {view ? fmt(view) : 'Sem data'}
            </Btn>
            <Minor className="newMission" onClick={() => actions.openEditor(undefined, view)}>
              <Icon name="plus" />
              Nova quest
            </Minor>
          </div>
        ) : (
          <Mut>
            {`${data.plannedMin ? dur(data.plannedMin * 60) : '0 min'} previstos${
              data.availableMin ? ` / ${dur(data.availableMin * 60)}` : ''
            }`}
          </Mut>
        )
      }
    >
      {overload ? (
        <p>⚠ Carga excedida em {dur((data.plannedMin - data.availableMin) * 60)}</p>
      ) : null}
      {list.length ? (
        <>
          {group('Prioridades', priorities)}
          {group('Outras quests', others)}
        </>
      ) : (
        <Empty
          action={<Minor onClick={() => actions.openEditor(undefined, view)}>Criar quest</Minor>}
        >
          {view ? 'Nenhuma quest planejada.' : 'Nenhuma pendência sem data.'}
        </Empty>
      )}
      <Row className="planfoot">
        <Mut>{footer}</Mut>
        {view && (
          <Btn className="link" onClick={() => review.openDayDetail(view)}>
            Resumo do dia
          </Btn>
        )}
      </Row>
    </Panel>
  );

  const reviewed = !!dayReview.data?.review;
  const endDay = () => (reviewed ? review.openDayDetail(today) : review.startReview());

  if (ui.flags.absolute) {
    return (
      <AbsoluteHome measures={measures} missions={missions} reviewed={reviewed} onEndDay={endDay} />
    );
  }

  return (
    <>
      <div className="hero homehero">
        <Identity />
        <UpNext />
      </div>
      <div className="daybar">
        <Row>
          <IconButton
            icon="back"
            tip="Dia anterior"
            onClick={() => choose(add(view ?? today, -1))}
          />
          <Btn className="dayname" onClick={calendar}>
            <Icon name="calendar" />
            {dayTitle(view, today, tomorrow)}
          </Btn>
          <IconButton icon="next" tip="Próximo dia" onClick={() => choose(add(view ?? today, 1))} />
          {isToday ? (
            <Minor onClick={() => choose(tomorrow)}>Amanhã</Minor>
          ) : (
            <Minor onClick={() => choose(today)}>Hoje</Minor>
          )}
        </Row>
        <Row>
          <Minor onClick={() => choose(null)}>Sem data</Minor>
          <Primary onClick={() => actions.openEditor(undefined, view)}>
            <Icon name="plus" />
            Nova quest
          </Primary>
        </Row>
      </div>
      {measures}
      <main>
        {missions}
        <aside>
          <FocusPanel />
          <Panel>
            <Row>
              <div>
                <Heading>Revisão diária</Heading>
                <Mut>
                  {dayReview.data?.review ? 'Revisão registrada' : 'Pendências e planejamento'}
                </Mut>
              </div>
              <Minor
                onClick={() =>
                  dayReview.data?.review ? review.openDayDetail(today) : review.startReview()
                }
              >
                {dayReview.data?.review ? 'Consultar' : 'Encerrar dia'}
              </Minor>
            </Row>
          </Panel>
        </aside>
      </main>
    </>
  );
}
