import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, Matches } from 'class-validator';
import { QUEST_DATE_PATTERN } from './quest-fields.js';

export class ListQuestsQuery {
  /** Dia (`YYYY-MM-DD`). */
  @IsOptional()
  @Matches(QUEST_DATE_PATTERN)
  day?: string;

  /** `true` lista as quests sem data. */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  undated?: boolean;

  /**
   * `true` lista as quests abertas (não concluídas nem canceladas) com data até hoje ou sem data,
   * da mais recente para a mais antiga (para registrar tempo manual).
   */
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  open?: boolean;
}
