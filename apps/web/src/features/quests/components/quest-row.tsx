'use client';

import { dur } from '@aether/domain';
import { Btn, IconButton } from '@/components/aether/primitives';
import { Icon } from '@/components/aether/icons';
import type { Quest } from '../api';
import { AttrChip } from './attr-chip';

interface QuestRowProps {
  quest: Quest;
  onToggleDone: (quest: Quest) => void;
  onReopen: (quest: Quest) => void;
  onPrioritize: (quest: Quest) => void;
  onOpen: (quest: Quest) => void;
}

/** `questRow` da V8: uma linha da lista de quests. */
export function QuestRow({ quest, onToggleDone, onReopen, onPrioritize, onOpen }: QuestRowProps) {
  const done = quest.status === 'done';
  const cancelled = quest.cancelled;
  const details = [
    quest.estimateMin ? dur(quest.estimateMin * 60) : 'Sem estimativa',
    quest.delivery ? 'Entrega' : '',
    quest.recurring ? 'Recorrente' : '',
    quest.deferrals ? `${quest.deferrals} adiamentos` : '',
    cancelled ? 'Cancelada' : quest.focusSeconds ? `${dur(quest.focusSeconds)} de foco` : '',
  ].filter(Boolean);
  return (
    <div className={`qrow ${done || cancelled ? 'done' : ''}`}>
      {cancelled ? (
        <IconButton icon="back" tip={`Reabrir ${quest.title}`} onClick={() => onReopen(quest)} />
      ) : (
        <Btn
          className="check"
          tip={`${done ? 'Desfazer ' : 'Concluir '}${quest.title}`}
          onClick={() => onToggleDone(quest)}
        >
          {done ? <Icon name="check" /> : null}
        </Btn>
      )}
      <Btn className="qname" onClick={() => onOpen(quest)}>
        <b>{quest.title}</b>
        <small>
          <i style={{ background: quest.categoryColor ?? '#abc' }} />
          {quest.categoryName ?? 'Não categorizado'}
          {details.map((part) => ` · ${part}`).join('')}
        </small>
      </Btn>
      <AttrChip attribute={quest.attributeKey} />
      {/* O botão de foco (play) desta linha entra na etapa 4. */}
      {!done && !cancelled && (
        <IconButton
          icon="star"
          tip={`${quest.priority ? 'Desmarcar prioridade de ' : 'Priorizar '}${quest.title}`}
          className={quest.priority ? 'gold filled' : 'dim'}
          onClick={() => onPrioritize(quest)}
        />
      )}
      <IconButton
        icon="more"
        tip={`Opções de ${quest.title}`}
        className="dots"
        onClick={() => onOpen(quest)}
      />
    </div>
  );
}
