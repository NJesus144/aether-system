// nb:shell=sidebar — gerado pela skill nb:design-brief. Pode editar à vontade: depois de editado,
// a skill não sobrescreve mais este arquivo.
'use client';

import { Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { UserMenu } from '@/components/shared/user-menu';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { themeConfig } from '@/app/theme';
import { navigation } from '@/config/navigation';
import { siteConfig } from '@/config/site';
import { cn } from '@/lib/utils';

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {navigation.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              active && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
            )}
          >
            <item.icon className="size-4" aria-hidden />
            {item.title}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden border-r border-sidebar-border bg-sidebar lg:flex lg:flex-col lg:gap-6 lg:px-3 lg:py-5">
        <Link href="/dashboard" className="px-3 text-base font-semibold text-sidebar-foreground">
          {siteConfig.name}
        </Link>
        <NavLinks />
        <div className="mt-auto flex items-center gap-1 px-1">
          <UserMenu />
          {themeConfig.allowToggle && <ThemeToggle />}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="flex h-14 items-center justify-between border-b px-4 lg:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Abrir menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 bg-sidebar px-3 py-5">
              <SheetTitle className="px-3 pb-4">{siteConfig.name}</SheetTitle>
              <NavLinks onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
          <span className="font-semibold">{siteConfig.name}</span>
          <div className="flex min-w-9 items-center justify-end gap-1">
            {themeConfig.allowToggle && <ThemeToggle />}
            <UserMenu />
          </div>
        </header>
        <main className={cn('mx-auto w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8', themeConfig.contentWidth)}>
          {children}
        </main>
      </div>
    </div>
  );
}
