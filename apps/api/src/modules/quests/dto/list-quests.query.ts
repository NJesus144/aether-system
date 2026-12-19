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
}
