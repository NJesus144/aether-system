import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { QUEST_ATTRIBUTES, QUEST_DATE_PATTERN, type QuestAttribute } from './quest-fields.js';

export class CreateQuestDto {
  /** Título (1 a 200 caracteres). */
  @IsString()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  /** Link ou referência. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reference?: string;

  /** Dia (`YYYY-MM-DD`); nulo ou ausente = sem data. */
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Matches(QUEST_DATE_PATTERN)
  date?: string | null;

  /** Estimativa em minutos (1 a 1.440). */
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1440)
  estimateMin?: number | null;

  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  categoryId?: number | null;

  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsInt()
  typeId?: number | null;

  @IsOptional()
  @IsBoolean()
  priority?: boolean;

  @IsOptional()
  @IsBoolean()
  delivery?: boolean;

  @IsOptional()
  @IsIn(QUEST_ATTRIBUTES)
  attribute?: QuestAttribute;
}
