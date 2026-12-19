# Aether System

## Requisitos

- Node.js 24+
- Docker (para o PostgreSQL)

## Começar

```bash
npm install
npm run setup
npm run dev
```

- Web: http://localhost:3000
- API: http://localhost:3333/api — documentação em http://localhost:3333/api/docs
- Guia visual (só em desenvolvimento): http://localhost:3000/design

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Sobe API e web em modo desenvolvimento |
| `npm run build` | Build dos dois apps |
| `npm test` | Testes unitários |
| `npm run test:e2e` | Testes de integração da API |
| `npm run test:ui` | Testes de tela com Playwright (na primeira vez: `npx playwright install chromium`) |
| `npm run lint` | Lint |
| `npm run db:up` / `npm run db:down` | Sobe / para o PostgreSQL |
| `npm run db:migrate` | Cria e aplica migrations em desenvolvimento |
| `npm run db:seed` | Roda o seed |
| `npm run api:types` | Atualiza os tipos do frontend a partir da API |

O padrão do código está em [CLAUDE.md](CLAUDE.md) e o visual em [design.md](design.md).
