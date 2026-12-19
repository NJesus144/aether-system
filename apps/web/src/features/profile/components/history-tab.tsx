'use client';

import { fmt, RANKS } from '@aether/domain';
import { Btn, Empty, Minor, Mut, Panel } from '@/components/aether/primitives';
import type { ProgressEvent } from '@/features/progress/api';
import { getErrorMessage } from '@/lib/errors';
import { useEventHistory } from '../hooks';
import type { ProfileDialogs } from './profile-dialogs';

/** Texto da linha do histórico (`profile` da V8, aba Histórico, com revogações, quedas e títulos). */
export function eventText(e: ProgressEvent): string {
  const name = e.achievement?.name ?? '';
  switch (e.kind) {
    case 'achievement':
    case 'secret':
      return e.achievement?.title ? `${name} · Título liberado: ${e.achievement.title}` : name;
    case 'revoked':
      return `Conquista revogada: ${name}`;
    case 'title':
      return `${e.equipped ? 'Título equipado' : 'Título removido'}: ${e.achievement?.title ?? name}`;
    case 'rank_up':
      return `Promoção ao Rank ${RANKS[e.rank ?? 0]}`;
    case 'rank_down':
      return `Queda ao Rank ${RANKS[e.rank ?? 0]}`;
    case 'level_down':
      return `Voltou ao nível ${e.level}`;
    default:
      return `Nível ${e.level}`;
  }
}

function eventSide(e: ProgressEvent): string {
  if (e.kind === 'achievement' || e.kind === 'secret')
    return `+${e.xp ?? e.achievement?.xp ?? 0} XP`;
  if (e.kind === 'revoked') return `−${e.xp ?? e.achievement?.xp ?? 0} XP`;
  return 'Ver';
}

/** Abre o detalhe do evento: conquista, promoção ou nível. */
function openEvent(e: ProgressEvent, dialogs: ProfileDialogs) {
  if (e.achievement) return dialogs.openAchievement(e.achievement);
  if (e.kind === 'rank_up') {
    const to = e.rank ?? 0;
    return dialogs.openPromotion(e.fromRank ?? Math.max(0, to - 1), to);
  }
  if (e.kind === 'rank_down') {
    return dialogs.openLevel(
      e.level ?? 1,
      e.day,
      `Queda ao Rank ${RANKS[e.rank ?? 0]} (antes: ${RANKS[e.fromRank ?? 0]}).`,
    );
  }
  if (e.kind === 'level_down') {
    return dialogs.openLevel(
      e.level ?? 1,
      e.day,
      `Voltou do nível ${e.fromLevel} ao nível ${e.level}.`,
    );
  }
  return dialogs.openLevel(e.level ?? 1, e.day);
}

/** Aba Histórico: eventos em ordem cronológica inversa, cada um abrindo o detalhe. */
export function HistoryTab({ dialogs }: { dialogs: ProfileDialogs }) {
  const query = useEventHistory();
  if (query.isPending || query.isError) {
    return (
      <Panel title="Histórico de evolução" icon="log">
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
  const events = query.data.pages.flatMap((page) => page.items);
  return (
    <Panel title="Histórico de evolução" icon="log">
      {events.length ? (
        events.map((e) => (
          <Btn key={e.id} className="list" onClick={() => openEvent(e, dialogs)}>
            <span>
              {fmt(e.day)} · {eventText(e)}
            </span>
            <Mut>{eventSide(e)}</Mut>
          </Btn>
        ))
      ) : (
        <Empty>Primeiro marco · O Despertar, ao concluir uma quest.</Empty>
      )}
      {query.hasNextPage && (
        <Minor disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          Mostrar mais
        </Minor>
      )}
    </Panel>
  );
}
