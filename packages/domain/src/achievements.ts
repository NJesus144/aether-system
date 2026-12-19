import { ACHIEVEMENTS, SECRET_GROUP, group, isPermanent } from './catalog.js';
import type { AchievementFact, LedgerCounts, LedgerStats } from './ledger.js';
import { NEEDS } from './tables.js';

export type RequirementKind = keyof LedgerCounts | 'secret';

export interface Requirement {
  kind: RequirementKind;
  /** Valor exigido. */
  need: number;
  /** Valor atual. */
  value: number;
}

export type AchievementStats = Pick<LedgerStats, 'counts' | 'secrets'>;

/** Contador de cada um dos cinco caminhos (mesma posição de `GROUPS`). */
const PATH_KINDS: (keyof LedgerCounts)[] = [
  'quests',
  'focusSeconds',
  'consistentWeeks',
  'deliveries',
  'fullDays',
];

const MONARCH_WITHOUT_CROWN = 34;
const FIRST_SECRET = 29;

/** Requisitos da conquista `i`, com o valor atual (porte de `getRequirements`; uma barra por requisito nos feitos). */
export function requirements(i: number, stats: AchievementStats): Requirement[] {
  const j = group(i);
  let list: [RequirementKind, number][];
  if (j < SECRET_GROUP) list = [[PATH_KINDS[j], NEEDS[i]]];
  else if (j === SECRET_GROUP) list = [['secret', 1]];
  else if (i === MONARCH_WITHOUT_CROWN)
    list = [
      ['focusSeconds', 900000],
      ['quests', 500],
      ['deliveries', 15],
      ['consistentWeeks', 12],
    ];
  else
    list = [
      ['focusSeconds', 3600000],
      ['quests', 1000],
      ['deliveries', 50],
      ['consistentWeeks', 52],
      ['fullDays', 100],
    ];
  return list.map(([kind, need]) => ({
    kind,
    need,
    value: kind === 'secret' ? Number(stats.secrets[i - FIRST_SECRET]) : stats.counts[kind],
  }));
}

/** Progresso de 0 a 1: o menor entre os requisitos. */
export function ratio(i: number, stats: AchievementStats): number {
  return Math.min(1, ...requirements(i, stats).map((r) => r.value / r.need));
}

/** As `n` conquistas públicas não obtidas mais próximas, por percentual (sem as secretas). */
export function nextAchievements(stats: AchievementStats, won: readonly number[], n = 3): number[] {
  const owned = new Set(won);
  return ACHIEVEMENTS.map((_, i) => i)
    .filter((i) => !owned.has(i) && group(i) !== SECRET_GROUP)
    .sort((a, b) => ratio(b, stats) - ratio(a, stats))
    .slice(0, n);
}

export interface Reconciliation {
  /** Conquistas a desbloquear (requisito atingido, ainda não obtidas). */
  unlock: number[];
  /** Conquistas a revogar (obtidas, não permanentes, requisito deixou de valer). */
  revoke: number[];
  /** Conquistas obtidas depois de aplicar `unlock` (com `today`) e `revoke`, prontas para o ledger. */
  achievements: AchievementFact[];
}

/**
 * Decisão D4: conquistas valem enquanto a condição for verdadeira, exceto as do Caminho do Cultivo.
 *
 * Uma passada basta: o XP das conquistas não entra em nenhum requisito (contadores e segredos),
 * então recalcular o ledger depois de aplicar o resultado não muda `unlock` nem `revoke`.
 */
export function reconcileAchievements(
  stats: AchievementStats,
  won: readonly AchievementFact[],
  today: string,
): Reconciliation {
  const owned = new Set(won.map((a) => a.index));
  const unlock: number[] = [];
  const revoke: number[] = [];
  ACHIEVEMENTS.forEach((_, i) => {
    const reached = ratio(i, stats) >= 1;
    if (!owned.has(i) && reached) unlock.push(i);
    else if (owned.has(i) && !reached && !isPermanent(i)) revoke.push(i);
  });
  const revoked = new Set(revoke);
  return {
    unlock,
    revoke,
    achievements: [
      ...won.filter((a) => !revoked.has(a.index)),
      ...unlock.map((index) => ({ index, day: today })),
    ],
  };
}
