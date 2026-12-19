'use client';

/**
 * Cronômetro de foco no layout: o relógio sobrevive à troca de tela. Aqui ficam as ações da V8
 * (`startRun`, `pauseRun`, `endRun`, `selectTask`, `pickTask`, `modes`, `runMenu`), o fim do ciclo,
 * os checkpoints (a cada 10 s e ao ocultar/fechar a aba: B17), a virada do dia (D7), a recuperação
 * depois das boas-vindas e o modo reduzido (Esc sai dele).
 *
 * Os dados vêm só do TanStack Query (`useFocusState`); os diálogos são desenhados fora deste
 * provider (no `#modal`), então recebem as ações prontas por props.
 */
import { focusLimit, type FocusPrefs } from '@aether/domain';
import { useQueryClient } from '@tanstack/react-query';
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
import { useSound } from '@/features/sound/sound-provider';
import { usePlayer } from '@/features/player/hooks';
import type { Quest } from '@/features/quests/api';
import { useQuestActions } from '@/features/quests/components/quest-dialogs';
import { questKeys, useQuests } from '@/features/quests/hooks';
import { openSettings } from '@/features/settings/components/settings-dialog';
import { ApiError, getErrorMessage } from '@/lib/errors';
import {
  focusApi,
  type ActiveRun,
  type FinishedRun,
  type FocusSession,
  type FocusState,
} from '../api';
import {
  useCheckpoint,
  useDiscardRun,
  useExtendRun,
  useFinishRun,
  useFocusState,
  usePauseRun,
  useResumeRun,
  useStartRun,
  useSwitchRun,
} from '../hooks';
import { elapsedOf, questName } from '../format';
import {
  AdjustBody,
  ConfirmSwitchBody,
  ModesBody,
  PickerBody,
  RecoveredBody,
  ResultBody,
  RunMenuBody,
} from './focus-dialogs';
import { ManualBody, type ManualOptions } from './manual-dialog';
import { SessionDetailBody } from './sessions';

const CHECKPOINT_MS = 10_000;

/** Quest mínima que o foco precisa (da lista do dia ou dos detalhes). */
export type FocusQuest = Pick<Quest, 'id' | 'title'>;

export interface FocusActions {
  /** Ícone de foco da linha ou escolha no seletor: inicia, troca (com confirmação) ou abre o modo reduzido. */
  selectTask: (quest: FocusQuest, start?: boolean) => void;
  start: (questId: number, isBreak?: boolean) => Promise<boolean>;
  togglePause: () => Promise<void>;
  /** Encerra. Devolve `false` se nada foi feito e o fim automático deve tentar de novo. */
  end: (auto?: boolean) => Promise<boolean>;
  openPicker: () => void;
  openModes: () => void;
  openRunMenu: () => void;
  openManual: (options?: ManualOptions) => void;
  openSession: (session: FocusSession) => void;
  openQuest: (id: number) => void;
  setCompact: (compact: boolean) => void;
  /** Resultado da sessão encerrada (espera o diálogo aberto fechar). */
  showResult: (finished: FinishedRun) => void;
  /** Chamado quando o aviso de boas-vindas fecha (sem primeiro acesso pendente). */
  afterWelcome: () => void;
}

interface FocusContextValue {
  actions: FocusActions;
  state: FocusState | undefined;
  run: ActiveRun | null;
  /** Diferença entre o relógio do servidor e o do navegador (ms). */
  skew: number;
  compact: boolean;
  /** Quest escolhida no painel quando não há sessão. */
  selectedId: number | null;
  /** Modo exibido: o da sessão, ou o padrão. */
  mode: number;
  prefs: FocusPrefs;
  today: string | undefined;
}

const FocusContext = createContext<FocusContextValue | null>(null);

export function useFocus(): FocusContextValue {
  const value = useContext(FocusContext);
  if (!value) throw new Error('useFocus precisa do FocusProvider');
  return value;
}

const DEFAULT_PREFS: FocusPrefs = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 20,
  longBreakEvery: 4,
};

/** Limite do foco no modo exibido (sem sessão). */
export function idleLimit(mode: number, prefs: FocusPrefs): number {
  return focusLimit(mode, prefs);
}

export function FocusProvider({ children }: { children: ReactNode }) {
  const ui = useAetherUi();
  const { play } = useSound();
  const queryClient = useQueryClient();
  const player = usePlayer();
  const today = player.data?.today;
  const todayQuests = useQuests(today);
  const query = useFocusState();
  // Os detalhes da quest abrem o tempo manual e os registros pelo foco (ligação tardia).
  const focusRef = useRef<FocusActions | null>(null);
  const questActions = useQuestActions({
    focus: {
      openManual: (options) => focusRef.current?.openManual(options),
      openSession: (session) => focusRef.current?.openSession(session),
    },
  });
  const { mutateAsync: startRun } = useStartRun();
  const { mutateAsync: pauseRun } = usePauseRun();
  const { mutateAsync: resumeRun } = useResumeRun();
  const { mutateAsync: extendRun } = useExtendRun();
  const { mutateAsync: switchRun } = useSwitchRun();
  const { mutateAsync: finishRun } = useFinishRun();
  const { mutateAsync: discardRun } = useDiscardRun();
  const checkpoint = useCheckpoint();
  const [compact, setCompactState] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const state = query.data;
  const run = state?.run ?? null;
  const skew = state ? Date.parse(state.serverTime) - query.dataUpdatedAt : 0;
  const prefs: FocusPrefs = player.data
    ? {
        focusMin: player.data.focusMin,
        shortBreakMin: player.data.shortBreakMin,
        longBreakMin: player.data.longBreakMin,
        longBreakEvery: player.data.longBreakEvery,
      }
    : DEFAULT_PREFS;
  const mode = run ? run.mode : (player.data?.focusMode ?? state?.mode ?? 0);

  // Valores lidos pelas ações (que vivem em diálogos abertos antes da última renderização).
  const quests = todayQuests.data ?? [];
  const latest = useRef({ run, mode, today, prefs, skew, quests, questActions });
  useEffect(() => {
    latest.current = { run, mode, today, prefs, skew, quests, questActions };
  });

  const fail = useCallback((error: unknown) => ui.fail(getErrorMessage(error)), [ui]);

  /** Abre um diálogo de evento só quando nenhum outro está aberto (a fila da V8). */
  const whenFree = useCallback(
    (open: () => void) => {
      const attempt = () => {
        if (!ui.isDialogOpen()) return open();
        const off = ui.on('dialog-close', () => {
          off();
          setTimeout(attempt, 0);
        });
      };
      attempt();
    },
    [ui],
  );

  const welcomeDone = useRef(false);
  // Um pedido do cronômetro por vez (clique duplo, fim do ciclo junto com um clique).
  const busy = useRef(false);
  // Até a recuperação do boot terminar, nem o fim do ciclo nem os checkpoints correm: contariam o
  // tempo fora do app (regra 10, B8).
  const recovering = useRef(true);
  const showRecovery = useRef<(() => void) | null>(null);

  const setCompact = useCallback(
    (value: boolean) => {
      setCompactState(value);
      ui.setFlags({ mini: value });
    },
    [ui],
  );

  const actions = useMemo<FocusActions>(() => {
    const questTitle = (id: number) =>
      latest.current.quests.find((q) => q.id === id)?.title ??
      (latest.current.run?.questId === id ? latest.current.run.questTitle : null);

    const showResult = (finished: FinishedRun) => {
      if (finished.isBreak) {
        ui.toast('Intervalo encerrado');
        return;
      }
      if (finished.questTitle === null) return;
      whenFree(() =>
        ui.openDialog({
          title: finished.completed ? 'Tempo concluído' : 'Sessão encerrada',
          body: (
            <ResultBody
              finished={finished}
              onContinue={ui.closeDialog}
              onBreak={() => {
                ui.closeDialog();
                void api.start(finished.questId, true);
              }}
              onComplete={() => void completeQuest(finished.questId)}
            />
          ),
        }),
      );
    };

    const completeQuest = async (id: number) => {
      const quest = latest.current.quests.find((q) => q.id === id);
      if (quest) return latest.current.questActions.toggleDone(quest);
      latest.current.questActions.openDetail(id);
    };

    const openAdjust = () =>
      ui.openDialog({
        title: 'Ajuste de tempo',
        body: (
          <AdjustBody onFix={() => api.openManual({ recovery: true })} onBack={ui.closeDialog} />
        ),
      });

    /** Roda a operação se nenhuma outra do cronômetro estiver em curso; senão, ignora. */
    const exclusive = async (operation: () => Promise<void>): Promise<boolean> => {
      if (busy.current) return false;
      busy.current = true;
      try {
        await operation();
        return true;
      } finally {
        busy.current = false;
      }
    };

    const startNow = async (questId: number, isBreak: boolean) => {
      try {
        await startRun({ questId, mode: latest.current.mode, isBreak });
        setSelectedId(questId);
        if (!isBreak) play('start');
        return true;
      } catch (error) {
        fail(error);
        return false;
      }
    };

    const api: FocusActions = {
      start: async (questId, isBreak = false) => {
        let started = false;
        await exclusive(async () => {
          started = await startNow(questId, isBreak);
        });
        return started;
      },

      togglePause: async () => {
        const current = latest.current.run;
        if (!current) return;
        await exclusive(async () => {
          try {
            if (current.resumedAt) await pauseRun(false);
            else await resumeRun(undefined);
            play(current.resumedAt ? 'pause' : 'resume');
          } catch (error) {
            fail(error);
          }
        });
      },

      end: async (auto = false) => {
        if (!latest.current.run) return true;
        let done = true;
        const ran = await exclusive(async () => {
          try {
            const result = await finishRun(auto);
            setCompact(false);
            // Como na V8: o fim automático toca "tempo concluído"; encerrar à mão, o som de pausa.
            play(auto ? 'end' : 'pause');
            if (result.finished) showResult(result.finished);
          } catch (error) {
            // O limite ainda não chegou no relógio do servidor: o fim automático tenta de novo.
            if (auto && error instanceof ApiError && error.code === 'FOCUS_RUN_NOT_DUE') {
              done = false;
            } else if (error instanceof ApiError && error.code === 'FOCUS_NO_FREE_SLOT') {
              openAdjust();
            } else fail(error);
          }
        });
        return ran && done;
      },

      selectTask: (quest, start = false) => {
        const current = latest.current.run;
        if (current && current.questId === quest.id && !current.isBreak) {
          ui.closeDialog();
          setCompact(true);
          return;
        }
        const swap = async () => {
          if (current) {
            await exclusive(async () => {
              try {
                await switchRun(quest.id);
                setSelectedId(quest.id);
                ui.closeDialog();
              } catch (error) {
                if (error instanceof ApiError && error.code === 'FOCUS_NO_FREE_SLOT') openAdjust();
                else fail(error);
              }
            });
            return;
          }
          setCompact(false);
          setSelectedId(quest.id);
          if (!start) return ui.closeDialog();
          if (await api.start(quest.id)) ui.closeDialog();
        };
        if (current) {
          ui.openDialog({
            title: 'Trocar de quest',
            body: (
              <ConfirmSwitchBody
                title={quest.title}
                onSwap={() => void swap()}
                onBack={ui.closeDialog}
              />
            ),
          });
          return;
        }
        void swap();
      },

      openPicker: () => {
        const { today: day } = latest.current;
        ui.openDialog({
          title: 'Escolher quest',
          body: (
            <PickerBody
              day={day}
              onPick={(quest) => api.selectTask(quest)}
              onCreate={() => latest.current.questActions.openEditor(undefined, day)}
            />
          ),
        });
      },

      openModes: () =>
        ui.openDialog({
          title: 'Modo de foco',
          body: (
            <ModesBody
              prefs={latest.current.prefs}
              onChoose={() => ui.closeDialog()}
              onCustomize={() => openSettings(ui, 0, { openSession: api.openSession })}
            />
          ),
        }),

      openRunMenu: () => {
        const current = latest.current.run;
        if (!current) return;
        ui.openDialog({
          title: 'Sessão atual',
          body: (
            <RunMenuBody
              title={questName(questTitle(current.questId))}
              hasLimit={current.limitSec > 0}
              isBreak={current.isBreak}
              onExtend={() =>
                void exclusive(async () => {
                  try {
                    await extendRun(undefined);
                    ui.closeDialog();
                  } catch (error) {
                    fail(error);
                  }
                })
              }
              onSwitch={api.openPicker}
              onBreakNow={() =>
                void exclusive(async () => {
                  const questId = current.questId;
                  try {
                    await finishRun(false);
                  } catch (error) {
                    if (error instanceof ApiError && error.code === 'FOCUS_NO_FREE_SLOT')
                      openAdjust();
                    else fail(error);
                    return;
                  }
                  ui.closeDialog();
                  await startNow(questId, true);
                })
              }
              onDiscard={() =>
                void exclusive(async () => {
                  try {
                    await discardRun();
                    setCompact(false);
                    ui.closeDialog();
                    ui.toast('Sessão descartada');
                  } catch (error) {
                    fail(error);
                  }
                })
              }
            />
          ),
        });
      },

      openManual: (options = {}) => {
        const current = latest.current.run;
        const recovery = options.recovery && current ? current : null;
        const elapsed = recovery
          ? elapsedOf(recovery, Date.now() + latest.current.skew) - recovery.offsetSec
          : 0;
        ui.openDialog({
          title: 'Registrar tempo',
          body: (
            <ManualBody
              {...options}
              questId={options.questId ?? recovery?.questId}
              recovery={recovery ? { day: recovery.day, seconds: elapsed } : undefined}
              onCreateQuest={() =>
                latest.current.questActions.openEditor(undefined, latest.current.today)
              }
            />
          ),
        });
      },

      openSession: (session) =>
        ui.openDialog({
          title: 'Registro de foco',
          body: (
            <SessionDetailBody
              session={session}
              onFix={() => api.openManual({ questId: session.questId ?? undefined, session })}
            />
          ),
        }),

      openQuest: (id) => latest.current.questActions.openDetail(id),

      setCompact,

      showResult,

      afterWelcome: () => {
        welcomeDone.current = true;
        showRecovery.current?.();
      },
    };
    return api;
  }, [
    ui,
    play,
    fail,
    whenFree,
    setCompact,
    startRun,
    pauseRun,
    resumeRun,
    extendRun,
    switchRun,
    finishRun,
    discardRun,
  ]);

  useEffect(() => {
    focusRef.current = actions;
  }, [actions]);

  // --- recuperação depois das boas-vindas (regra 10, B8) ---
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current || !query.isSuccess) return;
    booted.current = true;
    const initial = query.data.run;
    if (!initial?.resumedAt) recovering.current = false;
    if (!initial) return;
    const openRecovered = (recovered: FocusState) => {
      // B8: o tempo já tinha atingido o limite: a sessão foi registrada como concluída.
      if (recovered.finished) return actions.showResult(recovered.finished);
      const current = recovered.run;
      if (!current) return;
      ui.openDialog({
        title: 'Sessão recuperada',
        body: (
          <RecoveredBody
            title={questName(current.questTitle)}
            seconds={current.elapsedSec}
            canResume={current.day === latest.current.today}
            isBreak={current.isBreak}
            onResume={async () => {
              if (busy.current) return;
              busy.current = true;
              try {
                await resumeRun(undefined);
                ui.closeDialog();
              } catch (error) {
                fail(error);
              } finally {
                busy.current = false;
              }
            }}
            onEnd={() => {
              ui.closeDialog();
              void actions.end();
            }}
            onFix={() => actions.openManual({ recovery: true })}
          />
        ),
      });
    };
    const ready = (recovered: FocusState) => {
      let shown = false;
      showRecovery.current = () => {
        if (shown || !welcomeDone.current) return;
        shown = true;
        if (recovered.finished) openRecovered(recovered);
        else whenFree(() => openRecovered(recovered));
      };
      showRecovery.current();
    };
    if (initial.resumedAt) {
      // Volta pausada, contando só até o último checkpoint confirmado.
      busy.current = true;
      pauseRun(true)
        .then(ready, (error) => ui.toast(getErrorMessage(error)))
        .finally(() => {
          busy.current = false;
          recovering.current = false;
        });
    } else {
      ready(query.data);
    }
  }, [query.isSuccess, query.data, actions, fail, pauseRun, resumeRun, ui, whenFree]);

  // --- fim do ciclo: o relógio atingiu o limite ---
  const ending = useRef<string | null>(null);
  useEffect(() => {
    if (!run?.resumedAt || !run.limitSec) return;
    const key = `${run.startedAt}|${run.questId}|${run.limitSec}`;
    const timer = setInterval(() => {
      if (ending.current === key || recovering.current) return;
      const now = Date.now() + latest.current.skew;
      if (elapsedOf(run, now) >= run.limitSec) {
        ending.current = key;
        // Outro pedido em curso ou limite ainda não chegou no servidor: tenta de novo.
        void actions.end(true).then((done) => {
          if (!done && ending.current === key) ending.current = null;
        });
      }
    }, 250);
    return () => clearInterval(timer);
  }, [run, actions]);

  // --- checkpoints: a cada 10 s com o relógio contando, e ao ocultar ou fechar a aba (B17) ---
  const running = !!run?.resumedAt;
  const { mutate: saveCheckpoint } = checkpoint;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      if (!recovering.current) saveCheckpoint();
    }, CHECKPOINT_MS);
    const onHide = () => {
      if (document.visibilityState === 'hidden' && !recovering.current) focusApi.beacon();
    };
    const onPageHide = () => {
      if (!recovering.current) focusApi.beacon();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [running, saveCheckpoint]);

  // --- D7: a sessão mudou de dia (dividida no servidor): a tela passa a mostrar o novo dia ---
  const runDay = run?.day;
  const lastDay = useRef(runDay);
  useEffect(() => {
    if (runDay && lastDay.current && runDay !== lastDay.current) {
      void queryClient.invalidateQueries({ queryKey: ['player'] });
      void queryClient.invalidateQueries({ queryKey: questKeys.all });
    }
    lastDay.current = runDay;
  }, [runDay, queryClient]);

  // --- modo reduzido: Esc sai; trocar de tela também ---
  useEffect(() => {
    if (!compact) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || ui.isDialogOpen()) return;
      setCompact(false);
    };
    document.addEventListener('keydown', onKey);
    const off = ui.on('navigate', () => setCompact(false));
    return () => {
      document.removeEventListener('keydown', onKey);
      off();
    };
  }, [compact, setCompact, ui]);

  const value: FocusContextValue = {
    actions,
    state,
    run,
    skew,
    compact,
    selectedId,
    mode,
    prefs,
    today,
  };
  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
}
