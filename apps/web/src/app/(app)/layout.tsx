import type { ReactNode } from 'react';
import { AetherShell } from '@/components/aether/shell';
import { WelcomeGate } from '@/features/today/components/welcome-gate';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AetherShell>
      {children}
      <WelcomeGate />
    </AetherShell>
  );
}
