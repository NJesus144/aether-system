import { IsInt, Min } from 'class-validator';

export class SwitchRunDto {
  /** Nova quest (pendente de hoje). */
  @IsInt()
  @Min(1)
  questId: number;
}
