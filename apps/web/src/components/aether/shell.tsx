'use client';

/**
 * Casca do Aether: fundo animado, faixas da transição de tema, cabeçalho, área principal (#app)
 * e o aviso de boas-vindas. Fica no layout, então o fundo e o estado sobrevivem à troca de tela.
 */
import type { ReactNode } from 'react';
import { Header } from './header';
import { AetherUiProvider, useAetherUi } from './ui-provider';
import { Waves } from './waves';

/**
 * Casca sem o provider de interface (para quem precisa envolver a casca com outro provider que usa
 * `useAetherUi`, como o cronômetro de foco). `tools` são as ferramentas do cabeçalho (relógio do
 * foco, Sons e Configurações, que dependem de features e por isso chegam de fora).
 */
export function AetherFrame({ children, tools }: { children: ReactNode; tools?: ReactNode }) {
  const { flags, emit } = useAetherUi();
  return (
    <>
      <div id="shiftEdge" aria-hidden="true" />
      <div id="shiftVeil" aria-hidden="true" />
      <Waves absolute={flags.absolute} still={flags.still} bg={flags.bg} />
      <Header onNavigate={() => emit('navigate')} tools={tools} />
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
