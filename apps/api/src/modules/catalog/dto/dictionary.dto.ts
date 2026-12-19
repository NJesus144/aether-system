import { IsString, Length } from 'class-validator';

export class DictionaryItemDto {
  /** Nome (1 a 40 caracteres), único entre os ativos. */
  @IsString()
  @Length(1, 40)
  name: string;
}
