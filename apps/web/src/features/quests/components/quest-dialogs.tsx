'use client';

/**
 * Diálogos de quest (detalhes, reagendar, exclusão, quest futura) e as ações compartilhadas pela
 * lista e pelos detalhes. Marcação igual à de `detail`, `reschedule` e `editQuest` da V8.
 * Toda mutação mostra o erro em português e deixa repetir: dentro do diálogo (`fail`) ou no aviso.
 */
import { add, dow, fmt, isValidDate, WEEKDAYS } from '@aether/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import {
  Btn,
  Buttons,
  Field,
  Fold,
  Heading,
  Line,
  Minor,
  Primary,
} from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useCatalog, usePlayer } from '@/features/player/hooks';
import { useSound } from '@/features/sound/sound-provider';
import type { FocusSession } from '@/features/focus/api';
import { QuestSessions } from '@/features/focus/components/sessions';
import type { SyncResult } from '@/features/progress/api';
import { noticesText, useProgressEvents } from '@/features/progress/components/progress-events';
import { progressKeys } from '@/features/progress/hooks';
import { getErrorMessage } from '@/lib/errors';
import type { DaySummary, Quest } from '../api';
import { attributeLabel, seconds, STATUS_LABELS } from '../format';
import {
  questKeys,
  useCancelQuest,
  useCompleteQuest,
  useDuplicateQuest,
  useEndSeries,
  useMoveQuest,
  useQuest,
  useQuests,
  useReopenQuest,
  useRemoveQuest,
  useReorderQuest,
  useSkipQuest,
  useUndoQuest,
  useUpdateQuest,
} from '../hooks';
import { AttrChip } from './attr-chip';
import { QuestEditor } from './quest-editor';

/** Ações do foco usadas pelos detalhes da quest (tempo manual e registros de foco). */
export interface QuestFocusActions {
  openManual: (options: { questId?: number }) => void;
  openSession: (session: FocusSession) => void;
}

export interface QuestDialogsOptions {
  /** Depois de salvar uma quest, a tela vai para o dia dela. */
  onSaved?: (quest: Quest) => void;
  focus?: QuestFocusActions;
}

const DROPPED = 'o dia já tinha 3 prioridades, esta ficou sem prioridade';

/** Rótulo do dia, como no cabeçalho de dia da V8 (`SEX 18/12`). */
export function dayLabel(day: string): string {
  return `${WEEKDAYS[dow(day)]} ${fmt(day)}`;
}

export interface QuestActions {
  attempt: (action: () => Promise<unknown>) => Promise<boolean>;
  openEditor: (quest?: Quest, defaultDate?: string | null) => void;
  openDetail: (id: number) => void;
  openReschedule: (quest: Quest) => void;
  toggleDone: (quest: Quest) => Promise<void>;
  reopenQuest: (quest: Quest) => Promise<boolean>;
  prioritize: (quest: Quest) => Promise<boolean>;
  openManual: (quest: Quest) => void;
  openSession: (session: FocusSession) => void;
}

export function useQuestActions(options: QuestDialogsOptions = {}): QuestActions {
  const ui = useAetherUi();
  const queryClient = useQueryClient();
  const progress = useProgressEvents();
  const { play } = useSound();
  const player = usePlayer();
  const complete = useCompleteQuest();
  const undo = useUndoQuest();
  const reopen = useReopenQuest();
  const update = useUpdateQuest();
  const latest = useRef({ ...options, today: player.data?.today });
  useEffect(() => {
    latest.current = { ...options, today: player.data?.today };
  });

  const attempt = async (action: () => Promise<unknown>) => {
    try {
      await action();
      return true;
    } catch (error) {
      ui.fail(getErrorMessage(error));
      return false;
    }
  };

  const openEditor = (quest?: Quest, defaultDate?: string | null) =>
    ui.openDialog({
      title: quest ? 'Editar quest' : 'Nova quest',
      wide: true,
      body: (
        <QuestEditor
          quest={quest}
          defaultDate={defaultDate}
          onSaved={(saved) => latest.current.onSaved?.(saved)}
        />
      ),
    });

  const openDetail = (id: number) =>
    ui.openDialog({
      title: 'Detalhes da quest',
      wide: true,
      body: <QuestDetailBody id={id} actions={api} />,
    });

  const openReschedule = (quest: Quest) =>
    ui.openDialog({ title: 'Reagendar', body: <RescheduleBody quest={quest} actions={api} /> });

  /**
   * XP ganho na conclusão: a diferença do XP total entre as reconciliações, sem o XP das
   * conquistas que ela liberou (elas têm o próprio diálogo). Inclui o bônus do dia, como na V8.
   */
  const gainedXp = (before: SyncResult | undefined, fallback: number) => {
    const after = queryClient.getQueryData<SyncResult>(progressKeys.sync());
    if (!before || !after) return fallback;
    const known = new Set(before.events.map((e) => e.id));
    const prizes = after.events
      .filter((e) => (e.kind === 'achievement' || e.kind === 'secret') && !known.has(e.id))
      .reduce((n, e) => n + (e.xp ?? 0), 0);
    const gained = after.totalXp - before.totalXp - prizes;
    return gained > 0 ? gained : fallback;
  };

  const finishDone = async (quest: Quest) => {
    const ok = await attempt(async () => {
      const before = queryClient.getQueryData<SyncResult>(progressKeys.sync());
      const day = latest.current.today;
      const planBefore = day
        ? queryClient.getQueryData<DaySummary>(questKeys.summary(day))
        : undefined;
      const done = await complete.mutateAsync(quest.id);
      progress.claimNotices();
      ui.closeDialog();
      ui.toast(
        `${done.title} · +${gainedXp(before, done.xp)} XP${done.attributeKey ? ` · +1 ${attributeLabel(done.attributeKey)}` : ''}` +
          (done.priorityDropped ? ` · ${DROPPED}` : ''),
      );
      play('confirm');
      play('xp');
      // Completou o plano original do dia: o resumo do dia já foi reconsultado pela mutação.
      const plan = day ? queryClient.getQueryData<DaySummary>(questKeys.summary(day)) : undefined;
      if (
        plan &&
        planBefore &&
        plan.originalPriorities > 0 &&
        plan.prioritiesDone === plan.originalPriorities &&
        planBefore.prioritiesDone < plan.prioritiesDone
      ) {
        play('priorities');
      }
    });
    return ok;
  };

  const toggleDone = async (quest: Quest) => {
    if (quest.status === 'done') {
      await attempt(async () => {
        const undone = await undo.mutateAsync(quest.id);
        // A reconciliação já rodou com a invalidação: as revogações entram neste aviso (regra 4).
        const revoked = noticesText(progress.claimNotices());
        ui.closeDialog();
        ui.toast(
          `Conclusão desfeita · XP revertido${quest.attributeKey ? ` · −1 ${attributeLabel(quest.attributeKey)}` : ''}` +
            (revoked ? ` · ${revoked}` : '') +
            (undone.priorityDropped ? ` · ${DROPPED}` : ''),
        );
        play('undo');
      });
      return;
    }
    const today = latest.current.today;
    if (today && quest.date && quest.date > today) {
      ui.openDialog({
        title: 'Quest futura',
        body: (
          <>
            <p>Trazer para hoje e concluir agora?</p>
            <Buttons>
              <Primary onClick={() => void finishDone(quest)}>Trazer e concluir</Primary>
              <Minor onClick={ui.closeDialog}>Voltar</Minor>
            </Buttons>
          </>
        ),
      });
      return;
    }
    await finishDone(quest);
  };

  const reopenQuest = (quest: Quest) =>
    attempt(async () => {
      const reopened = await reopen.mutateAsync(quest.id);
      ui.closeDialog();
      if (reopened.priorityDropped) ui.toast(`Quest reaberta · ${DROPPED}`);
    });

  const prioritize = (quest: Quest) =>
    attempt(async () => {
      const saved = await update.mutateAsync({
        id: quest.id,
        body: { priority: !quest.priority },
      });
      ui.toast(saved.priority ? 'Prioridades atualizadas.' : 'Prioridade removida.');
    });

  const api: QuestActions = {
    attempt,
    openEditor,
    openDetail,
    openReschedule,
    toggleDone,
    reopenQuest,
    prioritize,
    openManual: (quest) => latest.current.focus?.openManual({ questId: quest.id }),
    openSession: (session) => latest.current.focus?.openSession(session),
  };
  return api;
}

function QuestDetailBody({ id, actions }: { id: number; actions: QuestActions }) {
  const ui = useAetherUi();
  const query = useQuest(id);
  const quest = query.data;
  const siblings = useQuests(quest ? quest.date : undefined);
  const update = useUpdateQuest();
  const duplicate = useDuplicateQuest();
  const cancel = useCancelQuest();
  const reorder = useReorderQuest();
  const remove = useRemoveQuest();
  const skip = useSkipQuest();
  const endSeries = useEndSeries();

  if (query.isError) return <p>{getErrorMessage(query.error)}</p>;
  if (!quest) return <p>Carregando…</p>;

  const group = (siblings.data ?? []).filter((x) => x.priority === quest.priority);
  const index = group.findIndex((x) => x.id === quest.id);
  const done = quest.status === 'done';
  const deletable = quest.hasHistory;

  const askRemove = () =>
    ui.openDialog({
      title: 'Excluir quest?',
      body: (
        <>
          <p>
            A quest sairá do plano. O tempo registrado será preservado. A experiência de conclusão
            será revertida.
          </p>
          <Buttons>
            <Primary onClick={() => void doRemove()}>Confirmar exclusão</Primary>
            <Minor onClick={() => actions.openDetail(quest.id)}>Voltar</Minor>
          </Buttons>
        </>
      ),
    });

  async function doRemove() {
    await actions.attempt(async () => {
      await remove.mutateAsync(id);
      ui.closeDialog();
      ui.toast('Quest excluída');
    });
  }

  return (
    <>
      <Heading>{quest.title}</Heading>
      <p>{quest.description}</p>
      <Line label={quest.categoryName ?? 'Não categorizado'} value={quest.typeName ?? 'Outros'} />
      <Line label={STATUS_LABELS[quest.status]} value={fmt(quest.date, true)} />
      <Line
        label="Estimativa · foco"
        value={`${seconds((quest.estimateMin ?? 0) * 60)} · ${seconds(quest.focusSeconds)}`}
      />
      {quest.priority && <Line label="Prioridade" value="Sim" />}
      {quest.delivery && <Line label="Entrega" value="Sim" />}
      <Line label={`XP ${done ? 'recebido' : 'previsto'}`} value={quest.xp} />
      <Line
        label="Atributo"
        value={quest.attributeKey ? <AttrChip attribute={quest.attributeKey} /> : 'Sem atributo'}
      />
      {quest.reference && <p>Referência · {quest.reference}</p>}
      <Buttons>
        {quest.cancelled ? (
          <Minor onClick={() => void actions.reopenQuest(quest)}>Reabrir</Minor>
        ) : (
          <Primary onClick={() => void actions.toggleDone(quest)}>
            {done ? 'Desfazer conclusão' : 'Concluir'}
          </Primary>
        )}
        <Minor onClick={() => actions.openEditor(quest)}>Editar</Minor>
        <Minor onClick={() => actions.openManual(quest)}>Tempo manual</Minor>
      </Buttons>
      <Buttons>
        {!done && !quest.cancelled && (
          <Minor onClick={() => actions.openReschedule(quest)}>Reagendar</Minor>
        )}
        <Btn
          className="minor"
          disabled={done}
          tip={done ? 'Desfaça a conclusão para alterar' : undefined}
          onClick={() =>
            void actions.attempt(async () => {
              await update.mutateAsync({ id: quest.id, body: { delivery: !quest.delivery } });
              ui.closeDialog();
              ui.toast('Entrega atualizada');
            })
          }
        >
          {quest.delivery ? 'Remover entrega' : 'Marcar entrega'}
        </Btn>
        <Minor
          onClick={() =>
            void actions.attempt(async () => {
              await duplicate.mutateAsync(quest.id);
              ui.closeDialog();
              ui.toast('Quest duplicada');
            })
          }
        >
          Duplicar
        </Minor>
      </Buttons>
      <Fold name="Organizar e gerenciar">
        <Buttons>
          {index > 0 && (
            <Minor
              onClick={() =>
                void actions.attempt(() => reorder.mutateAsync({ id: quest.id, direction: 'up' }))
              }
            >
              Subir
            </Minor>
          )}
          {index >= 0 && index < group.length - 1 && (
            <Minor
              onClick={() =>
                void actions.attempt(() => reorder.mutateAsync({ id: quest.id, direction: 'down' }))
              }
            >
              Descer
            </Minor>
          )}
          {!done && !quest.cancelled && (
            <Minor
              onClick={() =>
                void actions.attempt(async () => {
                  await cancel.mutateAsync(quest.id);
                  ui.closeDialog();
                })
              }
            >
              Cancelar quest
            </Minor>
          )}
          {quest.recurring && !done && (
            <Minor
              onClick={() =>
                void actions.attempt(async () => {
                  await skip.mutateAsync(quest.id);
                  ui.closeDialog();
                  ui.toast('Data pulada · a série segue nas próximas');
                })
              }
            >
              Pular esta data
            </Minor>
          )}
          {quest.recurring && (
            <Minor
              onClick={() =>
                void actions.attempt(async () => {
                  await endSeries.mutateAsync(quest.id);
                  ui.closeDialog();
                  ui.toast('As próximas ocorrências foram removidas');
                })
              }
            >
              Encerrar série
            </Minor>
          )}
          <Btn className="minor danger" onClick={() => (deletable ? askRemove() : void doRemove())}>
            Excluir
          </Btn>
        </Buttons>
      </Fold>
      <Fold name={`Histórico · ${quest.deferrals} adiamentos`}>
        <Line label="Criada" value={fmt(quest.createdOn, true)} />
        {quest.moves.map((move) =>
          move.kind === 'completion' ? (
            <p key={move.id}>Trazida para {fmt(move.to)} ao concluir</p>
          ) : (
            <p key={move.id}>
              {fmt(move.from)} → {fmt(move.to)} · {move.reasonName ?? 'Sem motivo'} {move.note}
            </p>
          ),
        )}
        {quest.doneOn && <Line label="Concluída" value={fmt(quest.doneOn, true)} />}
      </Fold>
      <QuestSessions questId={quest.id} onOpen={actions.openSession} />
    </>
  );
}

function RescheduleBody({ quest, actions }: { quest: Quest; actions: QuestActions }) {
  const ui = useAetherUi();
  const player = usePlayer();
  const catalog = useCatalog();
  const move = useMoveQuest();
  const today = player.data?.today ?? '';
  const [date, setDate] = useState(quest.date && quest.date >= today ? add(quest.date, 1) : today);
  const [reasonId, setReasonId] = useState('');
  const [note, setNote] = useState('');

  async function save() {
    if (date && !isValidDate(date)) return ui.fail('Data inválida.');
    if ((quest.date ?? '') === date) return ui.fail('Escolha uma data diferente.');
    await actions.attempt(async () => {
      const moved = await move.mutateAsync({
        id: quest.id,
        body: { date: date || null, reasonId: reasonId ? Number(reasonId) : null, note },
      });
      ui.closeDialog();
      ui.toast(`Destino · ${fmt(date || null)}${moved.priorityDropped ? ` · ${DROPPED}` : ''}`);
    });
  }

  return (
    <>
      <p>{quest.title}</p>
      <Field name="Nova data · em branco para pendências">
        <input id="newDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field name="Impedimento">
        <select id="why" value={reasonId} onChange={(e) => setReasonId(e.target.value)}>
          <option value="">Sem motivo informado</option>
          {(catalog.data?.reasons ?? [])
            .filter((r) => !r.archived)
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
        </select>
      </Field>
      <Field name="Observação">
        <input
          id="note"
          type="text"
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Buttons>
        <Primary onClick={() => void save()} disabled={move.isPending}>
          Salvar
        </Primary>
        <Minor onClick={() => actions.openDetail(quest.id)}>Voltar</Minor>
      </Buttons>
    </>
  );
}
