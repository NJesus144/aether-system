import { isValidDate } from '@aether/domain';
import { z } from 'zod';

/** Mesmos limites do DTO da API (duração 1–1.440 min, observação 2.000). */
export const MANUAL_LIMITS = { minutes: 1440, note: 2000 } as const;

/** Mensagem da V8 para data ou duração inválida. */
export const MANUAL_INVALID = 'Verifique a data e a duração.';

/** Registrar tempo: a data não passa de hoje (`today` vem da API). */
export function manualFormSchema(today: string) {
  return z.object({
    questId: z.string().min(1, MANUAL_INVALID),
    day: z.string().refine((value) => isValidDate(value) && value <= today, MANUAL_INVALID),
    minutes: z
      .string()
      .trim()
      .refine((value) => {
        const n = Number(value);
        return Number.isInteger(n) && n >= 1 && n <= MANUAL_LIMITS.minutes;
      }, MANUAL_INVALID),
    start: z.string(),
    note: z.string().max(MANUAL_LIMITS.note, `Use até ${MANUAL_LIMITS.note} caracteres.`),
  });
}

export type ManualFormValues = z.infer<ReturnType<typeof manualFormSchema>>;

/** Configurações → Foco: mesmos limites do DTO do jogador. */
export const SETTINGS_INVALID = 'Verifique as durações e a quantidade de sessões.';

const minutes = (min: number) =>
  z
    .string()
    .trim()
    .refine((value) => {
      const n = Number(value || 0);
      return Number.isInteger(n) && n >= min && n <= 1440;
    }, SETTINGS_INVALID);

export const focusSettingsSchema = z.object({
  focusMode: z.string(),
  focusMin: minutes(1),
  shortBreakMin: minutes(1),
  longBreakMin: minutes(1),
  longBreakEvery: minutes(1),
  availableMin: minutes(0),
  dailyGoalMin: minutes(0),
  weekStart: z.string(),
  restDays: z.array(z.string()),
});

export type FocusSettingsValues = z.infer<typeof focusSettingsSchema>;
