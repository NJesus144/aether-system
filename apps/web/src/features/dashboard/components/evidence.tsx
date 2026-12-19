'use client';

/** Blocos de evidência (`qList`, `obstacles` e linhas da V8): avisos, linhas, quests e grupos. */
import { Btn, Empty, Fold, Line, Mut } from '@/components/aether/primitives';
import type { Evidence, EvidenceItem } from '../api';

/** Lista de quests (`qList`): clicar abre os detalhes; quest removida não abre. */
export function QuestList({
  items,
  onOpenQuest,
}: {
  items: EvidenceItem[];
  onOpenQuest: (id: number) => void;
}) {
  if (items.length === 0) return <Empty>Sem quests neste recorte.</Empty>;
  return (
    <>
      {items.map((q, i) => (
        <Btn
          key={`${q.id ?? 'x'}-${i}`}
          className="list"
          disabled={q.id === null}
          onClick={q.id === null ? undefined : () => onOpenQuest(q.id as number)}
        >
          <span>{q.title}</span>
          <Mut>{q.note}</Mut>
        </Btn>
      ))}
    </>
  );
}

/** Conteúdo de uma evidência, sem o título e a sugestão (o diálogo e o dia as mostram à parte). */
export function EvidenceBlocks({
  evidence,
  onOpenQuest,
}: {
  evidence: Pick<Evidence, 'notes' | 'lines' | 'items' | 'groups'>;
  onOpenQuest: (id: number) => void;
}) {
  return (
    <>
      {evidence.notes.map((note) => (
        <Mut key={note}>{note}</Mut>
      ))}
      {evidence.lines.map((l) => (
        <Line key={l.label} label={l.label} value={l.value} />
      ))}
      {evidence.items.length > 0 && <QuestList items={evidence.items} onOpenQuest={onOpenQuest} />}
      {evidence.groups.map((g) => (
        <Fold key={g.title} name={g.title}>
          {g.lines.map((l) => (
            <Line key={l.label} label={l.label} value={l.value} />
          ))}
          {g.items.length > 0 && <QuestList items={g.items} onOpenQuest={onOpenQuest} />}
        </Fold>
      ))}
    </>
  );
}
