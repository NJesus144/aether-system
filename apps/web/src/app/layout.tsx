import type { Metadata } from 'next';
import { siteConfig } from '@/config/site';
import { cn } from '@/lib/utils';
import { Providers } from './providers';
import { fontVariables } from './theme';
import './globals.css';

export const metadata: Metadata = {
  title: { default: siteConfig.name, template: `%s · ${siteConfig.name}` },
  description: siteConfig.description,
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={cn('h-full antialiased', fontVariables)}>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
