# Foco (Pomodoro, cronômetro e tempo manual)

## Contexto
Sistema de foco da tela Hoje (anexo 3 e seção 2 "Concentração" do `PROJETO.md`). Na V8: `web/src/focus.js` (`startRun`, `pauseRun`, `stopRun`, `endRun`, `selectTask`, `pickTask`, `modes`, `focusPanel`, `tick`, `runMenu`, Esc), `quests.js` (`manual`, `sessionRow`, `sessionDetail`), `today.js` (`currentBlock`) e a recuperação em `controller.js`. Decisão D7 e correções B5, B8, B11, B14, B17, B19 de `.docs/roadmap.md`. Depende da etapa 2.

Prints: `02-hoje` (painel Modo foco em curso), `09-foco-tempo-manual`, `10-foco-menu-sessao`, `11-foco-modo-reduzido`, `16-foco-pausado`, `65-cenario-conquista-epica-tempo-manual`.

## Objetivo
Iniciar, pausar, retomar, estender, trocar de quest, fazer intervalo, encerrar ou descartar uma sessão de foco ligada a uma quest; registrar tempo manual; o tempo registrado alimenta o resumo do dia e o progresso. A sessão sobrevive a recarga, fechamento da aba e virada do dia.

## Entidades e campos
| Model | Campos |
|---|---|
| `FocusSession` | `questId`, `day` (dia), `startedAt`, `endedAt` (DateTime), `plannedSec` (0 = livre/manual), `effectiveSec`, `pausedSec`, `pauses`, `manual` (bool), `interrupted` (bool: encerrada antes do limite pelo jogador), `note` (≤2.000), `categoryId?` e `typeId?` (cópia do momento) |
| `ActiveRun` (linha única) | `questId`, `day`, `mode` (0 Clássico, 1 Deep Work, 2 Imersão, 3 Personalizado, 4 Cronômetro livre), `isBreak`, `limitSec` (0 = sem limite), `startedAt`, `resumedAt?` (null se pausada), `spentSec` (acumulado até `resumedAt`), `pausedSec`, `pauses`, `pausedAt?`, `cycle` (int), `checkpointAt` |

## Regras de negócio
1. **Uma sessão ativa por vez** (`ActiveRun` único). O relógio calcula o tempo pela diferença de marcas de tempo (nunca contando ticks), com atualização visual a cada 250 ms.
2. **Modos:** Clássico 25+5, Deep Work 50+10, Imersão 90+15, Personalizado (`focusMin` + `shortBreakMin`), Cronômetro livre (progressivo, intervalo manual). Pausa longa de `longBreakMin` a cada `longBreakEvery` ciclos completos. O modo escolhido vira o padrão (`focusMode`).
3. **Iniciar** fixa o plano do dia (`DayPlan`, etapa 2) e congela a `xpBase` da quest. Só quests pendentes de hoje.
4. **Fim do ciclo** (tempo atingiu o limite): encerra como concluída (`interrupted = false`), soma 1 ao ciclo e **não** conclui a quest. Mostra o resultado da sessão.
5. **Encerrar antes do limite** grava `interrupted = true`. **Descartar** apaga a sessão sem registrar tempo.
6. **Estender 5 min** soma 300 s ao limite.
7. **Intervalo** (curto ou longo) não gera tempo produtivo; "Pular intervalo" encerra. **B11:** o ciclo zera depois da pausa longa e na virada do dia.
8. **B5 · Trocar tarefa:** pede confirmação ("Salvar o tempo atual e selecionar X?"); grava a parte anterior como sessão **não interrompida** e continua o foco na nova quest sem parar o relógio (mesmo modo, limite restante preservado).
9. **Concluir a quest durante o foco** fecha antes o tempo da sessão e depois conclui.
10. **Persistência e recuperação:** checkpoint no início, a cada alteração, a cada 10 s e quando a aba fica oculta ou fecha (**B17**: `keepalive`/`sendBeacon` no `visibilitychange`/`pagehide`). Ao abrir de novo, a sessão volta **pausada**, contando só até o último checkpoint confirmado (o tempo fora do app não entra). Depois das boas-vindas aparece "Sessão recuperada" com o tempo registrado e as ações Retomar (só se for do mesmo dia), Encerrar e Corrigir (abre o tempo manual preenchido; cancelar a correção mantém a sessão pausada).
11. **B8:** se, na recuperação, o tempo já tiver atingido o limite, a sessão é encerrada como concluída (`interrupted = false`) e o ciclo avança, em vez de voltar em 00:00.
12. **D7 · Virada da meia-noite com sessão rodando:** divide em duas sessões — até 23:59:59 no dia anterior e o restante no novo dia —, sem parar o relógio na tela; o plano do novo dia é fixado. Sessão **pausada** de um dia anterior: Retomar não aparece; Encerrar ou Corrigir.
13. **Tempo manual:** quest (pendentes até hoje, mais a atual), data (≤ hoje), duração em minutos (1–1.440), início opcional e observação. Sem início, encaixa no primeiro horário livre a partir das 07:00. **B14:** sessões do mesmo dia não se sobrepõem (contando a sessão em curso); conflito → "O horário coincide com outra sessão ou excede o dia. Ajuste o início em Horário e observação.". Registros manuais entram no tempo efetivo e ficam separados nas análises.
14. **Modo reduzido:** só tarefa, cronômetro, controles e progresso (classe `mini` no body); "Sair do modo foco" e "Pausar ondas/Ativar ondas". Esc sai do modo reduzido.
15. **Relógio no cabeçalho:** com sessão ativa e fora da tela Hoje, o cabeçalho mostra o tempo (`#navtime`); clicar volta para Hoje.
16. **B19:** quest inexistente aparece como "Quest removida" sem quebrar a tela.

## API
`GET /focus/run`, `POST /focus/run` (start: questId, mode, isBreak), `POST /focus/run/pause`, `POST /focus/run/resume`, `POST /focus/run/extend`, `POST /focus/run/switch` (questId), `POST /focus/run/finish` (`auto` bool), `DELETE /focus/run` (descartar), `POST /focus/run/checkpoint` (aceita `sendBeacon`), `GET /focus/sessions?day=` e `?questId=`, `POST /focus/sessions` (manual), `PATCH /focus/sessions/:id`, `DELETE /focus/sessions/:id`. O resumo do dia (`/days/:day/summary`) e o progresso passam a somar as sessões.

## Telas
- Painel **Modo foco** em Hoje, mesma marcação de `focusPanel` e `currentBlock`: estado (Em foco/Pausado/Descanso) com troca de quest, título, categoria, XP previsto e atributo, dígitos, trilho, fase, Iniciar/Pausar/Retomar, Encerrar/Pular intervalo, ⋯ (Sessão atual: Estender 5 min, Trocar tarefa, Intervalo agora, Descartar sessão), Tempo manual, Modo reduzido; seletor de modo (pill) quando parado. O botão "Foco absoluto" fica visível e só passa a funcionar na etapa 13.
- Ícone de foco nas linhas da lista (etapa 2 deixou o lugar) e marcação "EM FOCO" na linha ativa.
- Diálogos: Escolher quest, Modo de foco, Trocar de quest, Sessão atual, Registrar tempo, Sessão recuperada, resultado da sessão.
- Detalhes da quest: lista de sessões com abrir/editar/remover registro (`sessionRow`, `sessionDetail`).
- **Configurações → Foco** (o diálogo de Configurações nasce aqui, com a aba Foco; as outras abas entram nas etapas 6, 11 e 12): modo padrão, minutos de foco e intervalos, pausa longa e frequência, tempo disponível por dia, meta diária de foco, dias de descanso, primeiro dia da semana. Mesma marcação de `preferences.js` (aba 0) e print `47-config-foco`.

## Fora do escopo
Foco absoluto (13), sons (11), eventos de conquista (7).

## Critérios de aceite
- **QUANDO** o jogador inicia o foco Clássico numa quest **ENTÃO** o painel mostra "Em concentração", os dígitos descem de 25:00 e a linha da quest mostra EM FOCO.
- **QUANDO** pausa e retoma **ENTÃO** o tempo pausado não entra no tempo efetivo.
- **QUANDO** recarrega a página com o foco rodando **ENTÃO** depois das boas-vindas aparece "Sessão recuperada" e a sessão está pausada com o tempo até o último checkpoint.
- **QUANDO** troca de quest durante o foco **ENTÃO** o relógio continua, a quest anterior ganha uma sessão não interrompida e a nova fica EM FOCO (B5).
- **QUANDO** o limite é atingido (use o relógio controlado do Playwright) **ENTÃO** a sessão é registrada como concluída, a quest continua aberta e o ciclo avança.
- **QUANDO** encerra antes do limite **ENTÃO** a sessão fica marcada como interrompida.
- **QUANDO** registra 30 min manuais num horário que coincide com outra sessão **ENTÃO** vê a mensagem de conflito dentro do diálogo e nada é gravado.
- **QUANDO** registra 30 min manuais válidos **ENTÃO** o resumo do dia soma 30 min ao Foco.
- **QUANDO** a sessão cruza a meia-noite rodando (relógio controlado) **ENTÃO** existem duas sessões, uma em cada dia, a tela mostra o novo dia e o relógio não parou (D7).
- **QUANDO** está no Dashboard com foco ativo **ENTÃO** o cabeçalho mostra o tempo; clicar volta a Hoje.
- **QUANDO** está no modo reduzido e aperta Esc **ENTÃO** volta ao painel normal.
- O painel e os diálogos ficam iguais aos prints de referência.

## Implementação
Módulo `focus` na API (service com as regras e testes unitários de 1–13, incluindo a divisão na meia-noite e a recuperação além do limite); `features/focus` na web com um provider do cronômetro no layout (o relógio sobrevive à troca de tela). Testes de tela em `apps/web/e2e/focus.spec.ts` com `page.clock`. `risk: high` (perda de tempo registrado).
