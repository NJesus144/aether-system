'use client';

/**
 * Diálogos do Dashboard: Período (`setPeriod`), Filtros (`filterMenu`), dia (`dayDetail`),
 * categoria (`distribution`) e evidências (`insights`). Um diálogo por vez, como na V8.
 */
import { dur, dow, fmt, WEEKDAYS } from '@aether/domain';
import { useState } from 'react';
import {
  Btn,
  Buttons,
  Empty,
  Field,
  Fields,
  Fold,
  Line,
  Metrics,
  Minor,
  Mut,
  Primary,
  Tick,
} from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useCatalog } from '@/features/player/hooks';
import { SessionRow } from '@/features/focus/components/sessions';
import type { FocusSession } from '@/features/focus/api';
import { hoursLabel } from '@/features/goals/schema';
import { getErrorMessage } from '@/lib/errors';
import type { DashboardQuery } from '../api';
import { useCategoryDetail, useDayDetail, useEvidence, useTypeDetail } from '../hooks';
import { customProblem, PERIODS, type DashboardParams, type PeriodKey } from '../params';
import { EvidenceBlocks, QuestList } from './evidence';

type Change = (patch: Partial<DashboardParams>) => void;

export function PeriodBody({
  params,
  today,
  fallback,
  onApply,
}: {
  params: DashboardParams;
  today: string;
  /** Datas mostradas quando o período atual não é personalizado. */
  fallback: { start: string; end: string };
  onApply: Change;
}) {
  const ui = useAetherUi();
  const [period, setPeriod] = useState<PeriodKey>(params.period);
  const [start, setStart] = useState(params.start ?? fallback.start);
  const [end, setEnd] = useState(params.end ?? fallback.end);
  const [match, setMatch] = useState(params.match);

  function apply() {
    if (period === 'custom') {
      const problem = customProblem(start, end, today);
      if (problem) return ui.fail(problem);
    }
    ui.closeDialog();
    onApply({
      period,
      start: period === 'custom' ? start : null,
      end: period === 'custom' ? end : null,
      match,
    });
  }

  return (
    <>
      <select
        id="period"
        aria-label="Período"
        value={period}
        onChange={(e) => setPeriod(e.target.value as PeriodKey)}
      >
        {PERIODS.map((p) => (
          <option key={p.key} value={p.key}>
            {p.label}
          </option>
        ))}
      </select>
      <div id="dates" hidden={period !== 'custom'}>
        <Fields>
          <Field name="De">
            <input id="from" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field name="Até">
            <input
              id="to"
              type="date"
              value={end}
              max={today}
              onChange={(e) => setEnd(e.target.value)}
            />
          </Field>
        </Fields>
      </div>
      <Tick checked={match} onChange={setMatch}>
        Comparar os mesmos dias decorridos
      </Tick>
      <Buttons>
        <Primary onClick={apply}>Aplicar</Primary>
      </Buttons>
    </>
  );
}

export function FiltersBody({
  params,
  onApply,
  onClear,
}: {
  params: DashboardParams;
  onApply: Change;
  onClear: () => void;
}) {
  const ui = useAetherUi();
  const catalog = useCatalog();
  const [category, setCategory] = useState(params.category ?? '');
  const [type, setType] = useState(params.type === null ? '' : String(params.type));
  const [priority, setPriority] = useState(params.priority);
  const [delivery, setDelivery] = useState(params.delivery);

  function apply() {
    ui.closeDialog();
    onApply({
      category: category || null,
      type: type ? Number(type) : null,
      priority,
      delivery,
    });
  }

  return (
    <>
      <Field name="Categoria">
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Todas</option>
          <option value="none">Não categorizado</option>
          {catalog.data?.categories.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field name="Tipo de atividade">
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Todos</option>
          {catalog.data?.types.map((t) => (
            <option key={t.id} value={String(t.id)}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>
      <Tick checked={priority} onChange={setPriority}>
        Apenas prioridades
      </Tick>
      <Tick checked={delivery} onChange={setDelivery}>
        Apenas entregas
      </Tick>
      <Buttons>
        <Primary onClick={apply}>Aplicar</Primary>
        <Minor onClick={onClear}>Limpar</Minor>
      </Buttons>
    </>
  );
}

function Loading<T>({
  query,
  children,
}: {
  query: { data?: T; error: unknown; isError: boolean };
  children: (data: T) => React.ReactNode;
}) {
  if (query.isError) return <p>{getErrorMessage(query.error)}</p>;
  if (!query.data) return <p>Carregando…</p>;
  return <>{children(query.data)}</>;
}

export function dayTitle(day: string): string {
  return `${WEEKDAYS[dow(day)]} · ${fmt(day, true)}`;
}

export function DayBody({
  day,
  query,
  filtered,
  onOpenQuest,
  onOpenSession,
  onOpenDay,
}: {
  day: string;
  query: DashboardQuery;
  filtered: boolean;
  onOpenQuest: (id: number) => void;
  onOpenSession: (session: FocusSession) => void;
  onOpenDay: (day: string) => void;
}) {
  const detail = useDayDetail(day, query, filtered);
  return (
    <Loading query={detail}>
      {(d) => (
        <>
          <Metrics
            items={[
              ['Foco', dur(d.focusSeconds)],
              ['Concluídas', `${d.completed}/${d.planned}`],
              ['Adiadas', d.deferred],
              ['XP do dia', `+${d.xp}`],
            ]}
          />
          {d.quests.length ? (
            d.quests.map((q) => (
              <Btn key={q.id} className="list" onClick={() => onOpenQuest(q.id)}>
                <span>{q.title}</span>
                <Mut>{q.status}</Mut>
              </Btn>
            ))
          ) : (
            <Empty>Sem quests neste recorte.</Empty>
          )}
          <Fold name="Foco e sessões">
            {d.focusByCategory.length ? (
              d.focusByCategory.map((c) => (
                <Line key={c.categoryId ?? 'none'} label={c.name} value={dur(c.seconds)} />
              ))
            ) : (
              <Mut>Sem tempo registrado.</Mut>
            )}
            {d.sessions.map((s) => (
              <SessionRow key={s.id} session={s} onOpen={onOpenSession} />
            ))}
          </Fold>
          <Fold name="Impedimentos">
            <EvidenceBlocks evidence={d.obstacles} onOpenQuest={onOpenQuest} />
          </Fold>
          <Fold name="Reflexão">
            {d.reflection ? (
              <>
                <Line label="Avaliação" value={`${d.reflection.rating ?? '—'}/5`} />
                {d.reflection.wentWell && <p>Funcionou · {d.reflection.wentWell}</p>}
                {d.reflection.hindered && <p>Dificuldade · {d.reflection.hindered}</p>}
                {d.reflection.changeTomorrow && <p>Amanhã · {d.reflection.changeTomorrow}</p>}
              </>
            ) : (
              'Sem revisão registrada.'
            )}
          </Fold>
          <Buttons>
            <Minor onClick={() => onOpenDay(day)}>Abrir dia</Minor>
          </Buttons>
        </>
      )}
    </Loading>
  );
}

export function CategoryBody({
  id,
  query,
  onOpenQuest,
}: {
  id: string;
  query: DashboardQuery;
  onOpenQuest: (id: number) => void;
}) {
  const detail = useCategoryDetail(id, query);
  return (
    <Loading query={detail}>
      {(d) => (
        <>
          <Line label="Tempo anterior" value={dur(d.previousSeconds)} />
          <Line label="Concluídas · sessões" value={`${d.completed} · ${d.sessions}`} />
          {d.goal && (
            <Line
              label="Meta da semana"
              value={`${dur(d.goal.seconds)} / ${hoursLabel(d.goal.minutes)}h`}
            />
          )}
          <QuestList items={d.items} onOpenQuest={onOpenQuest} />
        </>
      )}
    </Loading>
  );
}

export function TypeBody({
  id,
  query,
  onOpenQuest,
}: {
  id: string;
  query: DashboardQuery;
  onOpenQuest: (id: number) => void;
}) {
  const detail = useTypeDetail(id, query);
  return (
    <Loading query={detail}>
      {(d) => (
        <>
          <Line label="Tempo anterior" value={dur(d.previousSeconds)} />
          <Line label="Concluídas · sessões" value={`${d.completed} · ${d.sessions}`} />
          <QuestList items={d.items} onOpenQuest={onOpenQuest} />
        </>
      )}
    </Loading>
  );
}

export function EvidenceDialogBody({
  insightKey,
  query,
  onOpenQuest,
}: {
  insightKey: string;
  query: DashboardQuery;
  onOpenQuest: (id: number) => void;
}) {
  const evidence = useEvidence(insightKey, query);
  return (
    <Loading query={evidence}>
      {(e) => (
        <>
          <p>{e.title}</p>
          <EvidenceBlocks evidence={e} onOpenQuest={onOpenQuest} />
          {e.hint && <p>{e.hint}</p>}
        </>
      )}
    </Loading>
  );
}
