'use client';

/**
 * Galeria de sons (`fxBoard` da V8): interruptor geral, volume, quatro grupos de eventos com
 * interruptor, escolha de amostra (XP e Nível), formas de onda e botão ouvir. Marcação igual à da
 * V8 (`#soundBoard`, `.fxHead`, `.fxTabs`, `.fxRow`, `[data-listen]`, `#fxStatus`).
 */
import { useQueryClient } from '@tanstack/react-query';
import {
  startTransition,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { Player } from '@/features/player/api';
import { playerKeys } from '@/features/player/hooks';
import { useAetherUi } from '@/components/aether/ui-provider';
import { getErrorMessage } from '@/lib/errors';
import { useSaveSound, useSoundSettings } from '../hooks';
import { IDLE_MESSAGE, type SoundSettings } from '../engine';
import { SAMPLES, type Sample } from '../samples';
import { useSound } from '../sound-provider';

const GROUPS: ReadonlyArray<readonly [title: string, ids: readonly number[]]> = [
  ['Progresso', [15, 1, 3, 16, 17, 18]],
  ['Foco', [5, 6, 7, 8, 9, 10]],
  ['Marcos', [11, 12, 13, 22, 14]],
  ['Interface', [19, 20, 21]],
];
/** Eventos com duas amostras para escolher: XP (1 e 2) e Nível (3 e 4). */
const CHOICES: Record<number, readonly number[]> = { 1: [1, 2], 3: [3, 4] };
const LABELS: Record<number, string> = { 1: 'Ganho de XP', 3: 'Subir de nível' };
const SAVE_DELAY_MS = 250;

function Wave({ sample }: { sample: Sample }) {
  return (
    <svg className="fxWave" viewBox="0 0 216 48" preserveAspectRatio="none" aria-hidden="true">
      {sample.curve.map((a, i) => (
        <path key={i} d={`M${i * 2 + 1} ${24 - Math.max(1, a * 0.23)}v${Math.max(2, a * 0.46)}`} />
      ))}
    </svg>
  );
}

export function SoundBoard() {
  const { engine } = useSound();
  const ui = useAetherUi();
  const saved = useSoundSettings();
  // Mudança otimista: a tela já mostra o valor novo enquanto a API grava (e volta se ela recusar).
  const [settings, showOptimistic] = useOptimistic(
    saved,
    (current: SoundSettings, change: Partial<SoundSettings>) => ({ ...current, ...change }),
  );
  const save = useSaveSound();
  const commit = (
    change: Partial<SoundSettings>,
    payload: Parameters<typeof save.mutateAsync>[0],
  ) =>
    startTransition(async () => {
      showOptimistic(change);
      try {
        await save.mutateAsync(payload);
      } catch (error) {
        ui.fail(getErrorMessage(error));
      }
    });
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(0);
  const [volume, setVolume] = useState(settings.volume);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pendingVolume = useRef<number | null>(null);

  const state = useSyncExternalStore(
    (listener) => engine?.subscribe(listener) ?? (() => {}),
    () => engine?.getState() ?? { preview: 0, all: false, message: IDLE_MESSAGE },
    () => ({ preview: 0, all: false, message: IDLE_MESSAGE }),
  );

  // Abrir a galeria prepara a mensagem; fechar o painel interrompe a prévia.
  useEffect(() => {
    engine?.mount();
    engine?.say(IDLE_MESSAGE);
    return () => engine?.dismiss();
  }, [engine]);

  // Fechar o painel no meio do arrasto ainda grava o volume.
  const { mutate } = save;
  useEffect(
    () => () => {
      if (!saveTimer.current) return;
      clearTimeout(saveTimer.current);
      if (pendingVolume.current !== null) mutate({ volume: pendingVolume.current });
    },
    [mutate],
  );

  const persistPrefs = (prefs: { off?: readonly number[]; picks?: SoundSettings['picks'] }) => {
    const off = [...(prefs.off ?? settings.off)];
    const picks = prefs.picks ?? settings.picks;
    commit(
      { off, picks },
      {
        soundPrefs: {
          off,
          picks: { 1: picks[1] ?? 1, 3: picks[3] ?? 3 } as { 1?: 1 | 2; 3?: 3 | 4 },
        },
      },
    );
  };

  const toggleMaster = (checked: boolean) => {
    commit({ on: checked }, { soundOn: checked });
    if (!checked) engine?.stop();
    else {
      try {
        engine?.unlock();
      } catch {
        // sem Web Audio neste navegador
      }
    }
    engine?.say(
      checked
        ? 'Sons ativados. Escolha quais eventos ouvir.'
        : 'Sons desligados. Você ainda pode ouvir prévias.',
    );
  };

  const changeVolume = (value: number) => {
    setVolume(value);
    // O volume vale na hora (o cache alimenta o motor); a gravação espera o jogador parar de arrastar.
    queryClient.setQueryData<Player>(playerKeys.all, (p) => p && { ...p, volume: value });
    pendingVolume.current = value;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      save.mutate({ volume: value });
      pendingVolume.current = null;
      saveTimer.current = undefined;
    }, SAVE_DELAY_MS);
  };

  const toggleEvent = (id: number, label: string, checked: boolean) => {
    const off = settings.off.filter((i) => i !== id);
    if (!checked) {
      off.push(id);
      engine?.silence(id);
    }
    persistPrefs({ off });
    engine?.say(
      `${label} · ${checked ? 'ativado' : 'desativado'}${settings.on ? '' : '. O som geral está desligado.'}`,
    );
  };

  const choose = (id: number, sample: number) => {
    persistPrefs({ picks: { ...settings.picks, [id]: sample } });
    void engine?.listen(sample);
  };

  const [, ids] = GROUPS[tab];
  return (
    <div id="soundBoard">
      <div className="fxHead">
        <label className="fxMaster">
          Sons do sistema{' '}
          <span className="fxSwitch">
            <input
              type="checkbox"
              id="fxMaster"
              checked={settings.on}
              onChange={(e) => toggleMaster(e.target.checked)}
            />
            <span></span>
          </span>
        </label>
        <label className="fxVolume">
          Volume
          <input
            type="range"
            id="fxVolume"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => changeVolume(Number(e.target.value))}
          />
          <output id="fxValue">{volume}%</output>
        </label>
      </div>
      <small id="fxStatus" role="status">
        {state.message}
      </small>
      <div className="fxTabs">
        {GROUPS.map(([name], i) => (
          <button
            type="button"
            key={name}
            data-fxtab={i}
            aria-pressed={i === tab}
            onClick={() => {
              engine?.stop();
              setTab(i);
              engine?.say('Ouça os efeitos e escolha quais usar.');
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div id="fxRows">
        <section className="fxGroup">
          <h3>{GROUPS[tab][0]}</h3>
          {ids.map((id) => {
            const sample = SAMPLES[id - 1];
            const alternatives = CHOICES[id];
            const label = LABELS[id] ?? sample.name;
            const off = settings.off.includes(id);
            const pick = settings.picks[id] ?? id;
            return (
              <div className="fxRow" key={id}>
                <div className="fxRowTitle">
                  <b>{label}</b>{' '}
                  <label className="fxSwitch" title={`Ativar ou desativar ${label}`}>
                    <input
                      type="checkbox"
                      aria-label={label}
                      data-fxcheck={id}
                      checked={!off}
                      onChange={(e) => toggleEvent(id, label, e.target.checked)}
                    />
                    <span></span>
                  </label>
                </div>
                <div className="fxTakes">
                  {(alternatives ?? [id]).map((takeId) => {
                    const take = SAMPLES[takeId - 1];
                    const active = state.preview === takeId;
                    return (
                      <div className="fxTake" key={takeId}>
                        {alternatives && (
                          <label className="fxPick">
                            <input
                              type="radio"
                              name={`pick${id}`}
                              value={takeId}
                              data-fxpick={id}
                              checked={pick === takeId}
                              onChange={() => choose(id, takeId)}
                            />
                            {take.name.split(' · ')[1]}
                          </label>
                        )}
                        <button
                          type="button"
                          data-listen={takeId}
                          className={active ? 'playing' : undefined}
                          aria-label={`${active ? 'Parar' : 'Ouvir'} ${take.name}`}
                          aria-pressed={active}
                          title={take.desc}
                          onClick={() => void engine?.listen(takeId)}
                        >
                          <i></i>
                          <Wave sample={take} />
                          <span>{String(take.duration).replace('.', ',')} s</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      </div>
      <small className="fxNote">As alterações são salvas automaticamente.</small>
    </div>
  );
}
