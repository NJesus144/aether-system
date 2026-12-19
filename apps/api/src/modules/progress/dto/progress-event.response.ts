import { ApiProperty } from '@nestjs/swagger';
import { PageResponse } from '../../../common/pagination/index.js';
import { ProgressEventKind } from '../../../generated/prisma/enums.js';
import { AchievementResponse } from './achievement.response.js';

export class ProgressEventResponse {
  id: number;
  @ApiProperty({ enum: ProgressEventKind, enumName: 'ProgressEventKind' })
  kind: ProgressEventKind;
  /** Dia do evento (`YYYY-MM-DD`). */
  day: string;
  createdAt: Date;
  seen: boolean;
  /** Conquista do evento (achievement, secret, revoked, title). */
  achievement: AchievementResponse | null;
  /** Nível alcançado (level_up, level_down). */
  level: number | null;
  fromLevel: number | null;
  /** Rank alcançado (rank_up, rank_down), índice em RANKS. */
  rank: number | null;
  fromRank: number | null;
  /** rank_up acima do maior Rank já alcançado: toca o diálogo de promoção (D5). */
  promotion: boolean;
  /** XP total no evento de nível, ou o XP da conquista. */
  xp: number | null;
  /** Evento de título: equipado (true) ou removido (false). */
  equipped: boolean | null;
}

export class ProgressEventPageResponse extends PageResponse<ProgressEventResponse> {
  items: ProgressEventResponse[];
}

export class SyncResponse {
  /** Eventos ainda não vistos, do mais antigo ao mais novo. */
  events: ProgressEventResponse[];
  totalXp: number;
  level: number;
}
