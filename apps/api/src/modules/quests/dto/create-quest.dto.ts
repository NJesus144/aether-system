import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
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
  ValidateNested,
} from 'class-validator';
import {
  QUEST_ATTRIBUTES,
  QUEST_DATE_PATTERN,
  RECURRENCE_FREQUENCIES,
  type QuestAttribute,
  type RecurrenceFrequency,
} from './quest-fields.js';

export class RecurrenceDto {
  /** daily, workdays (segunda a sexta), weekly ou days (dias da semana escolhidos). */
  @IsIn(RECURRENCE_FREQUENCIES)
  frequency: RecurrenceFrequency;

  /** Dias da semana (0 = domingo); obrigatório em `days`. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  weekdays?: number[];
}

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

  /**
   * Repetição. Na criação, cria a série e a primeira ocorrência. Na edição de `scope: future`,
   * é a repetição da nova série (ausente = mantém a regra da série antiga; nula = deixa de repetir).
   */
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @ValidateNested()
  @Type(() => RecurrenceDto)
  recurrence?: RecurrenceDto | null;
}
