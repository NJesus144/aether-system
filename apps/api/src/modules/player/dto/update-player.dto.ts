import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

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
}
