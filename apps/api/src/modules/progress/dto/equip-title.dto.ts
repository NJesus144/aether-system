import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min, ValidateIf } from 'class-validator';

export class EquipTitleDto {
  /** Conquista cujo título será equipado; nulo remove o título. */
  @ApiProperty({ type: Number, nullable: true, minimum: 0, maximum: 35 })
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  @Max(35)
  index: number | null;
}
