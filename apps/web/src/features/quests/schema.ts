import { dow, isValidDate } from '@aether/domain';
import { z } from 'zod';

/** Mesmos limites do DTO da API (título 200, descrição 2.000, referência 500, estimativa 1–1.440). */
export const QUEST_LIMITS = {
  title: 200,
  description: 2000,
  reference: 500,
  estimate: 1440,
} as const;

export const questFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Informe um título.')
      .max(QUEST_LIMITS.title, `Use até ${QUEST_LIMITS.title} caracteres.`),
    // Opcionais: o navegador não envia campo desabilitado (quest concluída, B4).
    priority: z.boolean().optional(),
    delivery: z.boolean().optional(),
    attribute: z.enum(['auto', 'STR', 'INT', 'FE', 'none']),
    date: z.string(),
    estimate: z.string().trim(),
    categoryId: z.string(),
    typeId: z.string(),
    description: z
      .string()
      .max(QUEST_LIMITS.description, `Use até ${QUEST_LIMITS.description} caracteres.`),
    reference: z
      .string()
      .max(QUEST_LIMITS.reference, `Use até ${QUEST_LIMITS.reference} caracteres.`),
    // Só vale numa ocorrência de série; "future" também é o valor de uma quest avulsa (campo de repetição visível).
    scope: z.enum(['single', 'future']),
    frequency: z.enum(['', 'daily', 'workdays', 'weekly', 'days']),
    // Dias marcados em "Dias da semana" (0 = domingo), como texto dos checkboxes.
    weekdays: z.array(z.string()),
  })
  .superRefine((values, ctx) => {
    if (values.date && !isValidDate(values.date)) {
      ctx.addIssue({
        code: 'custom',
        path: ['date'],
        message: 'Data fora do intervalo de 2000 a 2099.',
      });
    }
    if (values.estimate) {
      const n = Number(values.estimate);
      if (!Number.isInteger(n) || n < 1 || n > QUEST_LIMITS.estimate) {
        ctx.addIssue({
          code: 'custom',
          path: ['estimate'],
          message: `A estimativa vai de 1 a ${QUEST_LIMITS.estimate} minutos.`,
        });
      }
    }
    if (values.scope === 'future' && values.frequency) {
      if (!values.date) {
        ctx.addIssue({
          code: 'custom',
          path: ['date'],
          message: 'Selecione a primeira data da série.',
        });
      } else if (isValidDate(values.date)) {
        if (values.frequency === 'days' && values.weekdays.length === 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['weekdays'],
            message: 'Selecione ao menos um dia da semana.',
          });
        } else {
          const weekday = dow(values.date);
          const mismatch =
            (values.frequency === 'days' && !values.weekdays.includes(String(weekday))) ||
            (values.frequency === 'workdays' && (weekday === 0 || weekday === 6));
          if (mismatch) {
            ctx.addIssue({
              code: 'custom',
              path: ['date'],
              message: 'A primeira data precisa coincidir com a frequência.',
            });
          }
        }
      }
    }
    if (values.priority && !values.date) {
      ctx.addIssue({
        code: 'custom',
        path: ['priority'],
        message: 'Informe uma data para reservar uma prioridade.',
      });
    }
  });

export type QuestFormValues = z.infer<typeof questFormSchema>;
