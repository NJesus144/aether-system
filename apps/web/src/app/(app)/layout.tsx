import type { ReactNode } from 'react';
import { AetherFrame } from '@/components/aether/shell';
import { AetherUiProvider } from '@/components/aether/ui-provider';
import { FocusProvider } from '@/features/focus/components/focus-provider';
import { ProgressEventsProvider } from '@/features/progress/components/progress-events';
import { PlayerFlags } from '@/features/settings/components/player-flags';
import { AppTools } from '@/features/settings/components/app-tools';
import { SoundBindings } from '@/features/sound/sound-bindings';
import { SoundProvider } from '@/features/sound/sound-provider';
import { WelcomeGate } from '@/features/today/components/welcome-gate';

/**
 * O cronômetro de foco e a fila de eventos de progresso ficam no layout: sobrevivem à troca de tela.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <SoundProvider>
      <AetherUiProvider>
        <SoundBindings />
        <PlayerFlags />
        <ProgressEventsProvider>
          <FocusProvider>
            <AetherFrame tools={<AppTools />}>
              {children}
              <WelcomeGate />
            </AetherFrame>
          </FocusProvider>
        </ProgressEventsProvider>
      </AetherUiProvider>
    </SoundProvider>
  );
}
