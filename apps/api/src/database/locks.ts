/**
 * Chaves das travas de transação do Postgres (`pg_advisory_xact_lock`), num lugar só para não
 * colidirem. Cada trava solta no commit ou no rollback da transação que a pegou.
 */
export const LOCKS = {
  /** Operações do cronômetro (sessão de foco em curso). */
  run: 4_041,
  /** Classe da trava por dia da revisão (`pg_advisory_xact_lock(classe, hash do dia)`). */
  reviewDay: 5_050,
  /** Reconciliação do progresso (conquistas, nível e Rank). */
  progress: 7_070,
} as const;
