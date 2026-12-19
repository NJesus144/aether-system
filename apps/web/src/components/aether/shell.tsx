'use client';

/**
 * Casca do Aether: fundo animado, faixas da transição de tema, cabeçalho, área principal (#app)
 * e o aviso de boas-vindas. Fica no layout, então o fundo e o estado sobrevivem à troca de tela.
 */
import type { ReactNode } from 'react';
import { Header } from './header';
import { IconButton } from './primitives';
import { AetherUiProvider, useAetherUi } from './ui-provider';
import { Waves } from './waves';
import { Welcome } from './welcome';

function ShellFrame({ children }: { children: ReactNode }) {
  const { flags, emit, openDialog } = useAetherUi();
  // Ferramentas provisórias: as etapas de Configurações e Sons trocam estes diálogos pelos painéis reais.
  const settings = (title: string) =>
    openDialog({ title, body: <p>Disponível em breve.</p> });
  return (
    <>
      <div id="shiftEdge" aria-hidden="true" />
      <div id="shiftVeil" aria-hidden="true" />
      <Waves absolute={flags.absolute} still={flags.still} bg={flags.bg} />
      <Header
        onNavigate={() => emit('navigate')}
        tools={
          <>
            <IconButton icon="sound" tip="Sons" onClick={() => settings('Sons')} />
            <IconButton icon="cog" tip="Configurações" onClick={() => settings('Configurações')} />
          </>
        }
      />
      <div className="wrap" id="app" tabIndex={-1}>
        {children}
      </div>
      {/* A etapa Hoje passa a contagem real de pendências. */}
      <Welcome pending={0} />
    </>
  );
}

export function AetherShell({ children }: { children: ReactNode }) {
  return (
    <AetherUiProvider>
      <ShellFrame>{children}</ShellFrame>
    </AetherUiProvider>
  );
}
