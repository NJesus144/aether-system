import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/config/site';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-6">
      <h1 className="text-4xl font-semibold tracking-tight">{siteConfig.name}</h1>
      <p className="max-w-prose text-muted-foreground">
        Página inicial provisória. Substitua pela landing do projeto ou redirecione para o app.
      </p>
      <div className="flex gap-3">
        <Button asChild>
          <Link href="/dashboard">Abrir o app</Link>
        </Button>
        {process.env.NODE_ENV !== 'production' && (
          <Button asChild variant="outline">
            <Link href="/design">Guia visual</Link>
          </Button>
        )}
      </div>
    </main>
  );
}
