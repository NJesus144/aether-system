import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsObject,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SoundPrefsDto } from './sound-prefs.dto.js';

export class UpdatePlayerDto {
  /** Nome do jogador (1 a 38 caracteres). */
  @IsOptional()
  @IsString()
  @MaxLength(38)
  name?: string;

  /** Marca o primeiro acesso como concluído. */
  @IsOptional()
  @IsBoolean()
  onboarded?: boolean;

  /** Modo de foco padrão: 0 Clássico, 1 Deep Work, 2 Imersão, 3 Personalizado, 4 Cronômetro livre. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(4)
  focusMode?: number;

  /** Minutos do modo Personalizado. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  focusMin?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  shortBreakMin?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  longBreakMin?: number;

  /** Sessões completas até a pausa longa. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  longBreakEvery?: number;

  /** Tempo disponível por dia, em minutos (0 = não informado). */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  availableMin?: number;

  /** Meta diária de foco, em minutos (0 = sem meta). */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  dailyGoalMin?: number;

  /** Dias de descanso planejados (0 = domingo … 6 = sábado). */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  restDays?: number[];

  /** Primeiro dia da semana (0 = domingo … 6 = sábado). */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(6)
  weekStart?: number;

  /** Movimento reduzido (classe `still`). */
  @IsOptional()
  @IsBoolean()
  reducedMotion?: boolean;

  /** Cenário de fundo: 0 Ondas azuis, 1 Crepúsculo, 2 Noite sem ondas. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2)
  background?: number;

  /** Interruptor geral dos sons. */
  @IsOptional()
  @IsBoolean()
  soundOn?: boolean;

  /** Volume dos sons, de 0 a 100. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  volume?: number;

  /** Eventos desligados e as escolhas de XP e Nível. */
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => SoundPrefsDto)
  soundPrefs?: SoundPrefsDto;
}
