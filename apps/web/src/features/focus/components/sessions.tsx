'use client';

/** Registros de foco de uma quest (`sessionRow`) e o detalhe de um registro (`sessionDetail`). */
import { dur, fmt } from '@aether/domain';
import { Btn, Buttons, Fold, Line, Minor, Mut } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useCatalog } from '@/features/player/hooks';
import { getErrorMessage } from '@/lib/errors';
import type { FocusSession } from '../api';
import { useFocusSessions, useRemoveSession } from '../hooks';
import { questName } from '../format';

function kindOf(session: FocusSession): string {
  if (session.manual) return 'Manual';
  return session.interrupted ? 'Interrompida' : 'Foco';
}

/** Linha de um registro (`sessionRow` da V8): quest, dia e tipo de registro, e o tempo. */
export function SessionRow({
  session,
  onOpen,
}: {
  session: FocusSession;
  onOpen: (session: FocusSession) => void;
}) {
  return (
    <Btn className="list" onClick={() => onOpen(session)}>
      <span>
        {questName(session.questTitle)}
        <br />
        <Mut>{`${fmt(session.day)} · ${kindOf(session)}`}</Mut>
      </span>
      <b>{dur(session.effectiveSec)}</b>
    </Btn>
  );
}

/** Dobra "Registros de foco · N" dos detalhes da quest. */
export function QuestSessions({
  questId,
  onOpen,
}: {
  questId: number;
  onOpen: (session: FocusSession) => void;
}) {
  const sessions = useFocusSessions({ questId });
  if (sessions.isError) return <p>{getErrorMessage(sessions.error)}</p>;
  const list = sessions.data ?? [];
  return (
    <Fold name={`Registros de foco · ${list.length}`}>
      {list.length ? (
        list.map((session) => <SessionRow key={session.id} session={session} onOpen={onOpen} />)
      ) : (
        <p>{sessions.isPending ? 'Carregando…' : 'Sem sessões.'}</p>
      )}
    </Fold>
  );
}

export function SessionDetailBody({
  session,
  onFix,
}: {
  session: FocusSession;
  onFix: () => void;
}) {
  const ui = useAetherUi();
  const catalog = useCatalog();
  const remove = useRemoveSession();
  const category =
    catalog.data?.categories.find((c) => c.id === session.categoryId)?.name ?? 'Não categorizado';
  const type = catalog.data?.types.find((t) => t.id === session.typeId)?.name ?? 'Outros';

  async function doRemove() {
    try {
      await remove.mutateAsync(session.id);
      ui.closeDialog();
      ui.toast('Registro removido');
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  return (
    <>
      <p>{questName(session.questTitle)}</p>
      <Line label={fmt(session.day, true)} value={dur(session.effectiveSec)} />
      <Line label={category} value={type} />
      <Line label="Início · fim" value={`${session.startTime} – ${session.endTime}`} />
      <Line
        label="Registro"
        value={
          session.manual
            ? 'Manual'
            : session.interrupted
              ? 'Encerrada antes do prazo'
              : 'Finalizada'
        }
      />
      <Line
        label="Planejado"
        value={session.manual ? '—' : session.plannedSec ? dur(session.plannedSec) : 'Livre'}
      />
      <Line label="Pausas" value={`${session.pauses} · ${dur(session.pausedSec)}`} />
      <p>{session.note}</p>
      <Buttons>
        <Minor onClick={onFix}>Corrigir registro</Minor>
        <Minor onClick={() => void doRemove()}>Remover registro</Minor>
        <Minor onClick={ui.closeDialog}>Fechar</Minor>
      </Buttons>
    </>
  );
}
