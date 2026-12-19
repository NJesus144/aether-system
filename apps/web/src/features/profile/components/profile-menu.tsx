'use client';

import { Icon, type IconName } from '@/components/aether/icons';
import { Btn, Panel } from '@/components/aether/primitives';
import { PROFILE_TABS, type ProfileTab } from '../tabs';

const ICONS: Record<ProfileTab, IconName> = {
  resumo: 'home',
  atributos: 'stats',
  conquistas: 'cup',
  titulos: 'star',
  historico: 'log',
};

/** Menu vertical (`vMenu` da V8) com as cinco seções do Perfil. */
export function ProfileMenu({
  current,
  onPick,
}: {
  current: ProfileTab;
  onPick: (tab: ProfileTab) => void;
}) {
  return (
    <Panel title="Perfil" icon="user" className="menuBox">
      <div className="vMenu" role="group" aria-label="Seções do perfil">
        {PROFILE_TABS.map(([tab, label]) => (
          <Btn
            key={tab}
            className={current === tab ? 'chosen' : ''}
            aria-pressed={current === tab}
            onClick={() => onPick(tab)}
          >
            <Icon name={ICONS[tab]} />
            {label}
          </Btn>
        ))}
      </div>
    </Panel>
  );
}
