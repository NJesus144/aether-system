'use client';

/** Aba Metas das Configurações (`settings(3)` da V8): lista de metas e o botão "+ Meta semanal". */
import { fmt } from '@aether/domain';
import { Btn, Buttons, Empty, Minor, Mut } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { getErrorMessage } from '@/lib/errors';
import type { Goal } from '../api';
import { useGoals } from '../hooks';
import { hoursLabel } from '../schema';
import { openGoalEditor } from './goal-editor';
import { openGoalHistory } from './goal-history';

export const STATUS_LABELS = {
  active: 'Ativa',
  scheduled: 'Programada',
  inactive: 'Inativa',
} as const;

export function GoalsTab({ back }: { back: () => void }) {
  const ui = useAetherUi();
  const goals = useGoals();
  if (goals.isError) return <p>{getErrorMessage(goals.error)}</p>;
  if (!goals.data) return <p>Carregando…</p>;
  const list: Goal[] = goals.data;
  return (
    <>
      <Buttons>
        <Minor onClick={() => openGoalEditor(ui, { back })}>+ Meta semanal</Minor>
      </Buttons>
      {list.map((goal) => (
        <Btn key={goal.id} className="list" onClick={() => openGoalHistory(ui, goal.id, back)}>
          {`${goal.categoryName} · ${hoursLabel(goal.minutes)}h`}
          <Mut>{`${fmt(goal.startWeek)} · ${STATUS_LABELS[goal.status]}`}</Mut>
        </Btn>
      ))}
      {list.length === 0 && <Empty>Nenhuma meta cadastrada.</Empty>}
    </>
  );
}
