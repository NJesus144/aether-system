'use client';

/**
 * Registrar tempo (`manual` da V8): quest, data (até hoje), duração em minutos e, dobrados em
 * "Horário e observação", o início opcional e a observação. Também corrige um registro e a sessão
 * recuperada (cancelar a correção mantém a sessão pausada).
 */
import { dur, fmt } from '@aether/domain';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Buttons, Field, Fields, Fold, Minor, Primary } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { usePlayer } from '@/features/player/hooks';
import { useOpenQuests, useQuest } from '@/features/quests/hooks';
import { getErrorMessage } from '@/lib/errors';
import type { FocusSession } from '../api';
import { useCreateSession, useUpdateSession } from '../hooks';
import { MANUAL_LIMITS, manualFormSchema, type ManualFormValues } from '../schema';

export interface ManualOptions {
  /** Quest sugerida (a do painel ou a dos detalhes). */
  questId?: number;
  /** Corrigir este registro. */
  session?: FocusSession;
  /** Corrigir a sessão recuperada (o registro substitui o cronômetro). */
  recovery?: boolean;
}

interface ManualBodyProps extends Omit<ManualOptions, 'recovery'> {
  recovery?: { day: string; seconds: number };
  onCreateQuest: () => void;
}

export function ManualBody(props: ManualBodyProps) {
  const player = usePlayer();
  const open = useOpenQuests();
  // A quest atual entra na lista mesmo se já estiver concluída ou for de outro dia.
  const current = useQuest(props.questId ?? 0, props.questId !== undefined);
  const today = player.data?.today;
  if (open.isError) return <p>{getErrorMessage(open.error)}</p>;
  if (!today || !open.data || (props.questId !== undefined && current.isPending)) {
    return <p>Carregando…</p>;
  }
  const options = [...open.data];
  if (current.data && !options.some((q) => q.id === current.data.id)) options.unshift(current.data);
  if (!options.length) {
    return (
      <>
        <p>Crie uma quest para associar o tempo.</p>
        <Primary onClick={props.onCreateQuest}>Criar quest</Primary>
      </>
    );
  }
  return (
    <ManualForm
      {...props}
      today={today}
      options={options.map((q) => ({ id: q.id, label: `${q.title} · ${fmt(q.date)}` }))}
    />
  );
}

function ManualForm({
  questId,
  session,
  recovery,
  today,
  options,
}: ManualBodyProps & { today: string; options: Array<{ id: number; label: string }> }) {
  const ui = useAetherUi();
  const create = useCreateSession();
  const update = useUpdateSession();
  const pending = create.isPending || update.isPending;
  const { register, handleSubmit } = useForm<ManualFormValues>({
    resolver: zodResolver(manualFormSchema(today)),
    defaultValues: {
      questId: String(questId ?? options[0].id),
      day: session?.day ?? recovery?.day ?? today,
      minutes: String(
        session
          ? Math.max(1, Math.ceil(session.effectiveSec / 60))
          : recovery
            ? Math.max(1, Math.ceil(recovery.seconds / 60))
            : 10,
      ),
      start: session?.startTime ?? '',
      note: session?.note ?? '',
    },
  });

  async function save(form: ManualFormValues) {
    const body = {
      questId: Number(form.questId),
      day: form.day,
      minutes: Number(form.minutes),
      start: form.start || null,
      note: form.note,
    };
    try {
      if (session) await update.mutateAsync({ id: session.id, body });
      else await create.mutateAsync({ ...body, ...(recovery && { replaceRun: true }) });
      ui.closeDialog();
      ui.toast(`Registro manual · ${dur(body.minutes * 60)}`);
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  const invalid = (errors: Record<string, { message?: string } | undefined>) =>
    ui.fail(Object.values(errors)[0]?.message ?? 'Verifique a data e a duração.');

  return (
    <form id="manualform" noValidate onSubmit={handleSubmit(save, invalid)}>
      <Field name="Quest">
        <select id="manualQ" {...register('questId')}>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
      <Fields>
        <Field name="Data">
          <input id="manualD" type="date" max={today} {...register('day')} />
        </Field>
        <Field name="Duração em minutos">
          <input
            id="mins"
            type="number"
            min={1}
            max={MANUAL_LIMITS.minutes}
            {...register('minutes')}
          />
        </Field>
      </Fields>
      <Fold name="Horário e observação">
        <Field name="Início opcional">
          <input id="hour" type="time" {...register('start')} />
        </Field>
        <Field name="Observação">
          <input id="note" type="text" maxLength={MANUAL_LIMITS.note} {...register('note')} />
        </Field>
      </Fold>
      <Buttons>
        <button className="primary" type="submit" disabled={pending}>
          Registrar tempo
        </button>
        <Minor onClick={ui.closeDialog}>Cancelar</Minor>
      </Buttons>
    </form>
  );
}
