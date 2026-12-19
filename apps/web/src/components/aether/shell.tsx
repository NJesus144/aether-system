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

/**
 * Casca sem o provider de interface (para quem precisa envolver a casca com outro provider que usa
 * `useAetherUi`, como o cronômetro de foco). `tools` substitui as ferramentas do cabeçalho.
 */
export function AetherFrame({ children, tools }: { children: ReactNode; tools?: ReactNode }) {
  const { flags, emit, openDialog } = useAetherUi();
  // Ferramentas provisórias: as etapas de Configurações e Sons trocam estes diálogos pelos painéis reais.
  const settings = (title: string) => openDialog({ title, body: <p>Disponível em breve.</p> });
  return (
    <>
      <div id="shiftEdge" aria-hidden="true" />
      <div id="shiftVeil" aria-hidden="true" />
      <Waves absolute={flags.absolute} still={flags.still} bg={flags.bg} />
      <Header
        onNavigate={() => emit('navigate')}
        tools={
          tools ?? (
            <>
              <IconButton icon="sound" tip="Sons" onClick={() => settings('Sons')} />
              <IconButton
                icon="cog"
                tip="Configurações"
                onClick={() => settings('Configurações')}
              />
            </>
          )
        }
      />
      <div className="wrap" id="app" tabIndex={-1}>
        {children}
      </div>
    </>
  );
}

export function AetherShell({ children }: { children: ReactNode }) {
  return (
    <AetherUiProvider>
      <AetherFrame>{children}</AetherFrame>
    </AetherUiProvider>
  );
}
