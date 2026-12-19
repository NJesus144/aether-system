'use client';

/**
 * Cabeçalho do Aether (logo, navegação central, ferramentas à direita) e a alça do menu,
 * que só aparece no Foco absoluto. Marcação igual à V8 (`#menuHandle`, `#mainHeader`, `#nav`, `#tools`).
 */
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { navigation } from '@/config/navigation';
import { Icon, LogoMark } from './icons';

export function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

interface HeaderProps {
  /** Ferramentas à direita (relógio do foco, sons, configurações...). */
  tools?: ReactNode;
  onNavigate?: (href: string) => void;
  /** Cabeçalho revelado no Foco absoluto. */
  revealed?: boolean;
  onMenuHandle?: () => void;
}

export function Header({ tools, onNavigate, revealed = false, onMenuHandle }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <>
      <button
        id="menuHandle"
        type="button"
        aria-label="Mostrar ou ocultar menu"
        aria-controls="mainHeader"
        aria-expanded={revealed}
        onClick={onMenuHandle}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 5h18M3 12h18M3 19h18" />
        </svg>
      </button>
      <header id="mainHeader" className={revealed ? 'revealed' : undefined}>
        <div className="wrap">
          <div className="logo">
            <LogoMark />
            AETHER
          </div>
          <nav id="nav" aria-label="Navegação principal">
            {navigation.map((page) => {
              const active = isActive(pathname, page.href);
              return (
                <button
                  type="button"
                  key={page.href}
                  className={active ? 'active' : ''}
                  aria-current={active ? 'page' : false}
                  onMouseEnter={() => router.prefetch(page.href)}
                  onClick={() => {
                    if (!active) onNavigate?.(page.href);
                    router.push(page.href);
                    scrollTo(0, 0);
                  }}
                >
                  <Icon name={page.icon} />
                  {page.title}
                </button>
              );
            })}
          </nav>
          <div className="tools" id="tools">
            {tools}
          </div>
        </div>
      </header>
    </>
  );
}
