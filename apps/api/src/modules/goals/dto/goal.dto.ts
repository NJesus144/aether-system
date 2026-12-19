import { IsBoolean, IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class CreateGoalDto {
  @IsInt()
  categoryId: number;

  /** Meta em minutos por semana (30 a 10.080). */
  @IsInt()
  @Min(30)
  @Max(10_080)
  minutes: number;

  /** Qualquer dia da semana de início (hoje ou depois). */
  @IsString()
  @Matches(DATE)
  week: string;

  /** Vale toda semana a partir do início; falso = só aquela semana. */
  @IsBoolean()
  repeat: boolean;
}

export class UpdateGoalDto {
  @IsInt()
  @Min(30)
  @Max(10_080)
  minutes: number;

  @IsBoolean()
  repeat: boolean;

  /** Semana em que a nova versão começa (padrão: a semana atual). */
  @IsOptional()
  @IsString()
  @Matches(DATE)
  week?: string;
}

export class ListGoalsQuery {
  /** Qualquer dia da semana para o tempo acumulado (padrão: a semana atual). */
  @IsOptional()
  @IsString()
  @Matches(DATE)
  week?: string;
}
