'use client';

/**
 * Painel "Modo foco" da tela Hoje, com a marcação de `focusPanel` (focus.js) e `currentBlock`
 * (profile.js) da V8. No modo reduzido (classe `mini` no body) mostra só a tarefa, o cronômetro,
 * os controles e o progresso.
 */
import { clock, dur } from '@aether/domain';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { Icon } from '@/components/aether/icons';
import {
  Btn,
  Buttons,
  IconButton,
  Minor,
  Mut,
  Panel,
  Primary,
  Row,
} from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useAbsolute } from '@/features/absolute/absolute-provider';
import type { Quest } from '@/features/quests/api';
import { AttrChip } from '@/features/quests/components/attr-chip';
import { useQuest, useQuests } from '@/features/quests/hooks';
import type { ActiveRun } from '../api';
import { dayDuration, elapsedOf, MODE_NAMES, questName } from '../format';
import { useTick } from '../ticker';
import { idleLimit, useFocus } from './focus-provider';

/** Tempo contado agora (com o relógio do servidor). */
function useElapsed(run: ActiveRun | null): number {
  const { skew } = useFocus();
  const now = useTick();
  return elapsedOf(run, now + skew);
}

/**
 * Dígitos, trilho e fase (o `tick` da V8). No Foco absoluto o relógio ganha `longClock` quando
 * passa de 5 caracteres e a fase divide a linha com o botão de modo (`info`).
 */
export function TimerFace({ info }: { info?: ReactNode }) {
  const ui = useAetherUi();
  const { run, mode, prefs } = useFocus();
  const n = useElapsed(run);
  const limit = run ? run.limitSec : idleLimit(mode, prefs);
  const digits = clock(limit ? Math.max(0, limit - n) : n);
  const phase = run
    ? `${!run.resumedAt ? 'Pausado' : run.isBreak ? 'Descanso' : 'Em concentração'} · ${dur(n)}`
    : limit
      ? 'Pronto para começar'
      : 'Tempo livre';
  return (
    <div className="timer">
      <div
        className={ui.flags.absolute && digits.length > 5 ? 'digits longClock' : 'digits'}
        id="digits"
      >
        {digits}
      </div>
      <div className="track">
        <i id="fill" style={{ width: `${limit ? Math.min(100, (100 * n) / limit) : 0}%` }} />
      </div>
      {info ? (
        <Row className="clockInfo">
          <small id="phase">{phase}</small>
          {info}
        </Row>
      ) : (
        <small id="phase">{phase}</small>
      )}
    </div>
  );
}

/** Quest do painel: a da sessão, a escolhida ou a primeira pendente de hoje. */
export function usePanelQuest(): { quest: Quest | null; title: string | null } {
  const { run, selectedId, today } = useFocus();
  const list = useQuests(today);
  const pending = (list.data ?? []).filter((q) => q.status !== 'done' && !q.cancelled);
  const wanted = run?.questId ?? selectedId;
  const fromList = list.data?.find((q) => q.id === wanted);
  // A sessão pode ser de uma quest de outro dia (virada da meia-noite, sessão pausada antiga).
  const detail = useQuest(run?.questId ?? 0, !!run && !fromList);
  if (run) {
    const quest = fromList ?? detail.data ?? null;
    return { quest, title: quest?.title ?? run.questTitle };
  }
  const selected = fromList && fromList.status !== 'done' && !fromList.cancelled ? fromList : null;
  const quest = selected ?? pending[0] ?? null;
  return { quest, title: quest?.title ?? null };
}

export function CurrentBlock({ quest, title }: { quest: Quest | null; title: string | null }) {
  const { run, compact, actions } = useFocus();
  if (compact || (!quest && !run) || run?.isBreak) {
    return (
      <Btn className="focusname" onClick={actions.openPicker}>
        {run?.isBreak ? 'Intervalo' : run ? questName(title) : (title ?? 'Selecionar quest')}
        {compact ? null : <Icon name="down" />}
      </Btn>
    );
  }
  const state = run ? (run.resumedAt ? 'Em foco' : 'Foco pausado') : 'Quest selecionada';
  const name = questName(title);
  return (
    <div className={`current ${run ? 'currentOn' : ''}`}>
      <Btn className="currentState" tip={`Trocar quest · ${state}`} onClick={actions.openPicker}>
        <span className="pulseLight" />
        {state}
        <Icon name="down" />
      </Btn>
      <Btn
        className="currentTitle"
        tip={`Detalhes de ${name}`}
        onClick={() => quest && actions.openQuest(quest.id)}
      >
        {name}
      </Btn>
      <div className="currentMeta">
        <span>{quest ? (quest.categoryName ?? 'Não categorizado') : ''}</span>
        {quest && <span className="currentXP">+{quest.xp} XP</span>}
        {quest && <AttrChip attribute={quest.attributeKey} />}
      </div>
    </div>
  );
}

/** Controles da sessão: pausar/encerrar/opções, ou iniciar (compartilhado com o Foco absoluto). */
export function Controls({ quest }: { quest: Quest | null }) {
  const { run, actions } = useFocus();
  return run ? (
    <Buttons>
      <Primary onClick={() => void actions.togglePause()}>
        <Icon name={run.resumedAt ? 'pause' : 'play'} />
        {run.resumedAt ? 'Pausar' : 'Retomar'}
      </Primary>
      <Minor onClick={() => void actions.end()}>
        {run.isBreak ? 'Pular intervalo' : 'Encerrar'}
      </Minor>
      <IconButton
        icon="more"
        tip="Opções da sessão"
        className="dots"
        onClick={actions.openRunMenu}
      />
    </Buttons>
  ) : (
    <Buttons>
      <Primary
        onClick={() =>
          quest
            ? actions.selectTask({ id: quest.id, title: quest.title }, true)
            : actions.openPicker()
        }
      >
        <Icon name="play" />
        {quest ? 'Iniciar foco' : 'Escolher quest'}
      </Primary>
    </Buttons>
  );
}

export function FocusPanel() {
  const ui = useAetherUi();
  const { run, mode, compact, actions } = useFocus();
  const { quest, title } = usePanelQuest();
  const { toggle: toggleAbsolute, focusButton } = useAbsolute();

  const controls = <Controls quest={quest} />;

  return (
    <Panel
      title={compact ? '' : 'Modo foco'}
      icon="timer"
      className={`focus${run && !run.isBreak ? ' activeFocus' : ''}`}
      tools={
        run ? (
          <Mut>{MODE_NAMES[mode]}</Mut>
        ) : (
          <Btn className="pill" onClick={actions.openModes}>
            {MODE_NAMES[mode]}
            <Icon name="down" />
          </Btn>
        )
      }
    >
      <CurrentBlock quest={quest} title={title} />
      <TimerFace />
      {controls}
      {compact ? (
        <Buttons>
          <Minor onClick={() => actions.setCompact(false)}>Sair do modo foco</Minor>
          <Minor onClick={() => ui.setFlags({ still: !ui.flags.still })}>
            {ui.flags.still ? 'Ativar ondas' : 'Pausar ondas'}
          </Minor>
        </Buttons>
      ) : (
        <Row className="under">
          <Btn className="link" onClick={() => actions.openManual({ questId: quest?.id })}>
            <Icon name="plus" />
            Tempo manual
          </Btn>
          <Btn className="link" onClick={() => actions.setCompact(true)}>
            <Icon name="expand" />
            Modo reduzido
          </Btn>
          <Btn
            className="absoluteButton"
            aria-pressed="false"
            ref={focusButton}
            onClick={toggleAbsolute}
          >
            <Icon name="target" />
            Foco absoluto
          </Btn>
        </Row>
      )}
    </Panel>
  );
}

/** Faixa "Foco" do resumo do dia: o registrado mais a sessão em curso (só no dia de hoje). */
export function DailyClock({ day, recorded }: { day: string; recorded: number }) {
  const { run, today } = useFocus();
  const counts = !!run && !run.isBreak && day === today && run.day === day;
  const n = useElapsed(counts ? run : null);
  const live = counts && run ? n - run.offsetSec : 0;
  return <span id="dailyClock">{dayDuration(recorded + live)}</span>;
}

/** Marcação "EM FOCO"/"PAUSADA" da linha da quest em foco. */
export function useLiveQuest(): { questId: number | null; paused: boolean } {
  const { run } = useFocus();
  if (!run || run.isBreak) return { questId: null, paused: false };
  return { questId: run.questId, paused: !run.resumedAt };
}

/** Relógio no cabeçalho fora da tela Hoje; clicar volta para Hoje. */
export function NavTime() {
  const { run } = useFocus();
  const pathname = usePathname();
  const router = useRouter();
  const ui = useAetherUi();
  const n = useElapsed(run);
  if (!run || pathname === '/') return null;
  const limit = run.limitSec;
  return (
    <Btn
      className="cyan"
      tip="Voltar ao foco"
      onClick={() => {
        ui.emit('navigate');
        router.push('/');
      }}
    >
      <span id="navtime">{clock(limit ? Math.max(0, limit - n) : n)}</span>
    </Btn>
  );
}
