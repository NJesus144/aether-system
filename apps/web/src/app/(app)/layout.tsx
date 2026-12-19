import type { ReactNode } from 'react';
import { AetherFrame } from '@/components/aether/shell';
import { AetherUiProvider } from '@/components/aether/ui-provider';
import { FocusProvider } from '@/features/focus/components/focus-provider';
import { ProgressEventsProvider } from '@/features/progress/components/progress-events';
import { AppTools } from '@/features/settings/components/app-tools';
import { WelcomeGate } from '@/features/today/components/welcome-gate';

/**
 * O cronômetro de foco e a fila de eventos de progresso ficam no layout: sobrevivem à troca de tela.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AetherUiProvider>
      <ProgressEventsProvider>
        <FocusProvider>
          <AetherFrame tools={<AppTools />}>
            {children}
            <WelcomeGate />
          </AetherFrame>
        </FocusProvider>
      </ProgressEventsProvider>
    </AetherUiProvider>
  );
}
