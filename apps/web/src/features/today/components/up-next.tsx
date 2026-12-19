'use client';

import { useRouter } from 'next/navigation';
import { Medal } from '@/components/aether/emblems';
import { Btn, Mut } from '@/components/aether/primitives';
import { useProgress } from '@/features/player/hooks';
import { remaining } from '@/features/progress/format';

/** Cartão "Próxima conquista" de Hoje (V8): a pública mais próxima e o que falta; abre o Perfil. */
export function UpNext() {
  const router = useRouter();
  const next = useProgress().data?.next[0];
  if (!next) return null;
  return (
    <Btn className="upnext" onClick={() => router.push('/perfil')}>
      <div>
        <Mut>PRÓXIMA CONQUISTA</Mut>
        <b>{next.name}</b>
        <Mut>{remaining(next)}</Mut>
      </div>
      <Medal index={next.index} group={next.group} rarityIndex={next.rarityIndex} />
    </Btn>
  );
}
