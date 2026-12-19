'use client';

/**
 * Estado de interface compartilhado pela casca do Aether:
 * - um único diálogo nativo (#modal) com ornamentos, como na V8: abrir outro substitui o conteúdo;
 * - o aviso flutuante (#notice), que vira mensagem dentro do diálogo quando há um aberto;
 * - as classes do <body> que trocam o tema e o layout (absolute, mini, still, bgN);
 * - eventos de interface para quem precisar reagir (ex.: sons de abrir/fechar painel e navegar).
 */
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ornamentsHtml } from './ornaments';

export type UiEvent = 'dialog-open' | 'dialog-close' | 'navigate';

export interface DialogOptions {
  title: ReactNode;
  body: ReactNode;
  /** Diálogo largo (classe `wide`). */
  wide?: boolean;
  /** Classe extra do #content (ex.: `welcome`). */
  variant?: string;
  /** Chamado quando o diálogo fecha por qualquer caminho (X, Esc, closeDialog). */
  onClose?: () => void;
}

export interface BodyFlags {
  absolute: boolean;
  mini: boolean;
  /** Movimento reduzido escolhido em Configurações → Visual. */
  still: boolean;
  /** Cenário de fundo (0, 1 ou 2; 2 desliga as ondas). */
  bg: number;
}

interface UiContextValue {
  openDialog: (options: DialogOptions) => void;
  closeDialog: () => void;
  isDialogOpen: () => boolean;
  /** Mostra um erro dentro do diálogo aberto; sem diálogo, vira aviso. */
  fail: (message: string) => void;
  toast: (message: string) => void;
  flags: BodyFlags;
  setFlags: (patch: Partial<BodyFlags>) => void;
  emit: (event: UiEvent) => void;
  on: (event: UiEvent, fn: () => void) => () => void;
}

const UiContext = createContext<UiContextValue | null>(null);

export function useAetherUi(): UiContextValue {
  const value = useContext(UiContext);
  if (!value) throw new Error('useAetherUi precisa do AetherUiProvider');
  return value;
}

type ErrorStyle = 'error' | 'info';

export function AetherUiProvider({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const listeners = useRef(new Map<UiEvent, Set<() => void>>());
  const [dialog, setDialog] = useState<DialogOptions | null>(null);
  const [dialogKey, setDialogKey] = useState(0);
  const [error, setError] = useState<{ text: string; style: ErrorStyle } | null>(null);
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [flags, setFlagsState] = useState<BodyFlags>({ absolute: false, mini: false, still: false, bg: 0 });

  const emit = useCallback((event: UiEvent) => {
    listeners.current.get(event)?.forEach((fn) => fn());
  }, []);
  const on = useCallback((event: UiEvent, fn: () => void) => {
    const set = listeners.current.get(event) ?? new Set();
    set.add(fn);
    listeners.current.set(event, set);
    return () => set.delete(fn);
  }, []);

  const isDialogOpen = useCallback(() => !!dialogRef.current?.open, []);

  const openDialog = useCallback(
    (options: DialogOptions) => {
      if (!dialogRef.current?.open) emit('dialog-open');
      setError(null);
      setDialog((previous) => {
        // Substituir o conteúdo encerra o anterior.
        if (previous && previous !== options) previous.onClose?.();
        return options;
      });
      setDialogKey((k) => k + 1);
    },
    [emit],
  );

  const closeDialog = useCallback(() => {
    const el = dialogRef.current;
    if (el?.open) {
      emit('dialog-close');
      el.close();
    }
    setDialog((previous) => {
      previous?.onClose?.();
      return null;
    });
    setError(null);
  }, [emit]);

  // Abre o diálogo nativo depois que o conteúdo novo foi montado e põe o foco no lugar certo.
  useEffect(() => {
    const el = dialogRef.current;
    if (!dialog || !el) return;
    if (contentRef.current) contentRef.current.scrollTop = 0;
    if (!el.open) el.showModal();
    const target = contentRef.current?.querySelector<HTMLElement>('[autofocus]') ?? closeRef.current;
    target?.focus({ preventScroll: true });
  }, [dialog, dialogKey]);

  const toast = useCallback(
    (message: string) => {
      if (dialogRef.current?.open) {
        setError({ text: message, style: 'info' });
        requestAnimationFrame(() => errorRef.current?.scrollIntoView({ block: 'nearest' }));
        return;
      }
      setNotice(message);
      clearTimeout(noticeTimer.current);
      noticeTimer.current = setTimeout(() => setNotice(''), 2250);
    },
    [],
  );

  const fail = useCallback(
    (message: string) => {
      if (!dialogRef.current?.open) return toast(message);
      setError({ text: message, style: 'error' });
      requestAnimationFrame(() => errorRef.current?.scrollIntoView({ block: 'nearest' }));
    },
    [toast],
  );

  const setFlags = useCallback((patch: Partial<BodyFlags>) => {
    setFlagsState((current) => ({ ...current, ...patch }));
  }, []);

  // Layout effect: a troca de tema precisa estar no DOM quando a transição de visualização captura.
  useLayoutEffect(() => {
    const classes = [
      flags.absolute && 'absolute',
      flags.mini && 'mini',
      flags.still && 'still',
      `bg${flags.bg}`,
    ].filter(Boolean);
    document.body.className = classes.join(' ');
  }, [flags]);

  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const value = useMemo<UiContextValue>(
    () => ({ openDialog, closeDialog, isDialogOpen, fail, toast, flags, setFlags, emit, on }),
    [openDialog, closeDialog, isDialogOpen, fail, toast, flags, setFlags, emit, on],
  );

  return (
    <UiContext.Provider value={value}>
      {children}
      <div role="status" id="notice" className={notice ? 'show' : ''}>
        {notice}
      </div>
      <dialog
        aria-labelledby="mt"
        id="modal"
        ref={dialogRef}
        className={dialog?.wide ? 'wide' : ''}
        onCancel={(e) => {
          e.preventDefault();
          closeDialog();
        }}
      >
        <div className="inner">
          <div className="row">
            <button type="button" className="iconbtn" id="close" aria-label="Fechar" ref={closeRef} onClick={closeDialog}>
              ✕
            </button>
          </div>
          <div id="content" ref={contentRef} className={dialog?.variant ?? ''}>
            {dialog && (
              <Fragment key={dialogKey}>
                <h2 id="mt">{dialog.title}</h2>
                <div className="form">{dialog.body}</div>
                <div
                  id="error"
                  role="alert"
                  ref={errorRef}
                  style={
                    error?.style === 'info'
                      ? { background: '#033452', color: 'white', borderColor: '#56acf1' }
                      : undefined
                  }
                >
                  {error?.text}
                </div>
              </Fragment>
            )}
          </div>
        </div>
        <div id="ornaments" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ornamentsHtml }} />
      </dialog>
    </UiContext.Provider>
  );
}
