'use client';

/**
 * Passos do encerramento do dia, com a marcação de `reviewStep` da V8: Encerrar dia (resumo),
 * Pendências, Reflexão opcional e Dia encerrado. Os diálogos são desenhados fora do FocusProvider,
 * então recebem tudo por props. Erros aparecem dentro do diálogo (`fail`), em português.
 */
import { dur, isValidDate } from '@aether/domain';
import { useRef, useState } from 'react';
import {
  Buttons,
  Field,
  Fields,
  Fold,
  Line,
  Metrics,
  Minor,
  Primary,
} from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useSound } from '@/features/sound/sound-provider';
import { useFinishRun } from '@/features/focus/hooks';
import { useCatalog } from '@/features/player/hooks';
import { useDaySummary } from '@/features/quests/hooks';
import { ApiError, getErrorMessage } from '@/lib/errors';
import type { ReviewItemInput } from '../api';
import { useDayReview, useSaveReview } from '../hooks';
import {
  DESTINATIONS,
  REVIEW_TEXT_MAX,
  type Choice,
  type DraftStore,
  type ReviewActionName,
} from '../schema';
import { FocusBreakdown } from './day-detail';

/** "Sessão em curso": salva o tempo antes de revisar o dia. */
export function StopRunBody({ onStopped }: { onStopped: () => void }) {
  const ui = useAetherUi();
  const finish = useFinishRun();

  async function stop() {
    if (finish.isPending) return;
    try {
      await finish.mutateAsync(false);
      onStopped();
    } catch (error) {
      // Já encerrada em outra aba: o tempo está salvo, a revisão pode seguir.
      if (error instanceof ApiError && error.code === 'FOCUS_RUN_NOT_FOUND') return onStopped();
      ui.fail(getErrorMessage(error));
    }
  }

  return (
    <>
      <p>Salvar o tempo antes de revisar o dia?</p>
      <Buttons>
        <Primary onClick={() => void stop()} disabled={finish.isPending}>
          Encerrar e revisar
        </Primary>
        <Minor onClick={ui.closeDialog}>Voltar</Minor>
      </Buttons>
    </>
  );
}

function Loading({ error }: { error?: unknown }) {
  return <p>{error ? getErrorMessage(error) : 'Carregando…'}</p>;
}

/** Passo 1 · Resumo automático do dia. */
export function SummaryStep({
  day,
  onNext,
  onBack,
}: {
  day: string;
  onNext: (hasPending: boolean) => void;
  onBack: () => void;
}) {
  const review = useDayReview(day);
  if (!review.data) return <Loading error={review.error} />;
  const { summary, pending, deliveries } = review.data;
  return (
    <>
      <Metrics
        items={[
          ['Planejadas', summary.questsTotal],
          ['Concluídas', summary.questsDone],
          ['Pendentes', pending.length],
          ['Prioridades', `${summary.prioritiesDone}/${summary.prioritiesTotal}`],
        ]}
      />
      <Line
        label="Previsto · realizado"
        value={`${dur(summary.plannedMin * 60)} · ${dur(summary.focusSeconds)}`}
      />
      <Line label="Entregas" value={deliveries} />
      <Line label="XP de hoje" value={`+${summary.xp}`} />
      <Fold name="Foco por categoria" open>
        <FocusBreakdown day={day} />
      </Fold>
      <Buttons>
        <Primary onClick={() => onNext(pending.length > 0)}>Continuar</Primary>
        <Minor onClick={onBack}>Voltar</Minor>
      </Buttons>
    </>
  );
}

const blankChoice = (tomorrow: string): Choice => ({
  action: 'keep',
  reasonId: '',
  note: '',
  date: tomorrow,
});

/** Passo 2 · Destino, motivo e observação de cada pendência. */
export function PendingStep({
  day,
  tomorrow,
  draft,
  onNext,
  onBack,
}: {
  day: string;
  tomorrow: string;
  draft: DraftStore;
  onNext: () => void;
  onBack: () => void;
}) {
  const ui = useAetherUi();
  const review = useDayReview(day);
  const catalog = useCatalog();
  const [choices, setChoices] = useState<Record<number, Choice>>(draft.read().choices);
  if (!review.data) return <Loading error={review.error} />;
  const pending = review.data.pending;
  const reasons = (catalog.data?.reasons ?? []).filter((r) => !r.archived);

  const choiceOf = (id: number) => choices[id] ?? blankChoice(tomorrow);
  const patch = (id: number, change: Partial<Choice>) =>
    setChoices((all) => ({ ...all, [id]: { ...choiceOf(id), ...change } }));

  const applyFirstReason = () => {
    const first = choiceOf(pending[0].id).reasonId;
    setChoices((all) => {
      const next = { ...all };
      for (const q of pending)
        next[q.id] = { ...(all[q.id] ?? blankChoice(tomorrow)), reasonId: first };
      return next;
    });
  };

  const keep = () => {
    draft.write({ choices });
  };

  function next() {
    for (const q of pending) {
      const c = choiceOf(q.id);
      if (c.action === 'date' && (!isValidDate(c.date) || c.date <= day)) {
        return ui.fail('Escolha uma data futura.');
      }
    }
    keep();
    onNext();
  }

  return (
    <>
      {pending.map((q, i) => {
        const c = choiceOf(q.id);
        return (
          <div className="pending" key={q.id}>
            <b>{q.title}</b>
            <Fields>
              <Field name="Destino">
                <select
                  id={`dest${i}`}
                  value={c.action}
                  onChange={(e) => patch(q.id, { action: e.target.value as ReviewActionName })}
                >
                  {DESTINATIONS.map((d) => (
                    <option key={d.action} value={d.action}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field name="Motivo">
                <select
                  id={`why${i}`}
                  value={c.reasonId}
                  onChange={(e) => patch(q.id, { reasonId: e.target.value })}
                >
                  <option value="">Sem motivo informado</option>
                  {reasons.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </Field>
            </Fields>
            <div id={`pick${i}`} hidden={c.action !== 'date'}>
              <Field name="Nova data">
                <input
                  id={`date${i}`}
                  type="date"
                  min={tomorrow}
                  value={c.date}
                  onChange={(e) => patch(q.id, { date: e.target.value })}
                />
              </Field>
            </div>
            <Field name="Observação opcional">
              <input
                id={`note${i}`}
                type="text"
                maxLength={REVIEW_TEXT_MAX}
                value={c.note}
                onChange={(e) => patch(q.id, { note: e.target.value })}
              />
            </Field>
          </div>
        );
      })}
      {pending.length > 1 && (
        <Minor onClick={applyFirstReason}>Aplicar o primeiro motivo a todas</Minor>
      )}
      <Buttons>
        <Primary onClick={next}>Continuar</Primary>
        <Minor
          onClick={() => {
            keep();
            onBack();
          }}
        >
          Voltar
        </Minor>
      </Buttons>
    </>
  );
}

/** Passo 3 · Reflexão opcional e o encerramento. */
export function ReflectionStep({
  day,
  draft,
  onClosed,
  onBack,
}: {
  day: string;
  draft: DraftStore;
  onClosed: () => void;
  onBack: (hasPending: boolean) => void;
}) {
  const ui = useAetherUi();
  const { play } = useSound();
  const review = useDayReview(day);
  const save = useSaveReview(day);
  const [rating, setRating] = useState(draft.read().rating);
  const [wentWell, setWentWell] = useState(draft.read().wentWell);
  const [hindered, setHindered] = useState(draft.read().hindered);
  const [changeTomorrow, setChangeTomorrow] = useState(draft.read().changeTomorrow);
  // Um encerramento por vez: clique duplo não manda dois pedidos.
  const sending = useRef(false);
  if (!review.data) return <Loading error={review.error} />;
  const pending = review.data.pending;

  const remember = () => {
    draft.write({ rating, wentWell, hindered, changeTomorrow });
  };

  async function close() {
    if (sending.current) return;
    sending.current = true;
    try {
      const items: ReviewItemInput[] = pending.map((q) => {
        const c = draft.read().choices[q.id];
        return {
          questId: q.id,
          action: c?.action ?? 'keep',
          ...(c?.action === 'date' && { targetDay: c.date }),
          reasonId: c?.reasonId ? Number(c.reasonId) : null,
          note: c?.note ?? '',
        };
      });
      await save.mutateAsync({
        rating: rating ? Number(rating) : null,
        wentWell,
        hindered,
        changeTomorrow,
        items,
      });
      play('day');
      onClosed();
    } catch (error) {
      ui.fail(getErrorMessage(error));
    } finally {
      sending.current = false;
    }
  }

  const texts = [
    ['O que funcionou bem?', 'good', wentWell, setWentWell],
    ['O que dificultou o progresso?', 'hard', hindered, setHindered],
    ['O que fazer diferente amanhã?', 'next', changeTomorrow, setChangeTomorrow],
  ] as const;

  return (
    <>
      <Field name="Como foi seu desempenho?">
        <select id="rating" value={rating} onChange={(e) => setRating(e.target.value)}>
          <option value="">Sem avaliação</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} / 5
            </option>
          ))}
        </select>
      </Field>
      {texts.map(([name, id, value, set]) => (
        <Field key={id} name={name}>
          <input
            id={id}
            type="text"
            maxLength={REVIEW_TEXT_MAX}
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        </Field>
      ))}
      <Buttons>
        <Primary onClick={() => void close()} disabled={save.isPending}>
          Encerrar dia · +10 XP
        </Primary>
        <Minor
          onClick={() => {
            remember();
            onBack(pending.length > 0);
          }}
        >
          Voltar
        </Minor>
      </Buttons>
    </>
  );
}

/** "Dia encerrado": o que ficou para amanhã. */
export function ClosedBody({
  tomorrow,
  onPlan,
  onLater,
}: {
  tomorrow: string;
  onPlan: () => void;
  onLater: () => void;
}) {
  const next = useDaySummary(tomorrow);
  return (
    <>
      <p>Revisão registrada · +10 XP</p>
      <Line label="Quests de amanhã" value={next.data?.questsTotal ?? '…'} />
      <Line label="Tempo previsto" value={next.data ? dur(next.data.plannedMin * 60) : '…'} />
      <Buttons>
        <Primary onClick={onPlan}>Planejar amanhã</Primary>
        <Minor onClick={onLater}>Depois</Minor>
      </Buttons>
    </>
  );
}
