import type { ReactNode } from 'react';
import { AetherShell } from '@/components/aether/shell';

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AetherShell>{children}</AetherShell>;
}
