import { z } from 'zod';

export const MOTIONS = ['Ativado', 'Reduzido', 'Desativado'] as const;
export const BACKGROUNDS = ['Ondas azuis', 'Crepúsculo', 'Noite sem ondas'] as const;

/** Mesmo limite do DTO do jogador (nome até 38 caracteres). */
export const NAME_INVALID = 'O nome deve ter até 38 caracteres.';

export const visualSettingsSchema = z.object({
  name: z.string().max(38, NAME_INVALID),
  motion: z.string(),
  background: z.string(),
});

export type VisualSettingsValues = z.infer<typeof visualSettingsSchema>;
