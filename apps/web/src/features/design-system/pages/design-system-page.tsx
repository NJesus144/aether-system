'use client';

import { Inbox } from 'lucide-react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';

// Classes escritas por extenso para o Tailwind encontrá-las.
const colors = [
  { name: 'background', swatch: 'bg-background border' },
  { name: 'foreground', swatch: 'bg-foreground' },
  { name: 'card', swatch: 'bg-card border' },
  { name: 'primary', swatch: 'bg-primary' },
  { name: 'secondary', swatch: 'bg-secondary' },
  { name: 'muted', swatch: 'bg-muted' },
  { name: 'muted-foreground', swatch: 'bg-muted-foreground' },
  { name: 'accent', swatch: 'bg-accent' },
  { name: 'highlight', swatch: 'bg-highlight' },
  { name: 'destructive', swatch: 'bg-destructive' },
  { name: 'success', swatch: 'bg-success' },
  { name: 'warning', swatch: 'bg-warning' },
  { name: 'border', swatch: 'bg-border' },
  { name: 'ring', swatch: 'bg-ring' },
  { name: 'sidebar', swatch: 'bg-sidebar border' },
  { name: 'chart-1', swatch: 'bg-chart-1' },
  { name: 'chart-2', swatch: 'bg-chart-2' },
  { name: 'chart-3', swatch: 'bg-chart-3' },
  { name: 'chart-4', swatch: 'bg-chart-4' },
  { name: 'chart-5', swatch: 'bg-chart-5' },
];

const rows = [
  { name: 'Mercado', category: 'Alimentação', amount: 'R$ 312,40' },
  { name: 'Aluguel', category: 'Moradia', amount: 'R$ 1.850,00' },
  { name: 'Academia', category: 'Saúde', amount: 'R$ 119,90' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-t py-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function DesignSystemPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <PageHeader
        title="Guia visual"
        description="Tokens e componentes do projeto, gerados a partir do design.md. Só aparece em desenvolvimento."
        actions={<ThemeToggle />}
      />

      <Section title="Cores">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {colors.map((color) => (
            <div key={color.name} className="space-y-1.5">
              <div className={`h-12 rounded-md ${color.swatch}`} />
              <p className="font-mono text-xs text-muted-foreground">{color.name}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Tipografia">
        <div className="space-y-3">
          <p className="font-heading text-4xl font-semibold tracking-tight">Título principal</p>
          <p className="font-heading text-2xl font-semibold">Título de seção</p>
          <p className="text-lg font-medium">Subtítulo</p>
          <p className="max-w-prose">
            Texto de parágrafo. Controle seus gastos do mês, acompanhe o saldo de cada conta e veja
            para onde o dinheiro está indo.
          </p>
          <p className="text-sm text-muted-foreground">Texto de apoio e legendas.</p>
          <p className="font-mono text-sm">const total = 1_850_00; // código</p>
        </div>
      </Section>

      <Section title="Botões">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Principal</Button>
          <Button variant="secondary">Secundário</Button>
          <Button variant="outline">Contorno</Button>
          <Button variant="ghost">Discreto</Button>
          <Button variant="destructive">Excluir</Button>
          <Button variant="link">Link</Button>
          <Button disabled>Desabilitado</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Pequeno</Button>
          <Button>Padrão</Button>
          <Button size="lg">Grande</Button>
        </div>
      </Section>

      <Section title="Formulário">
        <FieldGroup className="max-w-md">
          <Field>
            <FieldLabel htmlFor="ds-name">Nome</FieldLabel>
            <Input id="ds-name" placeholder="Conta corrente" />
            <FieldDescription>Como a conta aparece nas listas.</FieldDescription>
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="ds-email">E-mail</FieldLabel>
            <Input id="ds-email" defaultValue="email-invalido" aria-invalid />
            <FieldError>Informe um e-mail válido</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor="ds-type">Tipo</FieldLabel>
            <Select defaultValue="checking">
              <SelectTrigger id="ds-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="checking">Conta corrente</SelectItem>
                <SelectItem value="savings">Poupança</SelectItem>
                <SelectItem value="cash">Dinheiro</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="ds-notes">Observações</FieldLabel>
            <Textarea id="ds-notes" placeholder="Opcional" />
          </Field>
          <Field orientation="horizontal">
            <Checkbox id="ds-check" defaultChecked />
            <FieldLabel htmlFor="ds-check">Incluir no saldo total</FieldLabel>
          </Field>
          <Field orientation="horizontal">
            <Switch id="ds-switch" />
            <FieldLabel htmlFor="ds-switch">Notificações</FieldLabel>
          </Field>
        </FieldGroup>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          <Badge>Padrão</Badge>
          <Badge variant="secondary">Secundário</Badge>
          <Badge variant="outline">Contorno</Badge>
          <Badge variant="destructive">Atrasado</Badge>
        </div>
      </Section>

      <Section title="Card e tabela">
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <Card>
            <CardHeader>
              <CardTitle>Saldo do mês</CardTitle>
              <CardDescription>Dezembro</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tabular-nums">R$ 4.218,60</p>
            </CardContent>
            <CardFooter>
              <Button variant="outline" size="sm">
                Ver extrato
              </Button>
            </CardFooter>
          </Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Descrição</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.name}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell className="text-muted-foreground">{row.category}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.amount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>

      <Section title="Estados de tela">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-3/4" />
          </div>
          <EmptyState
            icon={Inbox}
            title="Nenhuma conta cadastrada"
            description="Cadastre a primeira conta para começar a registrar movimentações."
            action={<Button size="sm">Criar conta</Button>}
          />
        </div>
      </Section>

      <Section title="Feedback">
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => toast.success('Conta criada')}>
            Toast de sucesso
          </Button>
          <Button variant="outline" onClick={() => toast.error('Já existe uma conta com esse nome')}>
            Toast de erro
          </Button>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Abrir diálogo</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Excluir conta?</DialogTitle>
                <DialogDescription>
                  As movimentações desta conta deixam de aparecer nos relatórios.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline">Cancelar</Button>
                <Button variant="destructive">Excluir</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </Section>
    </main>
  );
}
