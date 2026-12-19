'use client';

/** Histórico de uma meta (`goalHistory` da V8): semana a semana, semanas atingidas e versões. */
import { dur, fmt, rate } from '@aether/domain';
import { Buttons, Fold, Heading, Line, Minor } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { getErrorMessage } from '@/lib/errors';
import { useDeactivateGoal, useGoalHistory } from '../hooks';
import { hoursLabel } from '../schema';
import { openGoalEditor } from './goal-editor';

type Ui = ReturnType<typeof useAetherUi>;

export function openGoalHistory(ui: Ui, id: number, back: () => void): void {
  ui.openDialog({ title: 'Meta semanal', body: <GoalHistoryBody id={id} back={back} /> });
}

function GoalHistoryBody({ id, back }: { id: number; back: () => void }) {
  const ui = useAetherUi();
  const history = useGoalHistory(id);
  const deactivate = useDeactivateGoal();
  if (history.isError) return <p>{getErrorMessage(history.error)}</p>;
  if (!history.data) return <p>Carregando…</p>;
  const { goal, hits, weeks, versions } = history.data;

  async function stop() {
    try {
      await deactivate.mutateAsync(id);
      back();
      ui.toast('Meta inativa');
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  return (
    <>
      <Heading>{goal.categoryName}</Heading>
      <Line label="Semanas atingidas" value={hits} />
      {weeks.map((w) => (
        <Line
          key={w.week}
          label={`${fmt(w.week)} · ${rate(w.seconds, goal.minutes * 60)}`}
          value={`${dur(w.seconds)} / ${hoursLabel(goal.minutes)}h`}
        />
      ))}
      {versions.length > 1 && (
        <Fold name={`Versões da meta · ${versions.length}`}>
          {versions.map((v) => (
            <Line
              key={v.id}
              label={`${fmt(v.startWeek)} → ${v.endWeek ? fmt(v.endWeek) : 'sem fim'}`}
              value={`${hoursLabel(v.minutes)}h${v.current ? ' · esta' : ''}`}
            />
          ))}
        </Fold>
      )}
      <Buttons>
        {goal.status !== 'inactive' && (
          <Minor onClick={() => openGoalEditor(ui, { goal, back })}>Alterar meta</Minor>
        )}
        {goal.status !== 'inactive' && <Minor onClick={() => void stop()}>Desativar</Minor>}
        <Minor onClick={back}>Voltar</Minor>
      </Buttons>
    </>
  );
}
