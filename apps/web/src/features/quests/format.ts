import { ATTRIBUTES, dur, type AttributeKey } from '@aether/domain';

export const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendente',
  in_progress: 'Em andamento',
  done: 'Concluída',
  cancelled: 'Cancelada',
};

/** Duração em segundos; zero aparece como "0s", como na V8. */
export function seconds(value: number): string {
  return value === 0 ? '0s' : dur(value);
}

export function attributeLabel(key: AttributeKey | string | null | undefined): string {
  return ATTRIBUTES.find((a) => a.key === key)?.label ?? '';
}

export function attributeName(key: AttributeKey | string | null | undefined): string {
  return ATTRIBUTES.find((a) => a.key === key)?.name ?? '';
}
