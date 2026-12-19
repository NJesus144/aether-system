import type { LedgerFacts, QuestFact } from './ledger.js';

/** Fatos vazios para os testes. */
export function facts(partial: Partial<LedgerFacts> = {}): LedgerFacts {
  return {
    quests: [],
    sessions: [],
    dayPlans: [],
    reviews: [],
    goals: [],
    achievements: [],
    ...partial,
  };
}

/** Quest pendente, sem estimativa, sem categoria, tipo "Outros". */
export function quest(partial: Partial<QuestFact> & Pick<QuestFact, 'id'>): QuestFact {
  return {
    day: null,
    doneOn: null,
    cancelled: false,
    removed: false,
    priority: false,
    delivery: false,
    base: null,
    estimateMin: null,
    category: null,
    typeIndex: 5,
    moves: [],
    ...partial,
  };
}
