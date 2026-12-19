import { IsBoolean, IsOptional } from 'class-validator';

export class PauseRunDto {
  /**
   * Recuperação ao abrir o app: pausa contando só até o último checkpoint confirmado
   * (o tempo fora do app não entra). Se o limite já foi atingido, encerra como concluída (B8).
   */
  @IsOptional()
  @IsBoolean()
  recover?: boolean;
}
