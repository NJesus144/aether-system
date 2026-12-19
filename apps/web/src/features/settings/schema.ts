import { CATEGORY_ICONS } from '@aether/domain';
import { z } from 'zod';
import type { CategoryInput } from './api';

/** Mesmos limites do DTO da API: nome de 1 a 40 caracteres, cor `#rrggbb` e ícone da lista. */
export const NAME_MAX = 40;

type IconKey = CategoryInput['icon'];
const ICON_KEYS = CATEGORY_ICONS.map(([key]) => key) as [IconKey, ...IconKey[]];

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome à categoria.').max(NAME_MAX),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  icon: z.enum(ICON_KEYS),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export const dictionaryFormSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome.').max(NAME_MAX),
});

export type DictionaryFormValues = z.infer<typeof dictionaryFormSchema>;
