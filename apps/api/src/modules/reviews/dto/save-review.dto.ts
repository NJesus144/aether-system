import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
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

export const REVIEW_ACTIONS = ['keep', 'tomorrow', 'date', 'undated', 'cancel'] as const;
export type ReviewActionName = (typeof REVIEW_ACTIONS)[number];

/** Limite de cada texto da revisão (B7). */
export const REVIEW_TEXT_MAX = 2000;

export class ReviewItemDto {
  @IsInt()
  @Min(1)
  questId: number;

  /** Destino da pendência: manter, amanhã, escolher data, sem data ou cancelar. */
  @IsIn(REVIEW_ACTIONS)
  action: ReviewActionName;

  /** Data futura (`YYYY-MM-DD`), obrigatória em `date`. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  targetDay?: string;

  /** Motivo do impedimento (do catálogo). */
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  reasonId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(REVIEW_TEXT_MAX)
  note?: string;
}

export class SaveReviewDto {
  /** Avaliação de 1 a 5; nulo ou ausente = sem avaliação. */
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(REVIEW_TEXT_MAX)
  wentWell?: string;

  @IsOptional()
  @IsString()
  @MaxLength(REVIEW_TEXT_MAX)
  hindered?: string;

  @IsOptional()
  @IsString()
  @MaxLength(REVIEW_TEXT_MAX)
  changeTomorrow?: string;

  /** Decisão sobre cada pendência do dia. */
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => ReviewItemDto)
  items: ReviewItemDto[];
}
