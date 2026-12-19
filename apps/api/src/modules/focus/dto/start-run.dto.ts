import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class StartRunDto {
  /** Quest da sessão (pendente de hoje). */
  @IsInt()
  @Min(1)
  questId: number;

  /** 0 Clássico, 1 Deep Work, 2 Imersão, 3 Personalizado, 4 Cronômetro livre. */
  @IsInt()
  @Min(0)
  @Max(4)
  mode: number;

  /** Intervalo (não gera tempo produtivo). */
  @IsOptional()
  @IsBoolean()
  isBreak?: boolean;
}
