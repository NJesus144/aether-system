import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';
import { QUEST_DATE_PATTERN } from './quest-fields.js';

export class MoveQuestDto {
  /** Novo dia (`YYYY-MM-DD`) ou nulo para "sem data". */
  @ValidateIf((_, value) => value !== null)
  @Matches(QUEST_DATE_PATTERN)
  date: string | null;

  /** Motivo do impedimento (do catálogo). */
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  reasonId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
