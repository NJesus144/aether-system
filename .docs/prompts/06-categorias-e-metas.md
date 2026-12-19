# Categorias, tipos, motivos e metas semanais

## Contexto
Anexo 2.2, 2.3, 7 e 10.3 do `PROJETO.md`. Na V8: `web/src/preferences.js` — abas Categorias (página 2, `catEdit`), Metas (página 3, `goalEdit`, `goalHistory`) e Outros (página 4, `dict` para tipos e motivos); o diálogo "Gerenciar" metas do Dashboard reutiliza `goalEdit`. Regras de metas em `domain/index.mjs` (`activeGoals`, `goalTime` e a parte de metas do `ledger`). Depende da etapa 2 (models `Category`, `ActivityType`, `ImpedimentReason`) e do diálogo de Configurações criado na etapa 4.

Prints: `50-config-categorias`, `51-config-metas`, `52-config-outros`, `29-dash-gerenciar-metas`.

## Objetivo
O jogador gerencia categorias (nome, cor, ícone, arquivar), tipos de atividade e motivos de impedimento, e define metas semanais de horas por categoria, que dão +50 XP quando atingidas.

## Entidades e campos
| Model | Campos |
|---|---|
| `Category`, `ActivityType`, `ImpedimentReason` | já existem (etapa 2) |
| `WeeklyGoal` | `categoryId`, `minutes` (int, 30–10.080), `startWeek` (dia de início da semana), `repeat` (bool), `endWeek?` (semana a partir da qual deixa de valer), `createdAt` |

## Regras de negócio
1. **Categoria:** nome obrigatório (1–40, único entre as ativas, `CATEGORY_NAME_TAKEN`), cor `#rrggbb` (paleta da V8 no editor), ícone da lista de ícones do Aether. **Arquivar** tira das opções de novas quests mas mantém o histórico e o tempo; desarquivar volta. Não há exclusão física. Quests sem categoria aparecem como "Não categorizado".
2. **Tipos e motivos:** adicionar e renomear (1–40); arquivar no lugar de excluir. Os 6 tipos e 12 motivos iniciais podem ser renomeados.
3. **Meta semanal:** categoria, horas por semana, semana de início, repetir toda semana ou só aquela. Ativa numa semana `w` quando `startWeek ≤ w`, `endWeek` vazio ou `> w`, e `repeat` ou `startWeek = w` (igual à V8).
4. **Alterar uma meta não muda semanas passadas:** a edição encerra a meta antiga (`endWeek = semana atual`) e cria outra a partir da semana atual. "Desativar" grava `endWeek`. O histórico da meta mostra semana a semana: tempo, % e se foi atingida, e quantas vezes foi atingida.
5. **Bônus +50 XP:** quando o tempo da categoria na semana atinge a meta, no dia em que atingiu, uma vez por meta e semana (o `ledger` do `@aether/domain` já calcula `goalsMet`; incluir as metas nos fatos do progresso).
6. **Mudar o primeiro dia da semana** (Configurações → Foco) realinha `startWeek`/`endWeek` das metas para o início da semana correspondente, como na V8.

## API
`POST/PATCH /categories/:id` (+ `archive`/`unarchive`), idem para `/activity-types` e `/impediment-reasons`; `GET /goals?week=` (com tempo acumulado e %), `POST /goals`, `PATCH /goals/:id` (encerra e recria), `POST /goals/:id/deactivate`, `GET /goals/:id/history`.

## Telas
Abas **Categorias**, **Metas** e **Outros** do diálogo Configurações e os diálogos de edição, com a mesma marcação de `preferences.js`. O botão "Gerenciar" das metas no Dashboard (etapa 9) abre a mesma aba Metas.

## Fora do escopo
Metas diárias por categoria; metas de quantidade de quests.

## Critérios de aceite
- **QUANDO** o jogador cria a categoria "Música" com cor e ícone **ENTÃO** ela aparece nas opções do editor de quest.
- **QUANDO** tenta criar outra "Música" ativa **ENTÃO** vê "Já existe uma categoria com esse nome.".
- **QUANDO** arquiva "Música" **ENTÃO** ela some das opções de novas quests, mas quests antigas continuam mostrando "Música".
- **QUANDO** cria uma meta de 1h para AWS nesta semana e registra 1h de foco em AWS **ENTÃO** a meta mostra 100% e o XP do dia ganha +50, uma vez só.
- **QUANDO** edita a meta para 2h **ENTÃO** a semana passada continua avaliada com 1h e o histórico mostra as duas versões.
- **QUANDO** renomeia o motivo "Cansaço" **ENTÃO** o nome novo aparece no encerramento do dia.
- Abas iguais aos prints de referência.

## Implementação
Módulos `categories` (com tipos e motivos) e `goals` na API, com testes unitários das regras 1–6; `features/settings` (abas) e `features/goals` na web; testes de tela em `apps/web/e2e/settings-categories.spec.ts`.
