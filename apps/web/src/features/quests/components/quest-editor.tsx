'use client';

/**
 * Editor de quest (diálogo): mesma marcação de `editQuest` da V8. Título obrigatório e o resto sob demanda.
 * Recorrência: campo "Repetição", dias da semana (`dayChecks`) e, numa ocorrência, o escopo da edição.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { dow, INITIAL_ACTIVITY_TYPES, recommendAttribute, WEEKDAYS, xpQuest } from '@aether/domain';
import { useForm, useWatch } from 'react-hook-form';
import { Buttons, Field, Fields, Fold, Minor, Row } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useCatalog, usePlayer } from '@/features/player/hooks';
import { getErrorMessage } from '@/lib/errors';
import type { CreateQuestInput, Quest } from '../api';
import { attributeLabel, attributeName } from '../format';
import { useCreateQuest, useUpdateQuest } from '../hooks';
import { QUEST_LIMITS, questFormSchema, type QuestFormValues } from '../schema';

const ATTRIBUTE_KEYS = ['STR', 'INT', 'FE'] as const;
const FREQUENCIES = [
  ['', 'Não repetir'],
  ['daily', 'Diariamente'],
  ['workdays', 'Segunda a sexta'],
  ['weekly', 'Semanalmente'],
  ['days', 'Dias específicos'],
] as const;
const OTHERS_POSITION = INITIAL_ACTIVITY_TYPES.length - 1;

interface QuestEditorProps {
  /** Quest em edição; ausente = nova quest. */
  quest?: Quest;
  /** Data inicial de uma nova quest (o dia em exibição). */
  defaultDate?: string | null;
  /** Depois de salvar: a tela vai para o dia da quest. */
  onSaved?: (quest: Quest) => void;
}

export function QuestEditor(props: QuestEditorProps) {
  const catalog = useCatalog();
  if (catalog.isError) return <p>{getErrorMessage(catalog.error)}</p>;
  if (!catalog.data) return <p>Carregando…</p>;
  return <QuestForm {...props} catalog={catalog.data} />;
}

function QuestForm({
  quest,
  defaultDate,
  onSaved,
  catalog,
}: QuestEditorProps & { catalog: NonNullable<ReturnType<typeof useCatalog>['data']> }) {
  const { closeDialog, fail, toast } = useAetherUi();
  const create = useCreateQuest();
  const update = useUpdateQuest();
  const done = quest?.status === 'done';
  const player = usePlayer();
  const inSeries = !!quest?.seriesId;

  // Padrão de uma quest nova: "Outros" se estiver ativo; senão o último tipo ativo (arquivado não vale).
  const activeTypes = catalog.types.filter((t) => !t.archived);
  const othersType = activeTypes.find((t) => t.position === OTHERS_POSITION) ?? activeTypes.at(-1);
  const { register, handleSubmit, control } = useForm<QuestFormValues>({
    resolver: zodResolver(questFormSchema),
    defaultValues: {
      title: quest?.title ?? '',
      priority: quest?.priority ?? false,
      delivery: quest?.delivery ?? false,
      attribute: (quest?.attribute as QuestFormValues['attribute']) ?? 'auto',
      date: quest ? (quest.date ?? '') : (defaultDate ?? ''),
      estimate: quest?.estimateMin ? String(quest.estimateMin) : '',
      categoryId: quest?.categoryId ? String(quest.categoryId) : '',
      typeId: String(quest ? (quest.typeId ?? '') : (othersType?.id ?? '')),
      description: quest?.description ?? '',
      reference: quest?.reference ?? '',
      scope: inSeries ? 'single' : 'future',
      frequency: (quest?.recurrence?.frequency as QuestFormValues['frequency']) ?? '',
      weekdays: (quest?.recurrence?.weekdays.length
        ? quest.recurrence.weekdays
        : [dow(quest?.date || defaultDate || player.data?.today || '2026-01-01')]
      ).map(String),
    },
  });
  const values = useWatch({ control });

  // Prévia do atributo e do XP, como `setupAttr` da V8.
  const category = catalog.categories.find((c) => String(c.id) === values.categoryId);
  const type = catalog.types.find((t) => String(t.id) === values.typeId);
  const proposed = recommendAttribute({
    title: values.title,
    categoryName: category?.name,
    typeIndex: type?.position,
  });
  const chosen = values.attribute ?? 'auto';
  const key = chosen === 'auto' ? proposed : chosen === 'none' ? null : chosen;
  const xp = quest
    ? xpQuest({
        base: quest.xpBase,
        estimateMin: Number(values.estimate) || null,
        priority: !!values.priority,
        delivery: !!values.delivery,
      })
    : null;
  const hint = key
    ? `${done ? 'Recompensa após salvar' : 'Ao concluir'} · +1 ${attributeLabel(key)}`
    : 'Esta quest rende apenas XP.';
  const xpHint = xp === null ? '' : ` · ${xp} XP ${done ? 'recebidos' : 'previstos'}`;

  // Ocorrência de série: o campo de repetição só aparece ao editar "esta e as futuras".
  const showRepeat = !inSeries || values.scope === 'future';

  async function save(form: QuestFormValues) {
    const recurrence =
      showRepeat && form.frequency
        ? {
            frequency: form.frequency,
            ...(form.frequency === 'days' && { weekdays: form.weekdays.map(Number) }),
          }
        : null;
    const body: CreateQuestInput = {
      title: form.title,
      description: form.description,
      reference: form.reference,
      date: form.date || null,
      estimateMin: form.estimate ? Number(form.estimate) : null,
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      typeId: form.typeId ? Number(form.typeId) : null,
      attribute: form.attribute,
      ...(inSeries ? { scope: form.scope } : {}),
      ...(recurrence || (inSeries && form.scope === 'future') ? { recurrence } : {}),
      // B4: concluída, Prioridade e Entrega não mudam.
      ...(done ? {} : { priority: !!form.priority, delivery: !!form.delivery }),
    };
    try {
      const saved = quest
        ? await update.mutateAsync({ id: quest.id, body })
        : await create.mutateAsync(body);
      closeDialog();
      toast(
        saved.priorityDropped
          ? 'Quest salva · o dia já tinha 3 prioridades, esta ficou sem prioridade'
          : 'Quest salva',
      );
      onSaved?.(saved);
    } catch (error) {
      fail(getErrorMessage(error));
    }
  }

  const invalid = (errors: Record<string, { message?: string } | undefined>) =>
    fail(Object.values(errors)[0]?.message ?? 'Confira os campos.');

  return (
    <form id="questform" noValidate onSubmit={handleSubmit(save, invalid)}>
      <Field name="Título">
        <input
          id="name"
          type="text"
          autoFocus
          required
          maxLength={QUEST_LIMITS.title}
          placeholder="O que você quer realizar?"
          {...register('title')}
        />
      </Field>
      <Row>
        <label className="tick" title={done ? 'Desfaça a conclusão para alterar' : undefined}>
          <input id="p" type="checkbox" disabled={done} {...register('priority')} />
          Prioridade
        </label>
        <label className="tick" title={done ? 'Desfaça a conclusão para alterar' : undefined}>
          <input id="del" type="checkbox" disabled={done} {...register('delivery')} />
          Entrega
        </label>
      </Row>
      {done && <small>Desfaça a conclusão para alterar Prioridade e Entrega.</small>}
      <Field name="Atributo da quest">
        <select id="qAttr" {...register('attribute')}>
          <option value="auto">Automático · {attributeLabel(proposed) || 'sem atributo'}</option>
          {ATTRIBUTE_KEYS.map((k) => (
            <option key={k} value={k}>
              {attributeLabel(k)} · {attributeName(k)}
            </option>
          ))}
          <option value="none">Sem atributo</option>
        </select>
      </Field>
      <small id="attrHint" aria-live="polite">
        {hint}
        {xpHint}
      </small>
      <Fold name="Detalhes e recorrência" open={!!quest}>
        <Fields>
          <Field name="Data">
            <input id="date" type="date" {...register('date')} />
          </Field>
          <Field name="Estimativa · min">
            <input
              id="est"
              type="number"
              min={1}
              max={QUEST_LIMITS.estimate}
              {...register('estimate')}
            />
          </Field>
          <Field name="Categoria">
            <select id="cat" {...register('categoryId')}>
              <option value="">Não categorizado</option>
              {catalog.categories
                .filter((c) => !c.archived || c.id === quest?.categoryId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field name="Tipo de atividade">
            <select id="type" {...register('typeId')}>
              {quest && !quest.typeId && <option value="">Sem tipo</option>}
              {catalog.types
                .filter((t) => !t.archived || t.id === quest?.typeId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
          </Field>
        </Fields>
        <Field name="Descrição">
          <input
            id="desc"
            type="text"
            maxLength={QUEST_LIMITS.description}
            {...register('description')}
          />
        </Field>
        <Field name="Link ou referência">
          <input
            id="ref"
            type="text"
            maxLength={QUEST_LIMITS.reference}
            {...register('reference')}
          />
        </Field>
        {inSeries && (
          <Field name="Aplicar a">
            <select id="scope" {...register('scope')}>
              <option value="single">Somente esta</option>
              <option value="future">Esta e as futuras</option>
            </select>
          </Field>
        )}
        {showRepeat && (
          <>
            <Field name="Repetição">
              <select id="freq" {...register('frequency')}>
                {FREQUENCIES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <div id="weekday" hidden={values.frequency !== 'days'}>
              <div className="dayChecks">
                {WEEKDAYS.map((label, i) => (
                  <label key={label} className="tick">
                    <input id={`dow${i}`} type="checkbox" value={i} {...register('weekdays')} />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          </>
        )}
        <small>Apague a data para enviar às pendências sem data.</small>
      </Fold>
      <Buttons>
        <button className="primary" type="submit" disabled={create.isPending || update.isPending}>
          Salvar quest
        </button>
        <Minor onClick={closeDialog}>Cancelar</Minor>
      </Buttons>
    </form>
  );
}
