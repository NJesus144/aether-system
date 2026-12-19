'use client';

/** Painéis da aba Diagnóstico (aba 2 de `dashboard()` da V8). */
import { fmt } from '@aether/domain';
import { Empty, Fold, Line, Panel } from '@/components/aether/primitives';
import type { Diagnosis } from '../api';
import { EvidenceBlocks, QuestList } from './evidence';

type OpenQuest = (id: number) => void;

export function ObstaclesPanel({
  obstacles,
  onOpenQuest,
}: {
  obstacles: Diagnosis['obstacles'];
  onOpenQuest: OpenQuest;
}) {
  return (
    <Panel title="Impedimentos" icon="flag">
      {obstacles.groups.length === 0 ? (
        <Empty>{obstacles.notes[0]}</Empty>
      ) : (
        <EvidenceBlocks evidence={obstacles} onOpenQuest={onOpenQuest} />
      )}
    </Panel>
  );
}

export function DeferredPanel({
  items,
  onOpenQuest,
}: {
  items: Diagnosis['deferred'];
  onOpenQuest: OpenQuest;
}) {
  return (
    <Panel title="Tarefas adiadas" icon="calendar">
      <QuestList items={items} onOpenQuest={onOpenQuest} />
    </Panel>
  );
}

export function EstimateErrorsPanel({
  errors,
  onOpenQuest,
}: {
  errors: Diagnosis['estimateErrors'];
  onOpenQuest: OpenQuest;
}) {
  return (
    <Panel title="Erros de estimativa" icon="timer">
      <EvidenceBlocks evidence={errors} onOpenQuest={onOpenQuest} />
    </Panel>
  );
}

/** `reflection`: avaliação e as respostas do dia, mostrando só o que foi escrito. */
export function ReflectionsPanel({ reflections }: { reflections: Diagnosis['reflections'] }) {
  return (
    <Panel title="Reflexões" icon="book">
      {reflections.length === 0 ? (
        <Empty>Nenhuma reflexão no período.</Empty>
      ) : (
        reflections.map((r) => (
          <Fold key={r.day} name={`${fmt(r.day, true)} · ${r.rating ?? '—'}/5`}>
            <Line label="Avaliação" value={`${r.rating ?? '—'}/5`} />
            {r.wentWell && <p>Funcionou · {r.wentWell}</p>}
            {r.hindered && <p>Dificuldade · {r.hindered}</p>}
            {r.changeTomorrow && <p>Amanhã · {r.changeTomorrow}</p>}
          </Fold>
        ))
      )}
    </Panel>
  );
}
