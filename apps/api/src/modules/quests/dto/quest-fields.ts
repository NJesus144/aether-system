/** Valores aceitos em `attribute`: automático, um atributo ou "Sem atributo". */
export const QUEST_ATTRIBUTES = ['auto', 'STR', 'INT', 'FE', 'none'] as const;
export type QuestAttribute = (typeof QUEST_ATTRIBUTES)[number];

export const QUEST_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
