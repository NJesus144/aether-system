/** Limites dos textos da revisão (B7); iguais aos do DTO da API. */
export const REVIEW_TEXT_MAX = 2000;

export const DESTINATIONS = [
  { action: 'keep', label: 'Manter pendente' },
  { action: 'tomorrow', label: 'Amanhã' },
  { action: 'date', label: 'Escolher data' },
  { action: 'undated', label: 'Sem data' },
  { action: 'cancel', label: 'Cancelar' },
] as const;

export type ReviewActionName = (typeof DESTINATIONS)[number]['action'];

/** Decisão de uma pendência enquanto o diálogo está aberto. */
export interface Choice {
  action: ReviewActionName;
  /** Id do motivo ou vazio. */
  reasonId: string;
  note: string;
  /** Data escolhida em "Escolher data". */
  date: string;
}

/** Rascunho da revisão entre os passos (volta preserva o que foi escolhido). */
export interface Draft {
  choices: Record<number, Choice>;
  rating: string;
  wentWell: string;
  hindered: string;
  changeTomorrow: string;
}

export function emptyDraft(): Draft {
  return { choices: {}, rating: '', wentWell: '', hindered: '', changeTomorrow: '' };
}

/** Guarda o rascunho entre os passos (cada passo lê ao abrir e grava ao sair). */
export interface DraftStore {
  read: () => Draft;
  write: (patch: Partial<Draft>) => void;
}

export function createDraft(): DraftStore {
  let value = emptyDraft();
  return {
    read: () => value,
    write: (patch) => {
      value = { ...value, ...patch };
    },
  };
}
