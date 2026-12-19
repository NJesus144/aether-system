'use client';

import { Empty, Fold, Minor, Mut, Panel } from '@/components/aether/primitives';
import type { Achievement } from '@/features/progress/api';
import { getErrorMessage } from '@/lib/errors';
import { useCollection } from '../hooks';
import { BadgeRow } from './badge-row';

/** Aba Conquistas: a coleção em 7 grupos expansíveis; segredos não obtidos ficam sem nome. */
export function CollectionTab({ onOpen }: { onOpen: (achievement: Achievement) => void }) {
  const query = useCollection();
  if (query.isPending || query.isError) {
    return (
      <Panel title="Coleção" icon="cup">
        <Empty
          action={
            query.isError ? (
              <Minor onClick={() => void query.refetch()}>Tentar novamente</Minor>
            ) : null
          }
        >
          {query.isError ? getErrorMessage(query.error) : 'Carregando…'}
        </Empty>
      </Panel>
    );
  }
  const { groups, won, total } = query.data;
  return (
    <Panel title="Coleção" icon="cup" tools={<Mut>{`${won} / ${total}`}</Mut>}>
      {groups.map((g) => (
        <Fold key={g.group} name={`${g.name} · ${g.won}/${g.total}`} open={g.group === 0}>
          <div className="duo">
            {g.items.map((item) => (
              <BadgeRow key={item.index} achievement={item.achievement} onOpen={onOpen} />
            ))}
          </div>
        </Fold>
      ))}
    </Panel>
  );
}
