'use client';

/**
 * Boas-vindas com a contagem real de missões de hoje e, depois delas, o "Primeiro acesso" ou a
 * "Sessão recuperada" do foco.
 * Fica no layout: o aviso aparece a cada abertura da página e não reaparece ao trocar de tela.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Welcome } from '@/components/aether/welcome';
import { Buttons, Field, Minor, Primary } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useFocus } from '@/features/focus/components/focus-provider';
import { usePlayer, useUpdatePlayer } from '@/features/player/hooks';
import { useQuests } from '@/features/quests/hooks';
import { getErrorMessage } from '@/lib/errors';

const NAME_LIMIT = 38;

function FirstAccessBody({
  onSubmit,
  onSkip,
}: {
  onSubmit: (name: string) => void;
  onSkip: () => void;
}) {
  const [name, setName] = useState('');
  return (
    <>
      <Field name="Como quer ser chamado?">
        <input
          id="firstName"
          type="text"
          autoFocus
          maxLength={NAME_LIMIT}
          placeholder="Jogador"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onSubmit(name)}
        />
      </Field>
      <Buttons>
        <Primary onClick={() => onSubmit(name)}>Continuar</Primary>
        <Minor onClick={onSkip}>Usar provisório</Minor>
      </Buttons>
    </>
  );
}

export function WelcomeGate() {
  const ui = useAetherUi();
  const focus = useFocus();
  const player = usePlayer();
  const update = useUpdatePlayer();
  const today = player.data?.today;
  const quests = useQuests(today);
  const pending = quests.data?.filter((q) => q.status !== 'done' && !q.cancelled).length;

  const onboarded = useRef(true);
  useEffect(() => {
    if (player.data) onboarded.current = player.data.onboarded;
  }, [player.data]);

  const openFirstAccess = useCallback(() => {
    let settled = false;
    // Qualquer saída (Continuar, Usar provisório, X ou Esc) marca o primeiro acesso como feito.
    const settle = async (name?: string) => {
      if (settled) return;
      settled = true;
      try {
        await update.mutateAsync({ onboarded: true, ...(name ? { name } : {}) });
      } catch (error) {
        settled = false;
        throw error;
      }
    };
    ui.openDialog({
      title: 'Primeiro acesso',
      body: (
        <FirstAccessBody
          onSubmit={(name) =>
            settle(name.trim() || 'Jogador').then(ui.closeDialog, (error) =>
              ui.fail(getErrorMessage(error)),
            )
          }
          onSkip={() => settle().then(ui.closeDialog, (error) => ui.fail(getErrorMessage(error)))}
        />
      ),
      onClose: () => void settle().catch((error) => ui.toast(getErrorMessage(error))),
    });
  }, [ui, update]);

  // `onClose` roda dentro da troca de estado do diálogo: abre o próximo só depois.
  // Primeiro acesso, ou então a sessão de foco recuperada.
  const { afterWelcome: focusAfterWelcome } = focus.actions;
  const afterWelcome = useCallback(() => {
    setTimeout(() => {
      if (!onboarded.current) openFirstAccess();
      else focusAfterWelcome();
    }, 0);
  }, [openFirstAccess, focusAfterWelcome]);

  return <Welcome pending={pending} onDismiss={afterWelcome} />;
}
