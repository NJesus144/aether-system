import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ManualSessionDto {
  @IsInt()
  @Min(1)
  questId: number;

  /** Dia do registro (`YYYY-MM-DD`, até hoje). */
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  day: string;

  /** Duração em minutos (1 a 1.440). */
  @IsInt()
  @Min(1)
  @Max(1440)
  minutes: number;

  /** Início `HH:MM`; sem início, encaixa no primeiro horário livre a partir das 07:00. */
  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  start?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  /** Correção da sessão recuperada: o registro manual substitui o cronômetro em curso. */
  @IsOptional()
  @IsBoolean()
  replaceRun?: boolean;
}
