'use client';

/** Painéis da aba Execução (aba 1 de `dashboard()` da V8). */
import { dur, fmt, pad, WEEKDAYS, dow } from '@aether/domain';
import { Btn, Fold, Line, Mut, Panel, Track } from '@/components/aether/primitives';
import { SessionRow } from '@/features/focus/components/sessions';
import type { FocusSession } from '@/features/focus/api';
import type { Execution } from '../api';
import { EvidenceBlocks, QuestList } from './evidence';

type OpenQuest = (id: number) => void;

/** `chart`: barras do previsto e do realizado, totais e os desvios de estimativa. */
export function PlannedActualPanel({
  chart,
  onOpenDay,
  onOpenWeek,
  onOpenQuest,
}: {
  chart: Execution['chart'];
  onOpenDay: (day: string) => void;
  onOpenWeek: (bin: Execution['chart']['bins'][number]) => void;
  onOpenQuest: OpenQuest;
}) {
  const max = Math.max(1, ...chart.bins.flatMap((b) => [b.plannedSeconds, b.actualSeconds]));
  return (
    <Panel title="Planejado × realizado" icon="dash">
      <Line
        label="Previsto · realizado"
        value={`${dur(chart.plannedSeconds)} · ${dur(chart.actualSeconds)}`}
      />
      <div className="chart">
        {chart.bins.map((bin) => (
          <Btn
            key={bin.day}
            className="col"
            tip={`${fmt(bin.day)} · ${dur(bin.plannedSeconds)} / ${dur(bin.actualSeconds)}`}
            onClick={() => (chart.daily ? onOpenDay(bin.day) : onOpenWeek(bin))}
          >
            <div>
              <i style={{ height: `${(bin.plannedSeconds / max) * 100}%` }} />
              <i style={{ height: `${(bin.actualSeconds / max) * 100}%` }} />
            </div>
            <Mut>{chart.daily ? WEEKDAYS[dow(bin.day)] : fmt(bin.day)}</Mut>
          </Btn>
        ))}
      </div>
      <Mut>
        ◼ Planejado por data · <span className="cyan">◼ Realizado</span>
      </Mut>
      <Line label="Diferença total · quests únicas" value={dur(chart.differenceSeconds)} />
      {chart.differenceSeconds < 0 && chart.allEstimatedDone && (
        <Mut>Concluir em menos tempo que o previsto não é falha.</Mut>
      )}
      <Line label="Sem estimativa" value={chart.withoutEstimate} />
      <Fold name="Desvios de estimativa">
        <EvidenceBlocks evidence={chart.errors} onOpenQuest={onOpenQuest} />
      </Fold>
    </Panel>
  );
}

/** Detalhe de uma barra semanal: os dias da semana, cada um abrindo o dia. */
export function WeekBody({
  bin,
  onOpenDay,
}: {
  bin: Execution['chart']['bins'][number];
  onOpenDay: (day: string) => void;
}) {
  return (
    <>
      {bin.days.map((d) => (
        <Btn key={d.day} className="list" onClick={() => onOpenDay(d.day)}>
          {fmt(d.day)}
          <Mut>{dur(d.actualSeconds)}</Mut>
        </Btn>
      ))}
    </>
  );
}

export function CompletionPanel({
  completion: c,
  onOpenQuest,
}: {
  completion: Execution['completion'];
  onOpenQuest: OpenQuest;
}) {
  return (
    <Panel title="Conclusão" icon="quest">
      <Line label="Planejadas · concluídas" value={`${c.planned} · ${c.done}`} />
      <Line label="Pendentes · canceladas" value={`${c.pending} · ${c.cancelled}`} />
      <Line label="Reagendadas" value={c.deferred} />
      <Line label="Prioridades" value={`${c.prioritiesDone} / ${c.priorities}`} />
      <Line label="Conclusão geral" value={c.rate === null ? '—' : `${c.rate}%`} />
      <Fold name="Por categoria">
        {c.byCategory.map((x) => (
          <Line key={x.name} label={x.name} value={x.rate === null ? '—' : `${x.rate}%`} />
        ))}
      </Fold>
      <Fold name="Ver quests">
        <QuestList items={c.quests} onOpenQuest={onOpenQuest} />
      </Fold>
    </Panel>
  );
}

export function DeliveriesPanel({
  deliveries: d,
  onOpenQuest,
}: {
  deliveries: Execution['deliveries'];
  onOpenQuest: OpenQuest;
}) {
  return (
    <Panel title="Entregas" icon="flag">
      <Line label="Concluídas · período anterior" value={`${d.done} · ${d.previous}`} />
      <Line label="Tempo em entregas" value={dur(d.seconds)} />
      {d.categories.map((c) => (
        <Fold key={c.name} name={`${c.name} · ${c.count}`}>
          <QuestList items={c.items} onOpenQuest={onOpenQuest} />
        </Fold>
      ))}
    </Panel>
  );
}

export function ConcentrationPanel({
  concentration: c,
  onOpenSession,
}: {
  concentration: Execution['concentration'];
  onOpenSession: (session: FocusSession) => void;
}) {
  return (
    <Panel title="Concentração" icon="timer">
      <Line
        label="Sessões · média"
        value={`${c.sessions} · ${c.averageSeconds === null ? '—' : dur(c.averageSeconds)}`}
      />
      <Line label="Foco médio por dia" value={dur(c.perDaySeconds)} />
      <Line label="Interrompidas · pausas" value={`${c.interrupted} · ${c.pauses}`} />
      <Line label="Tempo manual" value={dur(c.manualSeconds)} />
      <Fold name="Distribuição por início da sessão" open>
        {c.slots.map((s) => (
          <div key={s.from}>
            <Line
              label={`${pad(s.from)}h – ${pad(s.from + 3)}h`}
              value={`${s.count} · ${dur(s.seconds)}`}
            />
            <Track value={s.share} />
          </div>
        ))}
        <Mut>
          Indicador de comportamento: o horário com mais volume não é necessariamente o de maior
          capacidade.
        </Mut>
      </Fold>
      <Fold name="Sessões e registros manuais">
        {c.records.map((s) => (
          <SessionRow key={s.id} session={s} onOpen={onOpenSession} />
        ))}
      </Fold>
    </Panel>
  );
}
