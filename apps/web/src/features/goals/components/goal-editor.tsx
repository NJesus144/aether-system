'use client';

/**
 * Editor de meta (`goalEdit` da V8). Também é o diálogo "Gerenciar" metas do Dashboard.
 * Alterar uma meta encerra a versão antiga e cria outra (a API cuida disso).
 */
import { weekStart } from '@aether/domain';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Buttons, Field, Minor } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useCatalog, usePlayer } from '@/features/player/hooks';
import { getErrorMessage } from '@/lib/errors';
import type { Goal } from '../api';
import { useCreateGoal, useUpdateGoal } from '../hooks';
import {
  goalFormSchema,
  GOAL_INVALID,
  hoursLabel,
  hoursToMinutes,
  type GoalFormValues,
} from '../schema';

type Ui = ReturnType<typeof useAetherUi>;

interface Options {
  /** Meta em edição; ausente = meta nova. */
  goal?: Goal;
  /**
   * Semana sugerida para uma meta nova (`goalEdit(null, w)` da V8). Só vale se for a atual ou uma
   * futura: o editor não aceita semana passada, então cai na semana atual.
   */
  week?: string;
  /** Volta para a lista de metas. */
  back: () => void;
}

export function openGoalEditor(ui: Ui, options: Options): void {
  ui.openDialog({ title: 'Meta semanal', body: <GoalEditor {...options} /> });
}

function GoalEditor({ goal, week, back }: Options) {
  const ui = useAetherUi();
  const player = usePlayer();
  const catalog = useCatalog();
  if (!player.data || !catalog.data) return <p>Carregando…</p>;
  const currentWeek = weekStart(player.data.today, player.data.weekStart);
  const categories = catalog.data.categories.filter(
    (c) => !c.archived || c.id === goal?.categoryId,
  );
  return (
    <GoalForm
      goal={goal}
      week={week}
      back={back}
      ui={ui}
      currentWeek={currentWeek}
      categories={categories}
    />
  );
}

function GoalForm({
  goal,
  week,
  back,
  ui,
  currentWeek,
  categories,
}: Options & {
  ui: Ui;
  currentWeek: string;
  categories: Array<{ id: number; name: string }>;
}) {
  const create = useCreateGoal();
  const update = useUpdateGoal();
  const { register, handleSubmit } = useForm<GoalFormValues>({
    resolver: zodResolver(goalFormSchema(currentWeek)),
    defaultValues: {
      categoryId: String(goal?.categoryId ?? categories[0]?.id ?? ''),
      hours: goal ? hoursLabel(goal.minutes) : '5',
      week:
        goal && goal.startWeek > currentWeek
          ? goal.startWeek
          : !goal && week && week > currentWeek
            ? week
            : currentWeek,
      repeat: goal?.repeat ?? true,
    },
  });

  async function save(form: GoalFormValues) {
    const minutes = hoursToMinutes(form.hours) as number;
    try {
      if (goal) {
        await update.mutateAsync({
          id: goal.id,
          body: { minutes, repeat: form.repeat, week: form.week },
        });
      } else {
        await create.mutateAsync({
          categoryId: Number(form.categoryId),
          minutes,
          week: form.week,
          repeat: form.repeat,
        });
      }
      back();
      ui.toast('Meta salva');
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(save, () => ui.fail(GOAL_INVALID))}>
      <Field name="Categoria">
        <select id="goalcat" disabled={!!goal} {...register('categoryId')}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field name="Horas desejadas">
        <input id="hours" type="number" step=".5" {...register('hours')} />
      </Field>
      <Field name="Semana de início">
        <input id="week" type="date" min={currentWeek} {...register('week')} />
      </Field>
      <label className="tick">
        <input id="repeat" type="checkbox" {...register('repeat')} />
        Repetir semanalmente
      </label>
      <Buttons>
        <button className="primary" type="submit" disabled={create.isPending || update.isPending}>
          Salvar meta
        </button>
        <Minor onClick={back}>Voltar</Minor>
      </Buttons>
    </form>
  );
}
