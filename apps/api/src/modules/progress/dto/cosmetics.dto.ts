import { IsBoolean, IsIn } from 'class-validator';

export class CosmeticsDto {
  /** Moldura: 0 (padrão), 34 (O Monarca sem Coroa) ou 35 (Aquele que Desafiou os Céus). */
  @IsIn([0, 34, 35])
  frame: number;
  /** Brilho do nome (requer a conquista 35). */
  @IsBoolean()
  nameEffect: boolean;
}
