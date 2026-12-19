import { ledger, reconcileAchievements, type LedgerStats } from '@aether/domain';
import { Injectable, Logger } from '@nestjs/common';
import { ClockService } from '../../../common/clock/clock.service.js';
import { TransactionService } from '../../../database/transaction.service.js';
import { PlayerService, type PlayerProgressPatch } from '../../player/player.service.js';
import {
  NAME_EFFECT_ACHIEVEMENT,
  isSecret,
  prizeOf,
  type ProgressEventPayload,
} from '../achievement.mapper.js';
import { ProgressFactsService } from '../progress-facts.service.js';
import {
  ProgressRepository,
  type AchievementRow,
  type ProgressEventDraft,
} from '../progress.repository.js';

export interface SyncOutcome {
  /** Ledger depois de aplicar desbloqueios e revogações. */
  stats: LedgerStats;
  /** Conquistas obtidas depois da reconciliação. */
  achievements: AchievementRow[];
}

const payload = (p: ProgressEventPayload) => ({ ...p });

/**
 * Regra 1: monta os fatos, roda o `ledger`, aplica `reconcileAchievements` (D4) gravando e
 * apagando conquistas, recalcula o `ledger` e grava os eventos novos (D5). Idempotente: sem fatos
 * novos, não grava nada.
 *
 * Tudo numa transação com trava: chamadas ao mesmo tempo rodam uma depois da outra, e a segunda
 * lê o que a primeira gravou (não desbloqueia, não revoga nem registra duas vezes).
 */
@Injectable()
export class SyncProgressUseCase {
  private readonly logger = new Logger(SyncProgressUseCase.name);

  constructor(
    private readonly transactions: TransactionService,
    private readonly facts: ProgressFactsService,
    private readonly progress: ProgressRepository,
    private readonly player: PlayerService,
    private readonly clock: ClockService,
  ) {}

  execute(): Promise<SyncOutcome> {
    return this.transactions.run(async (tx) => {
      await this.progress.lock(tx);
      const loaded = await this.facts.load(tx);
      const { facts, options, player } = loaded;
      const today = options.today;

      const before = ledger(facts, options);
      const plan = reconcileAchievements(before, facts.achievements, today);
      const after = ledger({ ...facts, achievements: plan.achievements }, options);

      const events: ProgressEventDraft[] = [];
      const add = (kind: ProgressEventDraft['kind'], p: ProgressEventPayload) =>
        events.push({ kind, payload: payload(p), day: today });
      const patch: PlayerProgressPatch = {};

      // D4: revogação. Some o XP; título, moldura e efeito liberados por ela são desequipados.
      const revoked = new Set(plan.revoke);
      for (const index of plan.revoke) add('revoked', { index, xp: prizeOf(index) });
      if (player.equippedTitle !== null && revoked.has(player.equippedTitle)) {
        patch.equippedTitle = null;
        add('title', { index: player.equippedTitle, equipped: false });
      }
      if (player.frame !== 0 && revoked.has(player.frame)) patch.frame = 0;
      if (player.nameEffect && revoked.has(NAME_EFFECT_ACHIEVEMENT)) patch.nameEffect = false;

      // D5: nível sempre do XP real.
      if (after.level !== player.syncedLevel) {
        add(after.level > player.syncedLevel ? 'level_up' : 'level_down', {
          level: after.level,
          fromLevel: player.syncedLevel,
          xp: after.totalXp,
        });
        patch.syncedLevel = after.level;
      }
      if (after.level > player.highestLevel) patch.highestLevel = after.level;

      // Regra 5: na fila, conquistas antes dos segredos e a promoção por último.
      const unlocked = [
        ...plan.unlock.filter((i) => !isSecret(i)),
        ...plan.unlock.filter((i) => isSecret(i)),
      ];
      for (const index of unlocked) {
        add(isSecret(index) ? 'secret' : 'achievement', {
          index,
          xp: prizeOf(index),
          unlockedOn: today,
        });
      }

      // D5: promoção (com diálogo) só acima do maior Rank já alcançado.
      if (after.rank !== player.syncedRank) {
        const up = after.rank > player.syncedRank;
        add(up ? 'rank_up' : 'rank_down', {
          rank: after.rank,
          fromRank: player.syncedRank,
          promotion: up && after.rank > player.highestRank,
          xp: after.totalXp,
        });
        patch.syncedRank = after.rank;
      }
      if (after.rank > player.highestRank) patch.highestRank = after.rank;

      if (plan.revoke.length) await this.progress.deleteAchievements(plan.revoke, tx);
      if (plan.unlock.length) {
        const unlockedAt = this.clock.now();
        await this.progress.createAchievements(
          plan.unlock.map((index) => ({ index, unlockedOn: today, unlockedAt })),
          tx,
        );
      }
      if (Object.keys(patch).length) await this.player.saveProgress(patch, tx);
      if (events.length) {
        await this.progress.createEvents(events, tx);
        this.logger.log('Progress reconciled', {
          unlocked: plan.unlock,
          revoked: plan.revoke,
          level: after.level,
          rank: after.rank,
        });
      }

      const achievements =
        plan.revoke.length || plan.unlock.length
          ? await this.progress.listAchievements(tx)
          : loaded.achievements;
      return { stats: after, achievements };
    });
  }
}
