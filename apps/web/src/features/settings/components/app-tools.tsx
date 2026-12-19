'use client';

/** Ferramentas do cabeçalho: relógio do foco (fora de Hoje), Sons e Configurações. */
import { IconButton } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useFocus } from '@/features/focus/components/focus-provider';
import { NavTime } from '@/features/focus/components/focus-panel';
import { openSettings, SETTINGS_TAB } from './settings-dialog';

export function AppTools() {
  const ui = useAetherUi();
  const { actions } = useFocus();
  return (
    <>
      <NavTime />
      <IconButton
        icon="sound"
        tip="Sons"
        onClick={() => openSettings(ui, SETTINGS_TAB.sounds, { openSession: actions.openSession })}
      />
      <IconButton
        icon="cog"
        tip="Configurações"
        onClick={() => openSettings(ui, SETTINGS_TAB.focus, { openSession: actions.openSession })}
      />
    </>
  );
}
