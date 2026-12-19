'use client';

/**
 * Fila de eventos de progresso (porte de `playQueue` da V8), no layout.
 *
 * Os eventos vêm só do TanStack Query (`useProgressSync`, que roda depois de cada mutação e na
 * abertura do app). Aqui fica apenas o que já foi tratado nesta página (ids), para nada aparecer
 * duas vezes:
 * - conquistas, segredos e promoções viram uma sequência única, nessa ordem (regra 5), que espera
 *   o diálogo aberto fechar e o foco rodando ser pausado ou encerrado;
 * - revogações e quedas de nível viram um aviso discreto; a ação que causou (ex.: desfazer) pode
 *   tirá-los antes com `claimNotices` para citá-los no próprio aviso;
 * - todo evento tratado é marcado como visto na API e não volta.
 */
import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAetherUi } from '@/components/aether/ui-provider';
import { welcomeOpened } from '@/components/aether/welcome';
import { useFocusState } from '@/features/focus/hooks';
import { usePlayer } from '@/features/player/hooks';
import { useSound } from '@/features/sound/sound-provider';
import { getErrorMessage } from '@/lib/errors';
import type { ProgressEvent, SyncResult } from '../api';
import { progressKeys, useMarkSeen, useProgressSync } from '../hooks';
import { AchievementBody, achievementTitle } from './achievement-dialog';
import { PromotionBody } from './promotion-dialog';

/** Tempo para a ação que causou o evento tirar o aviso dela antes do aviso genérico. */
const NOTICE_DELAY_MS = 400;

const QUEUE_ORDER: Record<string, number> = { achievement: 0, secret: 1, rank_up: 2 };

/** Evento que abre diálogo: conquista, segredo ou promoção acima do maior Rank (D5). */
export function isDialogEvent(event: ProgressEvent): boolean {
  if (event.kind === 'rank_up') return event.promotion;
  return event.kind === 'achievement' || event.kind === 'secret';
}

/** Texto das conquistas revogadas, para o aviso ("Conquista revogada: O Despertar"). */
export function revokedText(events: readonly ProgressEvent[]): string {
  const names = events
    .filter((e) => e.kind === 'revoked' && e.achievement)
    .map((e) => e.achievement!.name);
  if (!names.length) return '';
  return `${names.length === 1 ? 'Conquista revogada' : 'Conquistas revogadas'}: ${names.join(', ')}`;
}

/** Avisos de uma ação: conquistas revogadas e, se o nível caiu, "Voltou ao nível N". */
export function noticesText(events: readonly ProgressEvent[]): string {
  const drop = events.findLast((e) => e.kind === 'level_down');
  return [revokedText(events), drop ? `Voltou ao nível ${drop.level}` : '']
    .filter(Boolean)
    .join(' · ');
}

interface ProgressEventsValue {
  /** Tira os avisos (revogação, nível) ainda não tratados, para a ação que os causou citá-los. */
  claimNotices: () => ProgressEvent[];
}

const ProgressEventsContext = createContext<ProgressEventsValue | null>(null);

export function useProgressEvents(): ProgressEventsValue {
  const value = useContext(ProgressEventsContext);
  if (!value) throw new Error('useProgressEvents precisa do ProgressEventsProvider');
  return value;
}

export function ProgressEventsProvider({ children }: { children: ReactNode }) {
  const ui = useAetherUi();
  const { play: playSound } = useSound();
  const focusState = useFocusState();
  const player = usePlayer();
  const queryClient = useQueryClient();
  const sync = useProgressSync();
  const { mutate: markSeen } = useMarkSeen();
  const [handled, setHandled] = useState<ReadonlySet<number>>(() => new Set());
  const handledRef = useRef(handled);

  const events = useMemo(() => sync.data?.events ?? [], [sync.data]);
  const queue = useMemo(
    () =>
      events
        .filter((e) => isDialogEvent(e) && !handled.has(e.id))
        .sort((a, b) => QUEUE_ORDER[a.kind] - QUEUE_ORDER[b.kind] || a.id - b.id),
    [events, handled],
  );
  // Foco rodando (não pausado, não intervalo) segura a fila (regra 5).
  const run = focusState.data?.run ?? null;
  const running = !!run && run.resumedAt !== null && !run.isBreak;
  const frame = player.data?.frame ?? 0;
  // Uma ação em curso ainda vai fechar o diálogo dela (ex.: concluir pelos detalhes): espera.
  const mutating = useIsMutating() > 0;

  const latest = useRef({ queue, running, frame, mutating });
  useEffect(() => {
    latest.current = { queue, running, frame, mutating };
  });

  const handle = useCallback(
    (ids: number[]) => {
      const fresh = ids.filter((id) => !handledRef.current.has(id));
      if (!fresh.length) return;
      const next = new Set(handledRef.current);
      for (const id of fresh) next.add(id);
      handledRef.current = next;
      setHandled(next);
      markSeen(fresh, { onError: (error) => ui.toast(getErrorMessage(error)) });
      // Subir de nível toca uma vez, quando o evento é tratado (cair de nível não toca).
      // Lê do cache (não do render): quem chama logo depois da mutação já vê o evento novo.
      const cached = queryClient.getQueryData<SyncResult>(progressKeys.sync())?.events ?? [];
      if (cached.some((e) => fresh.includes(e.id) && e.kind === 'level_up')) {
        playSound('level');
      }
    },
    [markSeen, ui, playSound, queryClient],
  );

  const pendingNotices = useCallback((): ProgressEvent[] => {
    const data = queryClient.getQueryData<SyncResult>(progressKeys.sync());
    return (data?.events ?? []).filter((e) => !isDialogEvent(e) && !handledRef.current.has(e.id));
  }, [queryClient]);

  const claimNotices = useCallback(() => {
    const list = pendingNotices();
    handle(list.map((e) => e.id));
    return list;
  }, [pendingNotices, handle]);

  const play = useCallback(() => {
    const { queue: list, running: busy, mutating } = latest.current;
    const event = list[0];
    // Não interrompe o aviso de boas-vindas, outro diálogo, uma ação em curso nem o foco rodando.
    if (!event || busy || mutating || !welcomeOpened() || ui.isDialogOpen()) return;
    handle([event.id]);
    const rest = list.slice(1).map((e) => e.id);
    const dismissAll = rest.length
      ? () => {
          handle(rest);
          ui.closeDialog();
        }
      : undefined;

    if (event.kind === 'rank_up') {
      const from = event.fromRank ?? Math.max(0, (event.rank ?? 1) - 1);
      const to = event.rank ?? 0;
      const promotion = () => {
        playSound('rank');
        ui.openDialog({
          title: 'Promoção de Rank',
          body: (
            <PromotionBody
              from={from}
              to={to}
              frame={latest.current.frame}
              onContinue={ui.closeDialog}
              onReplay={promotion}
            />
          ),
        });
      };
      promotion();
      return;
    }
    if (!event.achievement) return;
    playSound(event.kind === 'secret' ? 'secret' : 'achievement');
    ui.openDialog({
      title: achievementTitle(event.achievement, true),
      body: (
        <AchievementBody
          achievement={event.achievement}
          onContinue={ui.closeDialog}
          onDismissAll={dismissAll}
        />
      ),
    });
  }, [ui, handle, playSound]);

  // Eventos novos ou o foco parou: tenta mostrar o próximo.
  useEffect(() => {
    play();
  }, [queue, running, mutating, play]);

  // Diálogo fechado: o próximo da fila (depois de quem encadeia diálogos no fechamento).
  useEffect(() => ui.on('dialog-close', () => setTimeout(play, 30)), [ui, play]);

  // Avisos que nenhuma ação tirou: revogação e queda de nível viram um aviso discreto.
  useEffect(() => {
    if (!pendingNotices().length) return;
    const timer = setTimeout(() => {
      const list = claimNotices();
      const text = noticesText(list);
      if (text) ui.toast(text);
    }, NOTICE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [events, pendingNotices, claimNotices, ui]);

  const value = useMemo<ProgressEventsValue>(() => ({ claimNotices }), [claimNotices]);

  return <ProgressEventsContext.Provider value={value}>{children}</ProgressEventsContext.Provider>;
}
