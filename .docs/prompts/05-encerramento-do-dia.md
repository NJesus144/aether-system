# Encerramento do dia (revisão diária)

## Contexto
Anexo 4 e seção 2 (passos 5 e 6) do `PROJETO.md`. Na V8: `startReview` e `reviewStep` em `web/src/quests.js`, painel "Revisão diária" e "Resumo do dia" em `today.js`. Correções B7 de `.docs/roadmap.md`. Depende das etapas 2 e 4.

Prints: `02-hoje` (painel Revisão diária no canto inferior direito), `17/18-encerrar-dia`, `19-resumo-do-dia`.

## Objetivo
Em um a dois minutos, o jogador revê o resumo automático do dia, decide o destino de cada pendência com motivo opcional, faz a reflexão opcional e encerra o dia (+10 XP), com a opção de planejar amanhã.

## Entidades e campos
| Model | Campos |
|---|---|
| `DailyReview` | `day` (id), `rating?` (1–5), `wentWell`, `hindered`, `changeTomorrow` (≤2.000 cada), `closedAt` |
| `ReviewItem` | `reviewDay`, `questId`, `action` (`keep` \| `tomorrow` \| `date` \| `undated` \| `cancel`), `targetDay?`, `reasonId?`, `note` (≤2.000) |

## Regras de negócio
1. **Sessão em curso:** "Encerrar dia" com foco ativo pergunta "Salvar o tempo antes de revisar o dia?" (Encerrar e revisar / Voltar).
2. **Passo 1 · Resumo** (sem digitar nada que o sistema já sabe): planejadas, concluídas, pendentes, prioridades x/y, previsto · realizado, entregas, XP de hoje, foco por categoria. Continuar vai para Pendências (ou direto para a Reflexão se não houver).
3. **Passo 2 · Pendências:** para cada quest pendente de hoje: Destino (Manter pendente, Amanhã, Escolher data — futura obrigatória, "Escolha uma data futura." —, Sem data, Cancelar), Motivo (motivos ativos, opcional) e Observação. "Aplicar o primeiro motivo a todas" quando houver mais de uma. Voltar preserva as escolhas.
4. **Passo 3 · Reflexão opcional:** avaliação 1–5 ou "Sem avaliação" e as três perguntas. Nenhuma é obrigatória.
5. **Encerrar dia · +10 XP:** numa transação: fixa o plano do dia se ainda não estiver fixado; aplica os destinos (Amanhã/Data/Sem data viram `QuestMove` `reschedule` com motivo e nota; Cancelar cancela; Manter mantém) e grava um `ReviewItem` para cada pendência com motivo/nota; grava a `DailyReview`. Os motivos alimentam o Diagnóstico.
6. O bônus de revisão (+10 XP) entra no `ledger` uma vez por dia com revisão. Encerrar de novo o mesmo dia **atualiza** a revisão (sem bônus duplicado).
7. Depois: diálogo "Dia encerrado" (Revisão registrada · +10 XP, quests de amanhã, tempo previsto) com Planejar amanhã (abre Hoje no dia seguinte) / Depois.
8. **Resumo do dia** (link no rodapé das missões) mostra o mesmo resumo do passo 1 e, se houver, a revisão registrada; continua consultável depois do encerramento.
9. Os textos respeitam os limites de B7 (`maxlength` e validação na API).

## API
`GET /days/:day/review` (resumo + revisão existente + pendências), `PUT /days/:day/review` (avaliação, reflexões e decisões das pendências; aplica tudo na mesma transação).

## Telas
Painel "Revisão diária · Pendências e planejamento" com o botão Encerrar dia em Hoje; diálogos Encerrar dia, Pendências, Reflexão opcional, Dia encerrado e Resumo do dia, com a mesma marcação de `reviewStep` (diálogos largos, `statStrip`, `line`, `fold`, `.pending`).

## Fora do escopo
Lembretes ou encerramento automático.

## Critérios de aceite
- **QUANDO** o jogador abre Encerrar dia com 3 quests planejadas e 1 concluída **ENTÃO** o resumo mostra Planejadas 3, Concluídas 1, Pendentes 2.
- **QUANDO** envia uma pendência para Amanhã com o motivo "Cansaço" e encerra **ENTÃO** ela aparece em Amanhã, o histórico mostra o motivo e o XP do dia ganha +10.
- **QUANDO** escolhe "Escolher data" com uma data passada **ENTÃO** vê "Escolha uma data futura." no diálogo.
- **QUANDO** usa "Aplicar o primeiro motivo a todas" **ENTÃO** todas as pendências recebem o primeiro motivo.
- **QUANDO** encerra o dia duas vezes **ENTÃO** o bônus de revisão conta uma vez só.
- **QUANDO** encerra com foco rodando **ENTÃO** primeiro é perguntado se deve salvar o tempo.
- **QUANDO** abre Resumo do dia depois de encerrar **ENTÃO** vê o resumo e a reflexão registrada.
- Diálogos iguais aos prints de referência.

## Implementação
Módulo `reviews` na API (transação, testes unitários das regras 3–6); `features/review` na web; testes de tela em `apps/web/e2e/review.spec.ts`.
