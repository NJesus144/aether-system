/** Seções do Perfil, na ordem do menu (a URL guarda a escolha em `?aba=`). */
export const PROFILE_TABS = [
  ['resumo', 'Resumo'],
  ['atributos', 'Atributos'],
  ['conquistas', 'Conquistas'],
  ['titulos', 'Títulos'],
  ['historico', 'Histórico'],
] as const;

export type ProfileTab = (typeof PROFILE_TABS)[number][0];

export function parseTab(value: string | null): ProfileTab {
  return PROFILE_TABS.find(([tab]) => tab === value)?.[0] ?? 'resumo';
}
