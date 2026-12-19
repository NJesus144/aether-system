/** Valores aceitos em `attribute`: automático, um atributo ou "Sem atributo". */
export const QUEST_ATTRIBUTES = ['auto', 'STR', 'INT', 'FE', 'none'] as const;
export type QuestAttribute = (typeof QUEST_ATTRIBUTES)[number];

export const QUEST_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Máximo de prioridades por dia. */
export const MAX_PRIORITIES = 3;

export const RECURRENCE_FREQUENCIES = ['daily', 'workdays', 'weekly', 'days'] as const;
export type RecurrenceFrequency = (typeof RECURRENCE_FREQUENCIES)[number];

/** Escopo da edição de uma ocorrência: só esta ou esta e as futuras. */
export const EDIT_SCOPES = ['single', 'future'] as const;
export type EditScope = (typeof EDIT_SCOPES)[number];
