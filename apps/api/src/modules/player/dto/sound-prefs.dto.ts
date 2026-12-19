import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

/** Escolha das famílias com duas amostras: XP (1 Cristal, 2 Pulso) e Nível (3 Aurora, 4 Ascensão). */
export class SoundPicksDto {
  @IsOptional()
  @IsIn([1, 2])
  '1'?: number;

  @IsOptional()
  @IsIn([3, 4])
  '3'?: number;
}

export class SoundPrefsDto {
  /** Eventos desligados (1 a 22, o id do evento na identidade sonora). */
  @IsArray()
  @ArrayMaxSize(22)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(22, { each: true })
  off: number[];

  @ValidateNested()
  @Type(() => SoundPicksDto)
  picks: SoundPicksDto;
}
