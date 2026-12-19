import type { IconName } from '@/components/aether/icons';

export interface NavItem {
  title: string;
  href: string;
  icon: IconName;
}

/** As três telas principais do Aether, na ordem do cabeçalho. */
export const navigation: NavItem[] = [
  { title: 'Hoje', href: '/', icon: 'home' },
  { title: 'Dashboard', href: '/dashboard', icon: 'dash' },
  { title: 'Perfil', href: '/perfil', icon: 'skill' },
];
