'use client';

/**
 * Dá o motor de som ao app. Fica acima do `AetherUiProvider` porque os diálogos (a galeria de
 * Sons, as abas) são renderizados dentro dele e também precisam do motor.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  EVENT_ID,
  SoundEngine,
  type AudioContextLike,
  type EngineDeps,
  type SoundEvent,
} from './engine';
import { useSoundSettings } from './hooks';

interface SoundContextValue {
  /** Pede o som de um evento do app (respeita o interruptor geral, o volume e o evento). */
  play: (event: SoundEvent) => void;
  engine: SoundEngine | null;
}

const SoundContext = createContext<SoundContextValue>({ play: () => {}, engine: null });

export function useSound(): SoundContextValue {
  return useContext(SoundContext);
}

function browserDeps(): EngineDeps {
  return {
    createContext: () => {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      return new Ctor() as unknown as AudioContextLike;
    },
    fetchSample: async (file) => {
      const response = await fetch(`/sons/${file}`);
      if (!response.ok) throw new Error('Som indisponível');
      return response.arrayBuffer();
    },
    hasUserActivation: () => !navigator.userActivation || navigator.userActivation.hasBeenActive,
  };
}

export function SoundProvider({ children }: { children: ReactNode }) {
  const [engine] = useState(() => new SoundEngine(browserDeps()));
  const settings = useSoundSettings();

  useEffect(() => {
    engine.configure(settings);
  }, [engine, settings]);

  // O navegador só libera o áudio depois de um toque: prepara o contexto no primeiro clique.
  useEffect(() => {
    const unlock = () => {
      if (settings.on) {
        try {
          engine.unlock();
        } catch {
          // sem Web Audio neste navegador
        }
      }
    };
    document.addEventListener('pointerdown', unlock);
    return () => document.removeEventListener('pointerdown', unlock);
  }, [engine, settings.on]);

  useEffect(() => () => engine.dispose(), [engine]);

  const play = useCallback((event: SoundEvent) => engine.event(EVENT_ID[event]), [engine]);
  const value = useMemo(() => ({ play, engine }), [play, engine]);
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}
