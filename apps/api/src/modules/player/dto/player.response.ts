import { SoundPrefsDto } from './sound-prefs.dto.js';

export class PlayerResponse {
  name: string;
  onboarded: boolean;
  /** Dia em que o jogador começou (`YYYY-MM-DD`). */
  since: string;
  lastDay: string | null;
  highestLevel: number;
  highestRank: number;
  equippedTitle: number | null;
  frame: number;
  nameEffect: boolean;
  focusMode: number;
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  longBreakEvery: number;
  /** Tempo disponível por dia, em minutos (0 = não informado). */
  availableMin: number;
  dailyGoalMin: number;
  /** Dias de descanso (0 = domingo). */
  restDays: number[];
  weekStart: number;
  soundOn: boolean;
  volume: number;
  soundPrefs: SoundPrefsDto;
  reducedMotion: boolean;
  background: number;
  /** Dia atual no fuso do app (`YYYY-MM-DD`). */
  today: string;
}
