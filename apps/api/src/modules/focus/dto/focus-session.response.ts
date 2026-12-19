export class FocusSessionResponse {
  id: number;
  /** Nulo se a quest não existe mais (a tela mostra "Quest removida"). */
  questId: number | null;
  questTitle: string | null;
  day: string;
  startedAt: Date;
  endedAt: Date;
  /** Início e fim no fuso do jogador (`HH:MM`). */
  startTime: string;
  endTime: string;
  plannedSec: number;
  effectiveSec: number;
  pausedSec: number;
  pauses: number;
  manual: boolean;
  interrupted: boolean;
  note: string;
  categoryId: number | null;
  typeId: number | null;
}
