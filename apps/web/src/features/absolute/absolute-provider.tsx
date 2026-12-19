'use client';

/**
 * Foco absoluto (`absolute.js` da V8): alterna o modo vermelho com a transição animada, cuida do
 * cabeçalho recolhido (ponteiro no topo revela, descer ou clicar fora fecha) e do Esc.
 *
 * O estado do tema fica no `AetherUiProvider` (`flags.absolute`, que também liga o som). Aqui só
 * mora o que é do modo: a trava da transição, o cabeçalho revelado e o foco depois da troca.
 */
import { useRouter } from 'next/navigation';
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
import { flushSync } from 'react-dom';
import { AetherFrame } from '@/components/aether/shell';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useFocus } from '@/features/focus/components/focus-provider';

/** Quem recebe o foco quando a troca termina. */
type FocusTarget = 'heading' | 'button';

interface AbsoluteContextValue {
  absolute: boolean;
  barOpen: boolean;
  toggle: () => void;
  toggleBar: () => void;
  closeBar: () => void;
  /** Ref do `#absoluteHeading`: recebe o foco ao entrar no modo. */
  focusHeading: (el: HTMLElement | null) => void;
  /** Ref do botão "Foco absoluto": recebe o foco ao sair do modo. */
  focusButton: (el: HTMLElement | null) => void;
}

const AbsoluteContext = createContext<AbsoluteContextValue | null>(null);

export function useAbsolute(): AbsoluteContextValue {
  const value = useContext(AbsoluteContext);
  if (!value) throw new Error('useAbsolute precisa do AbsoluteProvider');
  return value;
}

const TOP_EDGE = 22;
const BAR_MARGIN = 7;

export function AbsoluteProvider({ children }: { children: ReactNode }) {
  const ui = useAetherUi();
  const focus = useFocus();
  const router = useRouter();
  const [barOpen, setBarOpen] = useState(false);
  const barRef = useRef(false);
  const changing = useRef(false);
  const pending = useRef<FocusTarget | null>(null);
  // As ouvintes de documento são registrados uma vez e leem o estado mais novo daqui.
  const live = useRef({ ui, focus, router });
  useEffect(() => {
    live.current = { ui, focus, router };
  });
  const absolute = ui.flags.absolute;

  const revealBar = useCallback((show: boolean) => {
    if (barRef.current === show) return;
    barRef.current = show;
    setBarOpen(show);
  }, []);
  const closeBar = useCallback(() => revealBar(false), [revealBar]);
  const toggleBar = useCallback(() => revealBar(!barRef.current), [revealBar]);

  const claim = useCallback(
    (kind: FocusTarget) => (el: HTMLElement | null) => {
      if (el && pending.current === kind) {
        pending.current = null;
        el.focus({ preventScroll: true });
      }
    },
    [],
  );
  const focusHeading = useMemo(() => claim('heading'), [claim]);
  const focusButton = useMemo(() => claim('button'), [claim]);

  /** `swapFocusLayout`: troca o layout e leva o foco ao lugar certo. */
  const swap = useCallback(() => {
    const { ui, focus, router } = live.current;
    const next = !ui.flags.absolute;
    closeBar();
    pending.current = next ? 'heading' : 'button';
    // A troca precisa estar no DOM antes do fim do retorno da transição de visualização.
    flushSync(() => {
      ui.setFlags({ absolute: next });
      if (next) focus.actions.setCompact(false);
    });
    // Ao entrar, vai para Hoje no dia de hoje.
    if (next && (window.location.pathname !== '/' || window.location.search)) router.replace('/');
    window.scrollTo(0, 0);
    const el = document.querySelector<HTMLElement>(next ? '#absoluteHeading' : '.absoluteButton');
    if (el) el.focus({ preventScroll: true });
    // Ao sair não há mudança de rota: sem o botão (outra tela), não sobra foco pendente.
    if (el || !next) pending.current = null;
  }, [closeBar]);

  const toggle = useCallback(() => {
    if (changing.current) return;
    const { ui } = live.current;
    if (ui.flags.still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      swap();
      return;
    }
    const root = document.documentElement;
    changing.current = true;
    const direction = ui.flags.absolute ? 'blue' : 'red';
    let applied = false;
    const apply = () => {
      if (applied) return;
      root.dataset.shift = direction;
      applied = true;
      swap();
    };
    const cleanup = () => {
      delete root.dataset.shift;
      delete root.dataset.shade;
      changing.current = false;
    };
    if (typeof document.startViewTransition === 'function') {
      try {
        const change = document.startViewTransition(apply);
        change.ready.catch(() => {});
        void change.finished.then(cleanup, cleanup);
        return;
      } catch {
        // Cai no véu abaixo.
      }
    }
    // Navegadores sem captura nativa de transições: véu que escurece e clareia.
    const curtain = document.getElementById('shiftVeil');
    if (!curtain?.animate) {
      apply();
      cleanup();
      return;
    }
    root.dataset.shift = direction;
    root.dataset.shade = 'true';
    const first = curtain.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 205,
      easing: 'ease-in',
      fill: 'forwards',
    });
    first.finished.then(
      () => {
        apply();
        first.cancel();
        const fade = curtain.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 370,
          easing: 'ease-out',
        });
        void fade.finished.then(cleanup, cleanup);
      },
      () => {
        apply();
        cleanup();
      },
    );
  }, [swap]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const { ui, focus } = live.current;
      if (
        changing.current ||
        !ui.flags.absolute ||
        focus.compact ||
        ui.isDialogOpen() ||
        e.pointerType === 'touch'
      )
        return;
      if (e.clientY <= TOP_EDGE) revealBar(true);
      else if (
        barRef.current &&
        e.clientY > (document.getElementById('mainHeader')?.offsetHeight ?? 0) + BAR_MARGIN
      )
        revealBar(false);
    };
    const onDown = (e: PointerEvent) => {
      if (
        live.current.ui.flags.absolute &&
        !(e.target as Element | null)?.closest?.('header,#menuHandle')
      )
        revealBar(false);
    };
    const onOut = (e: PointerEvent) => {
      if (live.current.ui.flags.absolute && !e.relatedTarget) revealBar(false);
    };
    // `go()` da V8 fecha o cabeçalho em toda navegação, inclusive ao clicar na tela atual.
    const onNavClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('#nav button')) revealBar(false);
    };
    const onKey = (e: KeyboardEvent) => {
      const { ui, focus } = live.current;
      if (e.key !== 'Escape' || e.defaultPrevented || ui.isDialogOpen()) return;
      // O modo reduzido fecha primeiro (quem trata é o FocusProvider).
      if (focus.compact || !ui.flags.absolute) return;
      if (barRef.current) {
        revealBar(false);
        document.getElementById('app')?.focus({ preventScroll: true });
      } else toggle();
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('pointerout', onOut);
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onNavClick);
    // Trocar de tela descarta um foco pendente (o botão de destino pode não existir mais).
    const offNavigate = live.current.ui.on('navigate', () => {
      pending.current = null;
      revealBar(false);
    });
    return () => {
      offNavigate();
      document.removeEventListener('click', onNavClick);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('keydown', onKey);
    };
  }, [revealBar, toggle]);

  const value = useMemo<AbsoluteContextValue>(
    () => ({ absolute, barOpen, toggle, toggleBar, closeBar, focusHeading, focusButton }),
    [absolute, barOpen, toggle, toggleBar, closeBar, focusHeading, focusButton],
  );
  return <AbsoluteContext.Provider value={value}>{children}</AbsoluteContext.Provider>;
}

/** Casca do app com o cabeçalho recolhido controlado pelo Foco absoluto. */
export function AbsoluteFrame({ children, tools }: { children: ReactNode; tools?: ReactNode }) {
  const { barOpen, toggleBar } = useAbsolute();
  return (
    <AetherFrame tools={tools} revealed={barOpen} onMenuHandle={toggleBar}>
      {children}
    </AetherFrame>
  );
}
