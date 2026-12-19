# Hoje e quests

## Contexto
Tela principal do Aether. Referências obrigatórias:
- Comportamento: `.docs/reference/aether-codex/PROJETO.md` (seções 2 e anexo 2.1–2.5) e os templates `.docs/reference/aether-codex/web/src/today.js` (`identity`, `home`, `calendarMenu`, `questRow`, `prioritize`, `reopen`, `complete`) e `quests.js` (`editQuest`, `detail`, `reschedule`, `statusOf`).
- Visual: `.docs/reference/screens/<res>/` — `02-hoje`, `03-hoje-pagina-inteira`, `04/05-hoje-nova-quest`, `06-hoje-menu-da-quest`, `07-hoje-quest-selecionada`, `20-amanha`, `21-sem-data`, `54/55-cenario-primeiro-uso`, `59-cenario-sem-dados-hoje`. Na V8 navegável, use os cenários "Dia em andamento", "Primeiro uso" e "Sem dados".
- Regras de `.docs/roadmap.md`: arquitetura, D1, D3, D6, D7 e as correções B1, B2, B3, B4, B7, B10.
- Usa `@aether/domain` (etapa 1).

## Objetivo
O jogador abre o app, escolhe o nome no primeiro acesso, vê a tela Hoje com sua identidade e o resumo do dia, e gerencia as quests de qualquer dia ou sem data. Concluir dá XP e atualiza nível e Rank.

## Entidades e campos (Prisma, nomes em inglês)
| Model | Campos |
|---|---|
| `Player` (linha única, `id = 1`) | `name` (1–38, padrão "Jogador"), `onboarded` (bool), `since` (dia), `lastDay` (dia?), `highestLevel` (int, 1), `highestRank` (int, 0), `equippedTitle` (int?), `frame` (int, 0), `nameEffect` (bool), preferências: `focusMode` (0), `focusMin` (25), `shortBreakMin` (5), `longBreakMin` (20), `longBreakEvery` (4), `availableMin` (0 = não informado), `dailyGoalMin` (0), `restDays` (int[], `[0]`), `weekStart` (1 = segunda), `soundOn` (false), `volume` (65), `soundPrefs` (Json), `reducedMotion` (bool), `background` (0) |
| `Category` | `name` (1–40), `color` (`#rrggbb`), `icon` (nome de ícone do Aether), `archived`, `position` |
| `ActivityType` | `name` (1–40), `archived`, `position` |
| `ImpedimentReason` | `name` (1–40), `archived`, `position` |
| `Quest` | `title` (1–200), `description` (≤2.000), `reference` (≤500), `date` (dia?, nulo = sem data), `estimateMin` (int?, 1–1.440), `categoryId?`, `typeId?`, `priority`, `delivery`, `attribute` (`auto`/`STR`/`INT`/`FE`/`none`), `earnedAttribute?` (congelado na conclusão), `doneOn?` (dia), `doneAt?`, `cancelled`, `removedAt?` (exclusão lógica), `xpBase?` (congelada na primeira atividade), `position`, `createdOn` (dia), `seriesId?`, `occasion?` (para a etapa 3) |
| `QuestMove` | `questId`, `from?`, `to?`, `on` (dia da operação), `estimateMin?`, `priority`, `reasonId?`, `note` (≤2.000), `kind` (`reschedule` \| `completion`) |
| `DayPlan` | `day` (id), `priorityIds` (int[]), `rest`, `dailyGoalMin`, `availableMin`, `lockedAt` |

Seed (`prisma/seed.ts`, idempotente): o `Player` vazio, as 9 categorias iniciais, os 6 tipos e os 12 motivos do `@aether/domain`. O app começa vazio, no nível 1 (D8).

## Regras de negócio
1. **Hoje** vem da API (`today` no fuso `APP_TIMEZONE`). A web percebe a virada do dia sem recarregar a página (D7): passa a mostrar o novo dia; se houver diálogo aberto, espera ele fechar.
2. **Primeiro acesso:** depois de fechar as boas-vindas, se `onboarded` for falso, abrir "Primeiro acesso" ("Como quer ser chamado?", máx. 38, placeholder Jogador; Continuar / Usar provisório). Qualquer saída marca `onboarded`.
3. **Boas-vindas:** a contagem é das quests de hoje não concluídas, não canceladas e não removidas (substituir o `pending={0}` da casca).
4. **Prioridades:** no máximo 3 por dia, contando as não canceladas e não removidas. Quest sem data não pode ser prioridade ("Defina uma data para priorizar"). Ao mover uma prioridade para um dia cheio, a quest é mantida e perde a prioridade, com aviso.
5. **Plano fixado (`DayPlan`):** na primeira atividade do dia (primeira conclusão, sessão de foco ou registro de tempo naquele dia), grava as prioridades originais, descanso, meta diária e tempo disponível daquele momento. Mudanças posteriores não alteram o plano (D6).
6. **XP base** (`xpBase`) congela na primeira atividade da quest (conclusão aqui; foco na etapa 4) e não sobe se a estimativa mudar depois.
7. **Concluir:** grava `doneOn = hoje` e `doneAt`, congela o atributo. Se a quest estava em outro dia ou sem data, ela vem para hoje com um movimento `kind = completion` (**B3**: não é adiamento, não tira prioridade). **Desfazer** devolve a data anterior (a do último movimento `completion`, que é apagado) e reabre.
8. **B4:** com a quest concluída, Prioridade e Entrega ficam bloqueadas no editor e nos atalhos ("Desfaça a conclusão para alterar").
9. **Reagendar** (outro dia, amanhã, sem data) grava `QuestMove` `reschedule` com origem, destino, dia da operação, estimativa, prioridade, motivo e nota opcionais. O tempo e o histórico continuam ligados à quest.
10. **Cancelar** encerra sem conclusão (reversível por Reabrir). **Remover** é exclusão lógica (`removedAt`), com confirmação quando a quest tiver tempo registrado ou movimentos ("histórico relevante"). **Duplicar** cria uma quest independente, sem histórico, mesma data. **Organizar** sobe/desce dentro da lista do dia.
11. **Progresso do jogador:** `GET /api/player/progress` monta os fatos e chama o `ledger` do `@aether/domain` (sem conquistas ainda: a etapa 7 acrescenta). A resposta traz XP total, nível, excedente, Rank, próximo Rank e XP do dia. `highestLevel`/`highestRank` sobem quando o nível/Rank supera o maior já visto (D5).
12. **B1/B2/B10/B7:** toda mutação mostra o erro em português (dentro do diálogo aberto com `fail`, senão `toast`) e permite repetir; validações de tamanho com `maxlength` na tela e mensagem da API com código (`QUEST_TITLE_REQUIRED`, `QUEST_PRIORITY_LIMIT`, `QUEST_PRIORITY_NEEDS_DATE`, `QUEST_DONE_LOCKED`, `QUEST_NOT_FOUND`...). O cliente HTTP traduz falha de rede para "Não foi possível falar com o servidor local. Verifique se o Aether está rodando.".

## API (prefixo `/api`)
`GET /player` (dados + `today`), `PATCH /player` (nome, onboarded), `GET /player/progress`, `GET /catalog` (categorias, tipos, motivos ativos e arquivados), `GET /quests?day=YYYY-MM-DD | ?undated=true`, `POST /quests`, `PATCH /quests/:id`, `POST /quests/:id/complete`, `POST /quests/:id/undo`, `POST /quests/:id/cancel`, `POST /quests/:id/reopen`, `POST /quests/:id/move` (destino, motivo, nota), `POST /quests/:id/duplicate`, `POST /quests/:id/reorder` (up/down), `DELETE /quests/:id` (lógico), `GET /quests/:id` (detalhes com movimentos). `GET /days/:day/summary` (foco, quests x/y, prioridades x/y, XP do dia, previsto vs. disponível, sem estimativa).

## Telas
- **Hoje** (`/`), mesma marcação do `home()` da V8: identidade compacta (emblema do Rank em SVG — porte o desenho dos emblemas de `profile.js` para `components/aether/emblems.tsx` —, nome, título equipado, nível, barra de XP com XP restante); navegação de dias (anterior/próximo, nome do dia, Amanhã, menu de calendário, Sem data); Nova quest; faixa de resumo (Foco, Quests, Prioridades, XP do dia); painel Missões diárias com grupos Prioridades / Outras quests, contadores, prévia de XP e atributo por linha, ações (concluir, prioridade, foco — o botão de foco fica para a etapa 4 —, menu ⋯); rodapé com "Plano original · x/y prioridades", previsto vs. disponível e aviso de excesso. O painel de foco e a revisão diária entram nas etapas 4 e 5: deixe o espaço do layout como no print.
- **Editor de quest** (diálogo, mesma marcação de `editQuest`): título obrigatório e campos opcionais sob demanda (data, estimativa, categoria, tipo, referência, descrição, entrega, prioridade, atributo com Automático/manual/Sem atributo e prévia de XP). Recorrência fica na etapa 3 (deixe o lugar).
- **Detalhes da quest** (diálogo de `detail`): categoria, tipo, situação, datas, estimativa · foco, prioridade, entrega, XP previsto, atributo, ações (Concluir, Editar, Tempo manual — etapa 4 —, Reagendar, Entrega, Duplicar) e "Organizar e gerenciar" (subir, descer, cancelar, remover, histórico de datas).
- **Sem data** e **Amanhã**/outro dia: mesma tela com o dia escolhido.
- **Estado vazio** com saída clara, como no cenário Primeiro uso.

## Fora do escopo
Recorrência (3), foco e tempo manual (4), encerramento do dia (5), conquistas e eventos (7), sons (11), foco absoluto (13).

## Critérios de aceite
- **QUANDO** o app abre pela primeira vez **ENTÃO** aparecem as boas-vindas com "Nenhuma missão pendente hoje." e, ao fechar, "Primeiro acesso"; o nome escolhido aparece na identidade.
- **QUANDO** o jogador cria uma quest só com o título **ENTÃO** ela aparece em Outras quests de hoje; reaberta no editor, a prévia mostra 20 XP.
- **QUANDO** tenta salvar sem título **ENTÃO** vê o erro dentro do diálogo e nada é criado.
- **QUANDO** marca a 4ª prioridade do dia **ENTÃO** vê "No máximo 3 prioridades por dia" e a quest não vira prioridade.
- **QUANDO** conclui a primeira prioridade (única do dia, sem estimativa) **ENTÃO** a faixa mostra Prioridades 1/1 e XP do dia +60, e o nível/XP da identidade atualizam.
- **QUANDO** desfaz essa conclusão **ENTÃO** o XP do dia volta a 0 e a quest volta a pendente.
- **QUANDO** conclui hoje uma quest que estava sem data **ENTÃO** ela aparece concluída hoje, o histórico não mostra adiamento e desfazer a devolve para Sem data.
- **QUANDO** abre o editor de uma quest concluída **ENTÃO** Prioridade e Entrega estão desabilitadas.
- **QUANDO** reagenda uma quest para amanhã com motivo **ENTÃO** ela sai de hoje, aparece em Amanhã e o histórico mostra origem, destino e motivo.
- **QUANDO** remove uma quest com histórico **ENTÃO** é pedida confirmação e ela some das listas (continua no banco com `removedAt`).
- **QUANDO** a API está fora do ar e o jogador salva uma quest **ENTÃO** vê a mensagem em português dentro do diálogo, e o diálogo continua aberto com o que foi digitado.
- **QUANDO** o título tem mais de 200 caracteres **ENTÃO** o campo não aceita (maxlength) e a API recusa com `VALIDATION_ERROR`.
- **QUANDO** o jogador troca de tela e volta **ENTÃO** as boas-vindas não reaparecem.
- A tela Hoje, o editor e os detalhes ficam visualmente iguais aos prints de referência (comparação feita na revisão).

## Implementação
- Padrão nb: módulos `player`, `catalog`, `quests`, `days` na API; `features/today`, `features/quests` na web. Skills: backend-patterns, frontend-patterns, prisma-data, review.
- Testes unitários dos services (regras 4–10) e testes de tela dos critérios acima (`apps/web/e2e/today.spec.ts`), sem localizar por classe CSS.
