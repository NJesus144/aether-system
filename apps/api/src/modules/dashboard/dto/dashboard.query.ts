import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';
import { PERIOD_KEYS, type PeriodKey } from '../dashboard-periods.js';

const toBoolean = ({ value }: { value: unknown }) =>
  value === undefined ? undefined : value === true || value === 'true';

/** Período e filtros do Dashboard (a mesma consulta vale para a visão geral, o dia, a categoria e as evidências). */
export class DashboardQuery {
  /** Semana atual, semana anterior, mês atual, mês anterior ou personalizado. */
  @IsOptional()
  @IsIn(PERIOD_KEYS)
  period?: PeriodKey;

  /** Início do período personalizado (`YYYY-MM-DD`). */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  start?: string;

  /** Fim do período personalizado (`YYYY-MM-DD`, até hoje). */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  end?: string;

  /** Comparar os mesmos dias decorridos (padrão: ligado). */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  match?: boolean;

  /** Filtro de categoria: o id ou `none` (não categorizado). */
  @IsOptional()
  @IsString()
  @Matches(/^(none|[1-9]\d{0,9})$/)
  category?: string;

  /** Filtro de tipo de atividade. */
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? undefined : Number(value)))
  @IsInt()
  @Min(1)
  type?: number;

  /** Só quests de prioridade. */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  priority?: boolean;

  /** Só entregas. */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  delivery?: boolean;
}

/** O dia aberto pelo calendário respeita os filtros; as outras entradas olham o dia sem filtro. */
export class DayDetailQuery extends DashboardQuery {
  /** `true` aplica `category`, `type`, `priority` e `delivery` ao dia. */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  filtered?: boolean;
}
