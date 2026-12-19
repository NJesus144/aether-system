'use client';

import { ErrorState } from '@/components/shared/error-state';
import { PageHeader } from '@/components/shared/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useHealth } from '../hooks';

export function DashboardPage() {
  const health = useHealth();

  return (
    <>
      <PageHeader title="Início" description="Visão geral do sistema." />
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle>Status do sistema</CardTitle>
          <CardDescription>Conexão do frontend com a API e da API com o banco.</CardDescription>
        </CardHeader>
        <CardContent>
          {health.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-32" />
            </div>
          ) : health.isError ? (
            <ErrorState error={health.error} onRetry={() => health.refetch()} />
          ) : (
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">API</dt>
              <dd>
                <Badge variant="secondary">online</Badge>
              </dd>
              <dt className="text-muted-foreground">Banco de dados</dt>
              <dd>
                <Badge variant={health.data.database === 'up' ? 'secondary' : 'destructive'}>
                  {health.data.database === 'up' ? 'conectado' : 'fora do ar'}
                </Badge>
              </dd>
            </dl>
          )}
        </CardContent>
      </Card>
    </>
  );
}
