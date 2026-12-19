import { dur } from '@aether/domain';
import type { Achievement, Requirement } from './api';

const UNITS: Record<string, [one: string, many: string]> = {
  quests: ['quest', 'quests'],
  consistentWeeks: ['semana', 'semanas'],
  deliveries: ['entrega', 'entregas'],
  fullDays: ['dia', 'dias'],
};

/** Rótulo de cada requisito na lista do diálogo de conquista (V8). */
export const REQUIREMENT_LABELS: Record<string, string> = {
  quests: 'Quests',
  focusSeconds: 'Foco',
  consistentWeeks: 'Semanas consistentes',
  deliveries: 'Entregas',
  fullDays: 'Dias completos',
};

/** Valor de um requisito com a unidade (`pretty` da V8): foco em duração, o resto com unidade. */
export function pretty(kind: string, value: number): string {
  if (kind === 'focusSeconds') return dur(value);
  const [one, many] = UNITS[kind] ?? ['', ''];
  return `${value} ${value === 1 ? one : many}`.trim();
}

/** O que falta no requisito mais atrasado (`remaining` da V8). */
export function remaining(achievement: Pick<Achievement, 'requirements'>): string {
  const [req] = [...achievement.requirements].sort(
    (a: Requirement, b: Requirement) => a.value / a.need - b.value / b.need,
  );
  if (!req) return '';
  const n = Math.max(0, req.need - req.value);
  return `${n === 1 ? 'Falta' : 'Faltam'} ${pretty(req.kind, n)}`;
}
