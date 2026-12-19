import { CATEGORY_ICONS } from '@aether/domain';
import { IsIn, IsString, Length, Matches } from 'class-validator';

const ICONS: string[] = CATEGORY_ICONS.map(([key]) => key);

export class CreateCategoryDto {
  /** Nome (1 a 40 caracteres), único entre as categorias ativas. */
  @IsString()
  @Length(1, 40)
  name: string;

  /** Cor `#rrggbb`. */
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/)
  color: string;

  /** Ícone do Aether: skill, book, cloud, heart, flag, code, star, bag, home ou FE. */
  @IsString()
  @IsIn(ICONS)
  icon: string;
}

export class UpdateCategoryDto extends CreateCategoryDto {}
