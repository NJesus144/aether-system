'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Empty, Minor, Panel } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useSound } from '@/features/sound/sound-provider';
import { useQuestActions } from '@/features/quests/components/quest-dialogs';
import { getErrorMessage } from '@/lib/errors';
import { AttributesTab } from '../components/attributes-tab';
import { CollectionTab } from '../components/collection-tab';
import { HistoryTab } from '../components/history-tab';
import { AttributesShort, PlayerPanel } from '../components/left-column';
import { ProfileMenu } from '../components/profile-menu';
import { useProfileDialogs } from '../components/profile-dialogs';
import { SummaryTab } from '../components/summary-tab';
import { TitlesTab } from '../components/titles-tab';
import { useProfile } from '../hooks';
import { parseTab, type ProfileTab } from '../tabs';

/** Tela `/perfil` (`profileLayout` da V8): identidade à esquerda, a seção no centro, menu à direita. */
export function ProfilePage() {
  const ui = useAetherUi();
  const { play } = useSound();
  const router = useRouter();
  const pathname = usePathname();
  const tab = parseTab(useSearchParams().get('aba'));
  const profile = useProfile();
  const dialogs = useProfileDialogs();
  const quests = useQuestActions();

  const pick = (next: ProfileTab) => {
    if (next !== tab) {
      play('navigate');
      router.replace(next === 'resumo' ? pathname : `${pathname}?aba=${next}`, { scroll: false });
    }
    window.scrollTo(0, 0);
    if (window.matchMedia('(max-width: 800px)').matches) {
      document.getElementById('innerProfile')?.scrollIntoView({ block: 'start' });
    }
  };

  if (profile.isPending || profile.isError) {
    return (
      <Panel title="Perfil" icon="user">
        <Empty
          action={
            profile.isError ? (
              <Minor onClick={() => void profile.refetch()}>Tentar novamente</Minor>
            ) : null
          }
        >
          {profile.isError ? getErrorMessage(profile.error) : 'Carregando…'}
        </Empty>
      </Panel>
    );
  }
  const data = profile.data;

  // Clicar num atributo da lateral abre a aba Atributos com as quests que deram os pontos.
  const openAttribute = (key: string) => {
    pick('atributos');
    dialogs.openAttributeRecords(key);
  };

  return (
    <div className="profileLayout">
      <div className="leftProfile">
        <PlayerPanel
          profile={data}
          onRanks={dialogs.openRankMap}
          onTitles={() => pick('titulos')}
        />
        <AttributesShort
          attributes={data.attributes}
          onOpen={openAttribute}
          onAll={() => pick('atributos')}
        />
      </div>
      <div id="innerProfile" tabIndex={-1}>
        {tab === 'resumo' && <SummaryTab profile={data} onOpen={dialogs.openAchievement} />}
        {tab === 'atributos' && (
          <AttributesTab
            onRecords={dialogs.openAttributeRecords}
            onQuest={quests.openDetail}
            onNewQuest={() => {
              ui.closeDialog();
              quests.openEditor();
            }}
          />
        )}
        {tab === 'conquistas' && <CollectionTab onOpen={dialogs.openAchievement} />}
        {tab === 'titulos' && <TitlesTab onOpen={dialogs.openAchievement} />}
        {tab === 'historico' && <HistoryTab dialogs={dialogs} />}
      </div>
      <ProfileMenu current={tab} onPick={pick} />
    </div>
  );
}
