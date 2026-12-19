'use client';

/** Ferramentas do cabeçalho: relógio do foco (fora de Hoje), Sons e Configurações. */
import { Icon } from '@/components/aether/icons';
import { Btn, IconButton } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useAbsolute } from '@/features/absolute/absolute-provider';
import { useFocus } from '@/features/focus/components/focus-provider';
import { NavTime } from '@/features/focus/components/focus-panel';
import { openSettings, SETTINGS_TAB } from './settings-dialog';

export function AppTools() {
  const ui = useAetherUi();
  const { actions } = useFocus();
  const absolute = useAbsolute();
  return (
    <>
      {absolute.absolute && (
        <Btn className="link navExit" onClick={absolute.toggle}>
          <Icon name="leave" />
          Sair do foco absoluto
        </Btn>
      )}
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
