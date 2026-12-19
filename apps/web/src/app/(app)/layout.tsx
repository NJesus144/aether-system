import type { ReactNode } from 'react';
import { AetherFrame } from '@/components/aether/shell';
import { AetherUiProvider } from '@/components/aether/ui-provider';
import { FocusProvider } from '@/features/focus/components/focus-provider';
import { AppTools } from '@/features/settings/components/app-tools';
import { WelcomeGate } from '@/features/today/components/welcome-gate';

/** O cronômetro de foco fica no layout: o relógio sobrevive à troca de tela. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AetherUiProvider>
      <FocusProvider>
        <AetherFrame tools={<AppTools />}>
          {children}
          <WelcomeGate />
        </AetherFrame>
      </FocusProvider>
    </AetherUiProvider>
  );
}
