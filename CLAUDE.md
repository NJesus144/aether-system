# Aether System

Projeto no padrão **nb (feature-first em camadas)**: NestJS + Prisma em `apps/api`, Next.js + Tailwind + shadcn/ui em `apps/web`, monorepo com npm workspaces e Turbo.

## Skills

Use as skills do plugin `nb` neste projeto (não as do padrão modular/DDD):

| Quando | Skill |
|---|---|
| Planejar o app inteiro e a ordem das etapas (`.docs/roadmap.md`) | `nb:feature-brief` (modo aplicação) |
| Planejar uma feature com regras de negócio | `nb:feature-brief` → `/opsx:propose` |
| Login, cadastro de usuários e papéis | `nb:add-auth` |
| Gerar a estrutura de uma feature CRUD | `nb:new-feature` |
| Escrever código no backend | `nb:backend-patterns` |
| Escrever telas, hooks e formulários | `nb:frontend-patterns` |
| Mexer em models, migrations e seeds | `nb:prisma-data` |
| Definir ou mudar o visual | `nb:design-brief` |
| Antes de dar uma tarefa por pronta | `nb:review` |
| Construir as etapas planejadas sem acompanhamento (implementar → testar → revisar) | `nb:build-loop` |

## Estrutura

```
apps/api/src/
  main.ts, configure-app.ts   prefixo /api, ValidationPipe, filtro de erros, helmet, Swagger
  config/env.ts                variáveis de ambiente validadas na inicialização
  common/                      AppError + filtro global, validação, paginação
  database/                    PrismaService e TransactionService (módulo global)
  health/                      GET /api/health
  modules/<feature>/           controller → service → repository, dto/, testes
apps/api/prisma/
  schema.prisma                generator e datasource
  models/<feature>.prisma      um arquivo por feature
apps/web/src/
  app/(app)                    rotas: / (Hoje), /dashboard, /perfil, dentro da casca do Aether
  app/theme.ts                 fontes e modo do tema (gerado pela design-brief)
  config/navigation.ts         itens do menu
  features/<feature>/          api.ts, hooks.ts, schema.ts, components/, pages/
  components/aether/           casca e blocos do Aether (Panel, Row, Icon, diálogo, fundo...)
  styles/aether/               CSS da V8: tokens.css (temas) + partes em ordem
  components/ui/               shadcn/ui (só telas auxiliares, ex.: /design)
  lib/api/                     cliente HTTP tipado (schema.d.ts é gerado)
  lib/errors.ts                ApiError e tradução dos códigos de erro
design.md, design/             identidade visual (fidelidade à V8)
.docs/reference/               projeto original (Aether Codex), V8 navegável e prints de referência
```

## Referência

Este projeto recria o **Aether Codex** (nome novo: Aether System; o logo continua "AETHER"). A especificação está em `.docs/reference/aether-codex/PROJETO.md`; as decisões que mudam o original estão em `.docs/roadmap.md` (seção "Decisões"). Em conflito, vale o roteiro.

## Comandos (na raiz)

| Comando | O que faz |
|---|---|
| `npm run setup` | Cria os `.env`, sobe o banco e gera o client do Prisma |
| `npm run dev` | API em http://localhost:3333/api (docs em `/api/docs`) e web em http://localhost:3000 |
| `npm run build` / `npm test` / `npm run lint` | Build, testes unitários e lint dos dois apps |
| `npm run test:e2e` | Testes de integração da API |
| `npm run test:ui` | Testes de tela (Playwright), com banco de teste próprio. Na primeira vez: `npx playwright install chromium` |
| `npm run db:migrate -- --name add_x` | Cria e aplica uma migration em desenvolvimento e regenera o client |
| `npm run db:seed` / `npm run db:reset` | Seed / recria o banco de desenvolvimento |
| `npm run api:types` | Regenera `openapi.json` e os tipos do frontend; rode depois de mudar a API |

## Regras que valem sempre

- Backend: controller só HTTP; regra de negócio no service; Prisma só no repository (e no `TransactionService`).
- Erros de negócio com `AppError` e código `FEATURE_ALGO`; o filtro global responde `{ statusCode, code, message, details?, path, timestamp }`.
- Todo recurso do usuário é filtrado pelo dono; recurso de outro usuário responde 404.
- Backend em ESM: imports relativos terminam em `.js`. Testes com Vitest (`vi.fn()`).
- Frontend: dados da API só via TanStack Query; nunca copie resposta da API para outro estado. Tipos da API só de `lib/api/schema.d.ts`.
- **Visual: fidelidade total à V8** (leia o `design.md`). Telas do Aether usam os blocos de `components/aether` e o CSS de `src/styles/aether`, com a mesma marcação (tags, classes, ids) dos templates em `.docs/reference/aether-codex/web/src/`. Nada de shadcn nem utilitários do Tailwind nessas telas. Compare com `.docs/reference/screens/` antes de concluir.
- Diálogos só por `useAetherUi().openDialog` (um diálogo por vez, como na V8).
- Não edite arquivos gerados: `apps/api/src/generated/`, `apps/web/src/lib/api/schema.d.ts`, bloco `nb:theme` do `globals.css`, `apps/web/src/app/theme.ts`.
- Migrations: `migrate dev` em desenvolvimento; `migrate deploy` só no deploy, nunca no build ou no Dockerfile.
- Dinheiro em centavos (`Int`).
- Antes de concluir: `npm run build`, `npm test` e `npm run lint` passando, e a skill `nb:review`.
