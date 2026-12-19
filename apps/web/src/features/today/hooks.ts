'use client';

import { add, isValidDate } from '@aether/domain';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAetherUi } from '@/components/aether/ui-provider';
import { usePlayer } from '@/features/player/hooks';
import type { DayKey } from '@/features/quests/api';

/**
 * O "hoje" mostrado na tela. Vem da API e muda sozinho na virada do dia (D7), sem recarregar a
 * página: se houver um diálogo aberto, a troca espera ele fechar.
 */
export function useToday(): string | undefined {
  const { data } = usePlayer();
  const ui = useAetherUi();
  const [shown, setShown] = useState<string | undefined>(undefined);
  const [, retry] = useState(0);
  const latest = data?.today;

  // Ajuste durante a renderização: a primeira leitura entra direto; as trocas só sem diálogo aberto.
  if (latest && shown !== latest && (shown === undefined || !ui.isDialogOpen())) setShown(latest);

  // Quando o diálogo fecha, renderiza de novo para aplicar a troca pendente.
  useEffect(() => ui.on('dialog-close', () => setTimeout(() => retry((n) => n + 1), 0)), [ui]);
  return shown;
}

/**
 * O dia em exibição, guardado na URL (`?dia=2026-12-19` ou `?dia=sem-data`). Sem o parâmetro, vale
 * o "hoje" (e acompanha a virada do dia). `null` = quests sem data.
 */
export function useView(today: string | undefined) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get('dia');

  let view: DayKey | undefined = today;
  if (raw === 'sem-data') view = null;
  else if (raw && isValidDate(raw)) view = raw;

  const choose = (day: DayKey) => {
    const query = day === today ? '' : `?dia=${day ?? 'sem-data'}`;
    router.replace(`${pathname}${query}`);
  };
  const tomorrow = today ? add(today, 1) : undefined;
  return { view, choose, tomorrow };
}
