import { IsBoolean, IsOptional } from 'class-validator';

export class FinishRunDto {
  /** O relógio atingiu o limite (fim do ciclo). */
  @IsOptional()
  @IsBoolean()
  auto?: boolean;
}
