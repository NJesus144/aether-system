'use client';

import { dow, fmt, WEEKDAYS } from '@aether/domain';
import { useAetherUi } from '@/components/aether/ui-provider';
import type { FocusSession } from '@/features/focus/api';
import { createDraft, type DraftStore } from '../schema';
import { DayDetailBody } from './day-detail';
import { ClosedBody, PendingStep, ReflectionStep, StopRunBody, SummaryStep } from './review-steps';

export interface ReviewOptions {
  today: string | undefined;
  tomorrow: string | undefined;
  /** Há um cronômetro em curso (a revisão pergunta antes se salva o tempo). */
  hasRun: boolean;
  /** Abre o dia na tela Hoje. */
  openDay: (day: string) => void;
  openQuest: (id: number) => void;
  openSession: (session: FocusSession) => void;
}

export function daySummaryTitle(day: string): string {
  return `${WEEKDAYS[dow(day)]} · ${fmt(day, true)}`;
}

/** Diálogos do encerramento do dia e do Resumo do dia (um por vez, como na V8). */
export function useReviewActions(options: ReviewOptions) {
  const ui = useAetherUi();

  /** Resumo do dia: consulta o resumo e a revisão registrada. */
  const openDayDetail = (day: string) =>
    ui.openDialog({
      title: daySummaryTitle(day),
      wide: true,
      body: (
        <DayDetailBody
          day={day}
          onOpenQuest={options.openQuest}
          onOpenSession={options.openSession}
          onOpenDay={(d) => {
            ui.closeDialog();
            options.openDay(d);
          }}
        />
      ),
    });

  const startReview = () => {
    const { today, tomorrow } = options;
    if (!today || !tomorrow) return;

    const summary = (draft: DraftStore) =>
      ui.openDialog({
        title: 'Encerrar dia',
        wide: true,
        body: (
          <SummaryStep
            day={today}
            onNext={(hasPending) => (hasPending ? pending(draft) : reflection(draft))}
            onBack={ui.closeDialog}
          />
        ),
      });

    const pending = (draft: DraftStore) =>
      ui.openDialog({
        title: 'Pendências',
        wide: true,
        body: (
          <PendingStep
            day={today}
            tomorrow={tomorrow}
            draft={draft}
            onNext={() => reflection(draft)}
            onBack={() => summary(draft)}
          />
        ),
      });

    const reflection = (draft: DraftStore) =>
      ui.openDialog({
        title: 'Reflexão opcional',
        wide: true,
        body: (
          <ReflectionStep
            day={today}
            draft={draft}
            onClosed={closed}
            onBack={(hasPending) => (hasPending ? pending(draft) : summary(draft))}
          />
        ),
      });

    const closed = () =>
      ui.openDialog({
        title: 'Dia encerrado',
        body: (
          <ClosedBody
            tomorrow={tomorrow}
            onPlan={() => {
              ui.closeDialog();
              options.openDay(tomorrow);
            }}
            onLater={ui.closeDialog}
          />
        ),
      });

    if (options.hasRun) {
      ui.openDialog({
        title: 'Sessão em curso',
        body: <StopRunBody onStopped={() => summary(createDraft())} />,
      });
      return;
    }
    summary(createDraft());
  };

  return { startReview, openDayDetail };
}
