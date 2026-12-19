'use client';

/**
 * Aviso de boas-vindas: aparece a cada abertura ou recarga da página, nunca na troca de tela.
 * Frase fixa "[Bem-vindo, jogador.]"; a contagem usa as missões de hoje que não foram
 * concluídas, canceladas nem removidas.
 */
import { useEffect } from 'react';
import { Buttons, Primary } from './primitives';
import { useAetherUi } from './ui-provider';

/** Vale para a carga da página inteira (o módulo é recriado só no reload). */
let shownThisLoad = false;

/** O aviso desta carga já abriu (a fila de eventos espera por ele para não ser trocada por ele). */
export function welcomeOpened(): boolean {
  return shownThisLoad;
}

export function welcomeMessage(pending: number): string {
  if (pending === 0) return 'Nenhuma missão pendente hoje.';
  if (pending === 1) return 'Você tem 1 missão pendente hoje.';
  return `Você tem ${pending} missões pendentes hoje.`;
}

/**
 * Abre o aviso quando a contagem estiver disponível (`undefined` = ainda carregando).
 * `onDismiss` roda quando o jogador fecha o aviso (Acessar painel, X ou Esc), para quem
 * precisar encadear o próximo passo (primeiro acesso, sessão recuperada...).
 */
export function Welcome({
  pending,
  onDismiss,
}: {
  pending: number | undefined;
  onDismiss?: () => void;
}) {
  const { openDialog, closeDialog } = useAetherUi();

  useEffect(() => {
    if (pending === undefined || shownThisLoad) return;
    shownThisLoad = true;
    openDialog({
      variant: 'welcome',
      title: (
        <>
          <span className="notice" aria-hidden="true">
            !
          </span>{' '}
          Aviso
        </>
      ),
      body: (
        <>
          <p className="salute">
            [Bem-vindo, <span>jogador.</span>]
          </p>
          <p>{welcomeMessage(pending)}</p>
          <Buttons>
            <Primary onClick={closeDialog}>Acessar painel</Primary>
          </Buttons>
        </>
      ),
      onClose: onDismiss,
    });
  }, [pending, openDialog, closeDialog, onDismiss]);

  return null;
}
