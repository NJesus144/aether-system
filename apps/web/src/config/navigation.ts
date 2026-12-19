import { LayoutDashboard, type LucideIcon } from 'lucide-react';

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
}

/** Itens do menu da área logada. A skill nb:new-feature adiciona os itens das features novas. */
export const navigation: NavItem[] = [
  { title: 'Início', href: '/dashboard', icon: LayoutDashboard },
  // nb:navigation
];
