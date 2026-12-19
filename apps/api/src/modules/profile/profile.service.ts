import {
  ACHIEVEMENTS,
  ATTRIBUTES,
  GROUP_CUTS,
  GROUPS,
  add,
  group,
  isAttributeKey,
  range,
  weekStart,
  SECRET_GROUP,
} from '@aether/domain';
import { Injectable } from '@nestjs/common';
import { ValidationError } from '../../common/errors/index.js';
import { PlayerService } from '../player/player.service.js';
import { achievementView } from '../progress/achievement.mapper.js';
import { ProgressService } from '../progress/progress.service.js';
import type { QuestResponse } from '../quests/dto/quest.response.js';
import { QuestsService } from '../quests/quests.service.js';
import type {
  AttributeGainResponse,
  ProfileAttributesResponse,
} from './dto/attributes.response.js';
import type { AchievementCollectionResponse } from './dto/collection.response.js';
import type { ProfileResponse } from './dto/profile.response.js';

/** Últimos ganhos mostrados na aba Atributos. */
const RECENT_GAINS = 6;

const toGain = (quest: QuestResponse): AttributeGainResponse => ({
  id: quest.id,
  title: quest.title,
  doneOn: quest.doneOn!,
  categoryName: quest.categoryName,
  attributeKey: quest.attributeKey!,
});

/** Tela de Perfil: junta o progresso (etapa 7) e as quests concluídas; nada é gravado aqui. */
@Injectable()
export class ProfileService {
  constructor(
    private readonly progress: ProgressService,
    private readonly player: PlayerService,
    private readonly quests: QuestsService,
  ) {}

  /** Identidade, totais históricos (sem filtro de período), atributos e as listas do Resumo. */
  async get(): Promise<ProfileResponse> {
    // A reconciliação roda primeiro: as leituras seguintes já enxergam o que ela gravou.
    const progress = await this.progress.progress();
    const [{ stats }, player, done] = await Promise.all([
      this.progress.snapshot(),
      this.player.get(),
      this.quests.completed(),
    ]);
    const title =
      player.equippedTitle === null
        ? null
        : (progress.achievements.find((a) => a.index === player.equippedTitle)?.title ?? null);
    return {
      name: player.name,
      since: player.since,
      equippedTitle: player.equippedTitle,
      title,
      frame: player.frame,
      nameEffect: player.nameEffect,
      totalXp: progress.totalXp,
      level: progress.level,
      levelXp: progress.levelXp,
      xpPerLevel: progress.xpPerLevel,
      xpToNextLevel: progress.xpToNextLevel,
      rank: progress.rank,
      rankName: progress.rankName,
      rankClass: progress.rankClass,
      nextRank: progress.nextRank,
      totals: {
        focusSeconds: stats.counts.focusSeconds,
        quests: stats.counts.quests,
        priorities: done.filter((q) => q.priority).length,
        deliveries: stats.counts.deliveries,
        activeDays: stats.activeDays.length,
        consistentWeeks: stats.counts.consistentWeeks,
        achievements: progress.achievements.length,
        achievementsTotal: ACHIEVEMENTS.length,
      },
      attributes: progress.attributes,
      next: progress.next,
      recent: progress.recent,
    };
  }

  /**
   * Coleção em grupos, na ordem do catálogo. O segredo não obtido sai só como espaço reservado
   * (sem nome, condição nem raridade): nada que o identifique chega à web.
   */
  async achievements(): Promise<AchievementCollectionResponse> {
    const { stats, achievements } = await this.progress.snapshot();
    const won = new Map(achievements.map((a) => [a.index, a.unlockedOn] as const));
    const groups = GROUPS.map((name, g) => {
      const items = ACHIEVEMENTS.map((_, index) => index)
        .slice(GROUP_CUTS[g], GROUP_CUTS[g + 1])
        .map((index) => {
          const hidden = group(index) === SECRET_GROUP && !won.has(index);
          return {
            index,
            group: g,
            hidden,
            hasTitle: ACHIEVEMENTS[index].title !== null,
            achievement: hidden ? null : achievementView(index, stats, won.get(index) ?? null),
          };
        });
      return {
        group: g,
        name,
        total: items.length,
        won: items.filter((i) => won.has(i.index)).length,
        items,
      };
    });
    return { won: won.size, total: ACHIEVEMENTS.length, groups };
  }

  /** Pontos por atributo, a semana atual dia a dia e os últimos ganhos. */
  async attributes(): Promise<ProfileAttributesResponse> {
    const player = await this.player.get();
    const done = (await this.quests.completed()).filter((q) => q.attributeKey);
    const first = weekStart(player.today, player.weekStart);
    const days = range(first, add(first, 6));
    return {
      weekStart: first,
      attributes: ATTRIBUTES.map((a) => {
        const gains = done.filter((q) => q.attributeKey === a.key);
        const daily = days.map((day) => ({
          day,
          points: gains.filter((q) => q.doneOn === day).length,
          future: day > player.today,
        }));
        return {
          key: a.key,
          label: a.label,
          name: a.name,
          description: a.description,
          color: a.color,
          points: gains.length,
          weekPoints: daily.reduce((n, d) => n + d.points, 0),
          daily,
        };
      }),
      recent: done.slice(0, RECENT_GAINS).map(toGain),
    };
  }

  /** Quests concluídas que deram pontos do atributo, das mais recentes às mais antigas. */
  async attributeQuests(key: string): Promise<AttributeGainResponse[]> {
    if (!isAttributeKey(key)) throw new ValidationError('PROFILE_ATTRIBUTE_INVALID');
    const done = await this.quests.completed();
    return done.filter((q) => q.attributeKey === key).map(toGain);
  }
}
