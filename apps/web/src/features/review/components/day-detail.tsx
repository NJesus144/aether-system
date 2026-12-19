'use client';

import { dur, fmt } from '@aether/domain';
import {
  Btn,
  Buttons,
  Empty,
  Fold,
  Line,
  Metrics,
  Minor,
  Mut,
} from '@/components/aether/primitives';
import { useFocusSessions } from '@/features/focus/hooks';
import type { FocusSession } from '@/features/focus/api';
import { questName } from '@/features/focus/format';
import { useCatalog } from '@/features/player/hooks';
import { seconds } from '@/features/quests/format';
import { getErrorMessage } from '@/lib/errors';
import { useDayReview } from '../hooks';

const STATUS: Record<string, string> = {
  done: 'Concluída',
  pending: 'Pendente',
  cancelled: 'Cancelada',
  deferred: 'Adiada',
  moved: 'Transferida',
};

const DESTINATION: Record<string, string> = {
  keep: 'Mantida pendente',
  tomorrow: 'Amanhã',
  date: 'Nova data',
  undated: 'Sem data',
  cancel: 'Cancelada',
};

/** Foco por categoria (`breakdown` da V8): uma linha por categoria com o tempo do dia. */
export function FocusBreakdown({ day }: { day: string }) {
  const sessions = useFocusSessions({ day });
  const catalog = useCatalog();
  if (!sessions.data)
    return <p>{sessions.isError ? getErrorMessage(sessions.error) : 'Carregando…'}</p>;
  const totals = new Map<number | null, number>();
  for (const s of sessions.data) {
    totals.set(s.categoryId, (totals.get(s.categoryId) ?? 0) + s.effectiveSec);
  }
  if (totals.size === 0) return <Mut>Sem tempo registrado.</Mut>;
  return (
    <>
      {[...totals].map(([id, sec]) => (
        <Line
          key={id ?? 'none'}
          label={catalog.data?.categories.find((c) => c.id === id)?.name ?? 'Não categorizado'}
          value={dur(sec)}
        />
      ))}
    </>
  );
}

function sessionKind(s: FocusSession): string {
  if (s.manual) return 'Manual';
  return s.interrupted ? 'Interrompida' : 'Foco';
}

/** Resumo do dia (`dayDetail` da V8): o mesmo resumo do encerramento e a revisão registrada. */
export function DayDetailBody({
  day,
  onOpenQuest,
  onOpenSession,
  onOpenDay,
}: {
  day: string;
  onOpenQuest: (id: number) => void;
  onOpenSession: (session: FocusSession) => void;
  onOpenDay: (day: string) => void;
}) {
  const review = useDayReview(day);
  const sessions = useFocusSessions({ day });
  if (review.isError) return <p>{getErrorMessage(review.error)}</p>;
  if (!review.data) return <p>Carregando…</p>;
  const { summary, quests, deferred } = review.data;
  const counted = quests.filter((q) => q.status !== 'cancelled');
  const done = counted.filter((q) => q.status === 'done').length;
  const registered = review.data.review;
  const withReason = registered?.items.filter((i) => i.reasonName || i.note) ?? [];

  return (
    <>
      <Metrics
        items={[
          ['Foco', seconds(summary.focusSeconds)],
          ['Concluídas', `${done}/${counted.length}`],
          ['Adiadas', deferred],
          ['XP do dia', `+${summary.xp}`],
        ]}
      />
      {quests.length ? (
        quests.map((q) => (
          <Btn key={q.id} className="list" onClick={() => onOpenQuest(q.id)}>
            <span>{q.title}</span>
            <Mut>{STATUS[q.status] ?? q.status}</Mut>
          </Btn>
        ))
      ) : (
        <Empty>Sem quests neste recorte.</Empty>
      )}
      <Fold name="Foco e sessões">
        <FocusBreakdown day={day} />
        {(sessions.data ?? []).map((s) => (
          <Btn key={s.id} className="list" onClick={() => onOpenSession(s)}>
            <span>
              {questName(s.questTitle)}
              <br />
              <Mut>{`${fmt(s.day)} · ${sessionKind(s)}`}</Mut>
            </span>
            <b>{dur(s.effectiveSec)}</b>
          </Btn>
        ))}
      </Fold>
      <Fold name="Impedimentos">
        {withReason.length ? (
          withReason.map((i) => (
            <div key={i.questId}>
              <Line
                label={i.questTitle}
                value={`${DESTINATION[i.action]} · ${i.reasonName ?? 'Sem motivo'}`}
              />
              {i.note && <p>{i.note}</p>}
            </div>
          ))
        ) : (
          <Mut>Sem impedimentos registrados.</Mut>
        )}
      </Fold>
      <Fold name="Reflexão">
        {registered ? (
          <>
            <Line label="Avaliação" value={`${registered.rating ?? '—'}/5`} />
            {registered.wentWell && <p>Funcionou · {registered.wentWell}</p>}
            {registered.hindered && <p>Dificuldade · {registered.hindered}</p>}
            {registered.changeTomorrow && <p>Amanhã · {registered.changeTomorrow}</p>}
          </>
        ) : (
          'Sem revisão registrada.'
        )}
      </Fold>
      <Buttons>
        <Minor onClick={() => onOpenDay(day)}>Abrir dia</Minor>
      </Buttons>
    </>
  );
}
