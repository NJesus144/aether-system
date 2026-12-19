'use client';

import { dow, fmt, WEEKDAYS } from '@aether/domain';
import { Line, Metrics } from '@/components/aether/primitives';
import { useDaySummary, useQuests } from '@/features/quests/hooks';
import { seconds } from '@/features/quests/format';
import { getErrorMessage } from '@/lib/errors';

export function daySummaryTitle(day: string): string {
  return `${WEEKDAYS[dow(day)]} · ${fmt(day, true)}`;
}

/** Resumo do dia: números do dia e a situação de cada quest. Sessões, impedimentos e reflexão entram nas etapas 4 e 5. */
export function DaySummaryBody({ day }: { day: string }) {
  const summary = useDaySummary(day);
  const quests = useQuests(day);
  if (summary.isError) return <p>{getErrorMessage(summary.error)}</p>;
  if (!summary.data || !quests.data) return <p>Carregando…</p>;
  const data = summary.data;
  return (
    <>
      <Metrics
        items={[
          ['Foco', seconds(data.focusSeconds)],
          ['Concluídas', `${data.questsDone}/${data.questsTotal}`],
          ['XP do dia', `+${data.xp}`],
        ]}
      />
      {quests.data.map((quest) => (
        <Line
          key={quest.id}
          label={quest.title}
          value={quest.cancelled ? 'Cancelada' : quest.status === 'done' ? 'Concluída' : 'Pendente'}
        />
      ))}
    </>
  );
}
