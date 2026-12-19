'use client';

/** Painéis da Visão geral (aba 0 de `dashboard()` da V8). */
import { dur, fmt, pct, rate, WEEKDAYS } from '@aether/domain';
import { Icon } from '@/components/aether/icons';
import { Btn, Empty, Fold, Line, Minor, Mut, Panel, Track } from '@/components/aether/primitives';
import { hoursLabel } from '@/features/goals/schema';
import type { CalendarDay, Overview } from '../api';

const LEGEND = ['0', '≤1h', '≤2h', '≤4h', '≤6h', '>6h'];

export function CalendarPanel({
  calendar,
  onOpenDay,
}: {
  calendar: Overview['calendar'];
  onOpenDay: (day: string) => void;
}) {
  const { consistency: c } = calendar;
  const cell = (d: CalendarDay) => {
    const label = `${d.day.slice(8)}${d.rest ? ' ☾' : ''}`;
    if (d.future) return <Mut key={d.day}>{d.day.slice(8)}</Mut>;
    return (
      <Btn
        key={d.day}
        className={`cell heat${d.level}`}
        tip={`${fmt(d.day)} · ${dur(d.seconds)}`}
        onClick={() => onOpenDay(d.day)}
      >
        {label}
      </Btn>
    );
  };
  return (
    <Panel
      title="Consistência"
      icon="calendar"
      tools={<Mut>{c.metDays} dias cumpridos</Mut>}
      className="calendar"
    >
      <div className="heat">
        {calendar.weekdays.map((w) => (
          <Mut key={w}>{WEEKDAYS[w]}</Mut>
        ))}
        {Array.from({ length: calendar.blanks }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {calendar.days.map(cell)}
      </div>
      <div className="legend2">
        {LEGEND.map((s, i) => (
          <span key={s} className={`heat${i}`}>
            {s}
          </span>
        ))}{' '}
        ☾ Descanso
      </div>
      <Fold name="Consistência em detalhes">
        <Line label="Dias ativos · cumpridos" value={`${c.activeDays} · ${c.metDays}`} />
        <Line
          label="Descansos · sem atividade fora de descansos"
          value={`${c.restDays} · ${c.idleDays}`}
        />
        <Line
          label="Média por dia ativo"
          value={c.averageSeconds === null ? '—' : dur(c.averageSeconds)}
        />
        <Line
          label="Planejados com atividade"
          value={c.plannedActiveRate === null ? '—' : `${c.plannedActiveRate}%`}
        />
        {WEEKDAYS.map((name, i) => (
          <Line key={name} label={name} value={dur(c.weekdaySeconds[i])} />
        ))}
        <Mut>Cumprido = prioridade concluída ou meta diária de foco atingida.</Mut>
      </Fold>
    </Panel>
  );
}

export function CategoriesPanel({
  categories,
  onOpen,
}: {
  categories: Overview['categories'];
  onOpen: (id: number | null) => void;
}) {
  const total = categories.reduce((n, c) => n + c.seconds, 0) || 1;
  return (
    <Panel title="Tempo por categoria" icon="skill">
      <div className="split">
        {categories.map((c) => (
          <i
            key={c.categoryId ?? 'none'}
            style={{ width: `${(100 * c.seconds) / total}%`, background: c.color }}
          />
        ))}
      </div>
      {categories.map((c) => (
        <Btn key={c.categoryId ?? 'none'} className="list" onClick={() => onOpen(c.categoryId)}>
          <span>
            <i className="dot" style={{ background: c.color }} />
            {c.name}
          </span>
          <span>
            {dur(c.seconds)} · {c.share === null ? '—' : `${c.share}%`}
          </span>
        </Btn>
      ))}
    </Panel>
  );
}

export function InsightsPanel({
  insights,
  onOpen,
}: {
  insights: Overview['insights'];
  onOpen: (key: string) => void;
}) {
  const section = (title: string, list: Overview['insights']['positive']) =>
    list.length > 0 && (
      <>
        <h3>{title}</h3>
        {list.map((i) => (
          <Btn key={i.key} className="list" onClick={() => onOpen(i.key)}>
            {i.title}
            <Icon name="next" />
          </Btn>
        ))}
      </>
    );
  const none = insights.positive.length === 0 && insights.attention.length === 0;
  return (
    <Panel title="Insights" icon="gem">
      {section('Pontos positivos', insights.positive)}
      {section('Pontos de atenção', insights.attention)}
      {insights.suggestion && (
        <>
          <h3>Sugestão</h3>
          <p>{insights.suggestion}</p>
        </>
      )}
      {none && <Empty>Ainda não há evidências suficientes para uma comparação.</Empty>}
    </Panel>
  );
}

export function GoalsPanel({
  goals,
  onManage,
  onCreate,
  onOpenGoal,
}: {
  goals: Overview['goals'];
  onManage: () => void;
  onCreate: () => void;
  onOpenGoal: (id: number) => void;
}) {
  return (
    <Panel
      title="Metas semanais"
      icon="flag"
      tools={
        <Btn className="link" onClick={onManage}>
          Gerenciar
        </Btn>
      }
    >
      <Mut>Semana de {fmt(goals.week)} · totais da categoria</Mut>
      {goals.items.map((g) => {
        const target = g.minutes * 60;
        return (
          <Btn key={g.id} className="badgeRow" onClick={() => onOpenGoal(g.id)}>
            <div>
              <Line label={g.name} value={rate(g.seconds, target)} />
              <Track value={pct(g.seconds, target)} color={g.color} />
              <Mut>
                {dur(g.seconds)} / {hoursLabel(g.minutes)}h ·{' '}
                {g.seconds >= target ? 'Atingida' : `Faltam ${dur(target - g.seconds)}`}
              </Mut>
            </div>
          </Btn>
        );
      })}
      {goals.items.length === 0 && (
        <Empty action={<Minor onClick={onCreate}>Criar meta</Minor>}>
          Nenhuma meta neste recorte.
        </Empty>
      )}
    </Panel>
  );
}
