import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';

export class ListSessionsQuery {
  /** Sessões de um dia (`YYYY-MM-DD`). */
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  day?: string;

  /** Sessões de uma quest. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  questId?: number;

  /** Sessões de uma categoria (o histórico dela em Configurações). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number;
}
