export class ActiveRunResponse {
  questId: number;
  /** Nulo se a quest não existe mais (a tela mostra "Quest removida"). */
  questTitle: string | null;
  /** Dia da parte atual da sessão. */
  day: string;
  mode: number;
  isBreak: boolean;
  /** 0 = sem limite. */
  limitSec: number;
  startedAt: Date;
  /** Nulo = pausada. */
  resumedAt: Date | null;
  spentMs: number;
  pausedMs: number;
  pauses: number;
  pausedAt: Date | null;
  /** Tempo já gravado em partes anteriores (troca de quest, virada do dia). */
  offsetSec: number;
  checkpointAt: Date;
  /** Tempo contado até `serverTime`, em segundos (com as partes anteriores). */
  elapsedSec: number;
}

/** Sessão que acabou de ser encerrada (para o diálogo de resultado). */
export class FinishedRunResponse {
  questId: number;
  questTitle: string | null;
  isBreak: boolean;
  /** Tempo salvo nesta parte, em segundos. */
  effectiveSec: number;
  /** Encerrada pelo relógio, no limite (não interrompida). */
  completed: boolean;
}

export class FocusStateResponse {
  run: ActiveRunResponse | null;
  /** Ciclos completos desde a última pausa longa (hoje). */
  cycle: number;
  /** Modo padrão (o último escolhido). */
  mode: number;
  serverTime: Date;
  /** Preenchido quando a operação encerrou a sessão. */
  finished: FinishedRunResponse | null;
}
