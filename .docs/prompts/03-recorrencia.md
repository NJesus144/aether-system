# Recorrência

## Contexto
Quests que se repetem (anexo 2.6 e seção 2 "Histórico e recorrência" do `PROJETO.md`). Na V8: `ensure`, `catchUp` e `occursOn` em `domain/index.mjs`; editor com recorrência, escopo "esta / esta e futuras" e `stopSeries` em `web/src/quests.js` (`editQuest`, `stopSeries`). Correções B9, B15 e B16 de `.docs/roadmap.md`. Usa `occursOn`/`occurrencesBetween` do `@aether/domain` (etapa 1) e o model `Quest` da etapa 2.

## Objetivo
O jogador cria uma quest recorrente (diária, dias úteis, semanal ou dias da semana escolhidos), vê cada ocorrência no seu dia, edita uma ocorrência ou esta e as futuras, pula uma data e encerra a série.

## Entidades e campos
| Model | Campos |
|---|---|
| `Series` | `frequency` (`daily` \| `workdays` \| `weekly` \| `days`), `weekdays` (int[], 0=domingo; obrigatório em `days`), `first` (dia), `until?` (dia, exclusivo), `skip` (dias[]), e o modelo da quest: `title`, `description`, `reference`, `estimateMin?`, `categoryId?`, `typeId?`, `priority`, `delivery`, `attribute` |
| `Quest` (já existe) | usa `seriesId` e `occasion` (dia original da ocorrência). Índice único em `(seriesId, occasion)` |

## Regras de negócio
1. **Materialização por demanda:** ao consultar um dia (`GET /quests?day=`), a API gera as ocorrências que faltam daquele dia (`occursOn`), sem duplicar: a identidade é `(seriesId, occasion)` e o índice único garante isso mesmo com duas requisições ao mesmo tempo. Consultar várias vezes não multiplica ocorrências.
2. **Recuperação:** na abertura do app (`GET /player`), a API gera os dias de `lastDay` até hoje e atualiza `lastDay`. Ocorrências antigas não migram para o dia seguinte.
3. **B15:** ao criar a série com `first` no passado, gerar as ocorrências de `first` até hoje na mesma transação.
4. A primeira data precisa coincidir com a frequência ("A primeira data precisa coincidir com a frequência."); em `days`, pelo menos um dia ("Selecione ao menos um dia da semana."); série exige data ("Selecione a primeira data da série.").
5. Uma ocorrência gerada como prioridade só fica prioridade se o dia tiver vaga (limite de 3).
6. **Editar só esta:** altera apenas a ocorrência.
7. **Editar esta e futuras:** encerra a série antiga e cria uma nova a partir da data escolhida com o modelo novo. **B9:** a série antiga termina em `min(nova data, occasion)` e as ocorrências **pendentes e sem tempo registrado** a partir da nova data são removidas (lógico) antes de a nova série gerar as suas — nunca ficam duas ocorrências da mesma quest no mesmo dia.
8. **B16 · Pular ocorrência:** grava o dia em `skip` e remove (lógico) a ocorrência pendente daquele dia; o dia não volta a ser gerado.
9. **Encerrar série:** `until = occasion` da ocorrência escolhida; remove (lógico) as ocorrências futuras pendentes e sem tempo registrado. As concluídas e as com tempo ficam.
10. Cada ocorrência tem conclusão e XP próprios; concluir uma não afeta as outras.

## API
`POST /quests` aceita `recurrence: { frequency, weekdays }` e cria a série + a primeira ocorrência. `PATCH /quests/:id` aceita `scope: 'single' | 'future'`. `POST /quests/:id/skip`, `POST /quests/:id/end-series`.

## Telas
- No editor (mesma marcação de `editQuest`): campo Recorrência (Não repete / Diária / Dias úteis / Semanal / Dias da semana) e os checkboxes dos dias quando "Dias da semana" (`dayChecks`). Ao editar uma ocorrência, a escolha "Somente esta" / "Esta e as futuras".
- Linha da quest com "Recorrente" na descrição (ver `02-hoje` e `03-hoje-pagina-inteira`: "Fé · 15min · Recorrente").
- Em "Organizar e gerenciar" dos detalhes: Pular esta data e Encerrar série.

## Fora do escopo
Recorrência mensal ou com intervalo ("a cada 2 semanas").

## Critérios de aceite
- **QUANDO** o jogador cria "Devocional" diária a partir de hoje **ENTÃO** ela aparece hoje e amanhã, uma vez em cada dia, mesmo navegando várias vezes.
- **QUANDO** cria uma série semanal com primeira data numa data que não é do dia da semana escolhido **ENTÃO** vê "A primeira data precisa coincidir com a frequência.".
- **QUANDO** cria uma série diária com primeira data há 3 dias **ENTÃO** os 3 dias passados já têm a ocorrência (B15).
- **QUANDO** conclui a ocorrência de hoje **ENTÃO** a de amanhã continua pendente.
- **QUANDO** pula a ocorrência de amanhã **ENTÃO** ela some de amanhã e não volta ao recarregar (B16).
- **QUANDO** edita "esta e as futuras" mudando o título a partir de amanhã **ENTÃO** amanhã e depois mostram o título novo, hoje mantém o antigo, e nenhum dia tem duas ocorrências.
- **QUANDO** edita "esta e as futuras" levando a data para um dia anterior à ocorrência **ENTÃO** nenhum dia fica com ocorrência duplicada (B9).
- **QUANDO** encerra a série na ocorrência de hoje **ENTÃO** amanhã não tem mais a quest e as concluídas antes continuam no histórico.
- **QUANDO** o app fica 3 dias sem abrir **ENTÃO** ao abrir, os 3 dias têm suas ocorrências (pendentes, no dia delas).

## Implementação
Módulo `series` na API (ou dentro de `quests`), regras no service com transação; testes unitários das regras 1–9 e testes de tela dos critérios visíveis (`apps/web/e2e/recurrence.spec.ts`).
