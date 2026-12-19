'use client';

import { useEffect, useRef } from 'react';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useGoals } from '@/features/goals/hooks';
import { useSound } from './sound-provider';

/**
 * Liga os sons de interface aos eventos do `AetherUiProvider` (abrir e fechar painel, navegar,
 * entrar e sair do Foco absoluto) e o som de meta semanal batida. Vai dentro do provider.
 */
export function SoundBindings() {
  const ui = useAetherUi();
  const { play, engine } = useSound();

  useEffect(() => {
    const offs = [
      ui.on('dialog-open', () => play('open')),
      ui.on('dialog-close', () => {
        engine?.dismiss();
        play('close');
      }),
      ui.on('navigate', () => play('navigate')),
    ];
    return () => offs.forEach((off) => off());
  }, [ui, play, engine]);

  const absolute = ui.flags.absolute;
  const previousAbsolute = useRef(absolute);
  useEffect(() => {
    if (previousAbsolute.current !== absolute) play(absolute ? 'absoluteIn' : 'absoluteOut');
    previousAbsolute.current = absolute;
  }, [absolute, play]);

  // Meta semanal: toca quando uma meta passa a atingida depois da primeira leitura.
  const goals = useGoals().data;
  const met = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!goals) return;
    const now = new Set(goals.filter((g) => g.met).map((g) => `${g.id}:${g.week}`));
    if (met.current && [...now].some((key) => !met.current!.has(key))) play('goal');
    met.current = now;
  }, [goals, play]);

  return null;
}
