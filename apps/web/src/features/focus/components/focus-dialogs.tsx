'use client';

/**
 * Diálogos do foco, com a marcação de `focus.js`, `profile.js` (resultado da sessão) e
 * `controller.js` (sessão recuperada) da V8. São desenhados no `#modal`, fora do provider do foco:
 * recebem as ações por props.
 */
import { dur, FOCUS_MODE_COUNT, modeHint, type FocusPrefs } from '@aether/domain';
import { Btn, Buttons, Line, Minor, Mut, Primary } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useUpdatePlayer } from '@/features/player/hooks';
import type { Quest } from '@/features/quests/api';
import { useQuests } from '@/features/quests/hooks';
import { getErrorMessage } from '@/lib/errors';
import type { FinishedRun } from '../api';
import { useQueryClient } from '@tanstack/react-query';
import { focusKeys } from '../hooks';
import { MODE_NAMES, questName } from '../format';

/** `pickTask`: quests pendentes de hoje. */
export function PickerBody({
  day,
  onPick,
  onCreate,
}: {
  day: string | undefined;
  onPick: (quest: Quest) => void;
  onCreate: () => void;
}) {
  const quests = useQuests(day);
  if (quests.isError) return <p>{getErrorMessage(quests.error)}</p>;
  if (!quests.data) return <p>Carregando…</p>;
  const list = quests.data.filter((q) => q.status !== 'done' && !q.cancelled);
  return (
    <>
      {list.map((quest) => (
        <Btn key={quest.id} className="list" onClick={() => onPick(quest)}>
          {quest.title}
          <Mut>{quest.categoryName ?? 'Não categorizado'}</Mut>
        </Btn>
      ))}
      <Buttons>
        <Primary onClick={onCreate}>Nova quest</Primary>
      </Buttons>
    </>
  );
}

/** `modes`: o modo escolhido vira o padrão. */
export function ModesBody({
  prefs,
  onChoose,
  onCustomize,
}: {
  prefs: FocusPrefs;
  onChoose: () => void;
  onCustomize: () => void;
}) {
  const ui = useAetherUi();
  const queryClient = useQueryClient();
  const update = useUpdatePlayer();
  const choose = async (mode: number) => {
    try {
      await update.mutateAsync({ focusMode: mode });
      await queryClient.invalidateQueries({ queryKey: focusKeys.state() });
      onChoose();
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  };
  return (
    <>
      {MODE_NAMES.slice(0, FOCUS_MODE_COUNT).map((name, mode) => (
        <Btn key={name} className="list" onClick={() => void choose(mode)}>
          {name}
          <Mut>{modeHint(mode, prefs)}</Mut>
        </Btn>
      ))}
      <Buttons>
        <Minor onClick={onCustomize}>Personalizar</Minor>
      </Buttons>
    </>
  );
}

/** `runMenu`: Sessão atual. */
export function RunMenuBody({
  title,
  hasLimit,
  isBreak,
  onExtend,
  onSwitch,
  onBreakNow,
  onDiscard,
}: {
  title: string;
  hasLimit: boolean;
  isBreak: boolean;
  onExtend: () => void;
  onSwitch: () => void;
  onBreakNow: () => void;
  onDiscard: () => void;
}) {
  return (
    <>
      <p>{title}</p>
      {hasLimit && <Minor onClick={onExtend}>Estender 5 min</Minor>}{' '}
      <Minor onClick={onSwitch}>Trocar tarefa</Minor>{' '}
      {!isBreak && <Minor onClick={onBreakNow}>Intervalo agora</Minor>}{' '}
      <Minor onClick={onDiscard}>Descartar sessão</Minor>
    </>
  );
}

/** B5: confirmação da troca de quest durante o foco. */
export function ConfirmSwitchBody({
  title,
  onSwap,
  onBack,
}: {
  title: string;
  onSwap: () => void;
  onBack: () => void;
}) {
  return (
    <>
      <p>Salvar o tempo atual e selecionar {title}?</p>
      <Buttons>
        <Primary onClick={onSwap}>Trocar</Primary>
        <Minor onClick={onBack}>Voltar</Minor>
      </Buttons>
    </>
  );
}

/** Resultado da sessão ("Tempo concluído" ou "Sessão encerrada"). */
export function ResultBody({
  finished,
  onContinue,
  onBreak,
  onComplete,
}: {
  finished: FinishedRun;
  onContinue: () => void;
  onBreak: () => void;
  onComplete: () => void;
}) {
  return (
    <>
      <p>{questName(finished.questTitle)}</p>
      <Line label="Foco salvo" value={dur(finished.effectiveSec)} />
      <p>A quest continua aberta.</p>
      <Buttons>
        <Primary onClick={onContinue}>Continuar</Primary>
        <Minor onClick={onBreak}>Iniciar intervalo</Minor>
        <Minor onClick={onComplete}>Concluir quest</Minor>
      </Buttons>
    </>
  );
}

/** Sessão recuperada ao abrir o app (pausada, com o tempo até o último checkpoint). */
export function RecoveredBody({
  title,
  seconds,
  canResume,
  isBreak,
  onResume,
  onEnd,
  onFix,
}: {
  title: string;
  seconds: number;
  canResume: boolean;
  isBreak: boolean;
  onResume: () => void;
  onEnd: () => void;
  onFix: () => void;
}) {
  return (
    <>
      <p>{title}</p>
      <Line label="Tempo registrado" value={dur(seconds)} />
      <p>O relógio está pausado. Você pode ajustar o tempo pelo registro manual.</p>
      <Buttons>
        {canResume && <Primary onClick={onResume}>Retomar</Primary>}
        <Minor onClick={onEnd}>Encerrar</Minor>
        {!isBreak && <Minor onClick={onFix}>Corrigir</Minor>}
      </Buttons>
    </>
  );
}

/** O dia não tem espaço livre para a sessão: o jogador corrige pelo tempo manual. */
export function AdjustBody({ onFix, onBack }: { onFix: () => void; onBack: () => void }) {
  return (
    <>
      <p>
        O dia não tem um intervalo livre para esta sessão. Ajuste o registro antes de continuar.
      </p>
      <Buttons>
        <Primary onClick={onFix}>Corrigir</Primary>
        <Minor onClick={onBack}>Voltar</Minor>
      </Buttons>
    </>
  );
}
