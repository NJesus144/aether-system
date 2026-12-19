'use client';

/** Ferramentas do cabeçalho: relógio do foco (fora de Hoje), Sons e Configurações. */
import { IconButton } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useFocus } from '@/features/focus/components/focus-provider';
import { NavTime } from '@/features/focus/components/focus-panel';
import { openSettings } from './settings-dialog';

export function AppTools() {
  const ui = useAetherUi();
  const { actions } = useFocus();
  return (
    <>
      <NavTime />
      {/* Etapa 11: painel de Sons. */}
      <IconButton
        icon="sound"
        tip="Sons"
        onClick={() => ui.openDialog({ title: 'Sons', body: <p>Disponível em breve.</p> })}
      />
      <IconButton
        icon="cog"
        tip="Configurações"
        onClick={() => openSettings(ui, 0, { openSession: actions.openSession })}
      />
    </>
  );
}
