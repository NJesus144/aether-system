import { isValidDate } from '@aether/domain';
import { z } from 'zod';

/** Mesma mensagem da V8 para meta inválida. */
export const GOAL_INVALID = 'Informe categoria, semana atual ou futura e duração válida.';

/** Limites do DTO da API: 30 a 10.080 minutos por semana (0,5h a 168h). */
export const GOAL_LIMITS = { minMinutes: 30, maxMinutes: 10_080 } as const;

/** Horas (aceita meia hora) → minutos inteiros; `null` se estiver fora dos limites. */
export function hoursToMinutes(hours: string): number | null {
  const value = Number(hours.replace(',', '.'));
  if (!hours.trim() || !Number.isFinite(value)) return null;
  const minutes = Math.round(value * 60);
  return minutes >= GOAL_LIMITS.minMinutes && minutes <= GOAL_LIMITS.maxMinutes ? minutes : null;
}

/** `minutes` em horas, como a V8 mostra (`5`, `1.5`). */
export function hoursLabel(minutes: number): string {
  return String(Number((minutes / 60).toFixed(2)));
}

export function goalFormSchema(currentWeek: string) {
  return z.object({
    categoryId: z.string().min(1, GOAL_INVALID),
    hours: z.string().refine((value) => hoursToMinutes(value) !== null, GOAL_INVALID),
    week: z.string().refine((value) => isValidDate(value) && value >= currentWeek, GOAL_INVALID),
    repeat: z.boolean(),
  });
}

export type GoalFormValues = z.infer<ReturnType<typeof goalFormSchema>>;
