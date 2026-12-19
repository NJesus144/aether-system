'use client';

import { dow, fmt, UNCATEGORIZED, WEEKDAYS } from '@aether/domain';
import { Icon } from '@/components/aether/icons';
import { Btn, Empty, Minor, Mut, Panel, Row } from '@/components/aether/primitives';
import { AttrChip } from '@/features/quests/components/attr-chip';
import { getErrorMessage } from '@/lib/errors';
import { useProfileAttributes } from '../hooks';

/** Aba Atributos: um cartão por atributo, com a semana dia a dia, e os últimos ganhos. */
export function AttributesTab({
  onRecords,
  onQuest,
  onNewQuest,
}: {
  onRecords: (key: string) => void;
  onQuest: (id: number) => void;
  onNewQuest: () => void;
}) {
  const query = useProfileAttributes();
  if (query.isPending || query.isError) {
    return (
      <Panel title="Atributos" icon="stats">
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
  const { attributes, recent } = query.data;
  return (
    <>
      <Panel title="Atributos" icon="stats">
        <p>
          Cada quest com atributo rende 1 ponto ao ser concluída. Você pode trocar o atributo nos
          detalhes da quest.
        </p>
        <div className="attrPanels">
          {attributes.map((a) => {
            const high = Math.max(1, ...a.daily.map((d) => d.points));
            return (
              <div key={a.key} className={`attrPanel attr-${a.key}`}>
                <div className="attrMain">
                  <Icon name={a.key as 'STR' | 'INT' | 'FE'} />
                  <div>
                    <b>
                      {a.label} · {a.name}
                    </b>
                    <Mut>{a.description}</Mut>
                  </div>
                  <strong>{a.points}</strong>
                </div>
                <Row>
                  <Mut>Nesta semana</Mut>
                  <b>
                    +{a.weekPoints} {a.label}
                  </b>
                </Row>
                <div className="gainChart">
                  {a.daily.map((d) => (
                    <div
                      key={d.day}
                      className={d.future ? 'future' : ''}
                      title={`${WEEKDAYS[dow(d.day)]} · ${d.points}`}
                    >
                      <span>
                        <i style={{ height: `${(d.points / high) * 100}%` }} />
                      </span>
                      <Mut>{WEEKDAYS[dow(d.day)]}</Mut>
                    </div>
                  ))}
                </div>
                <Btn className="link" onClick={() => onRecords(a.key)}>
                  Ver quests
                  <Icon name="next" />
                </Btn>
              </div>
            );
          })}
        </div>
      </Panel>
      <Panel title="Últimos ganhos" icon="pulse">
        {recent.length ? (
          recent.map((q) => (
            <Btn key={q.id} className="list" onClick={() => onQuest(q.id)}>
              <span>
                {q.title}
                <Mut>
                  {fmt(q.doneOn)} · {q.categoryName ?? UNCATEGORIZED}
                </Mut>
              </span>
              <AttrChip attribute={q.attributeKey} />
            </Btn>
          ))
        ) : (
          <Empty action={<Minor onClick={onNewQuest}>Nova quest</Minor>}>
            Conclua uma quest com atributo para obter seu primeiro ponto.
          </Empty>
        )}
      </Panel>
    </>
  );
}
