# Tempos do build-loop · release/1.0.0 (linha de base)

Medição do primeiro loop, antes das melhorias da retrospectiva (`loop-release-1.0.0.md`). Serve de base para comparar com os loops seguintes.

## Fontes e como ler

| Medida | Fonte | Precisão |
|---|---|---|
| Tempo de parede da tarefa | `startedAt`/`finishedAt` em `.nb/loop/state.json`, do `start` ao `integrate` | exato |
| Implementador | duração informada pelo agente ao terminar, somada em todas as rodadas | ±1 min |
| Revisor | duração informada pelo agente | ±1 min |
| Verificação | tempo das etapas do `loop.mjs verify` (tipos, migrations, lint, unitários, integração, build e testes de tela) | ±0,5 min |

- As partes não somam exatamente o tempo de parede. Às vezes rodaram ao mesmo tempo (por exemplo, o implementador investigando enquanto uma verificação rodava). O resto é intervalo entre passos (orquestrador, troca de branch).
- O planejamento antes do loop (auditoria, roteiro, 13 prompts, casca visual) não foi cronometrado.
- Horários em UTC. O loop começou às 01:39 UTC de 19/12/2026 (22:39 de 18/12 em Brasília).

## Por tarefa

| Tarefa | Parede | Implementador | Revisor | Verificação | Revisões | Verif. com falha | Retrabalho (min) |
|---|---|---|---|---|---|---|---|
| 01 · Domínio | 9 | 7 | 1 | 0,5 | 1 | 0 | 0 |
| 02 · Hoje e quests | 45 | 30 | 7 | 6 | 3 | 0 | ~17 |
| 03 · Recorrência | 39 | 24 | 4,5 | 9 | 3 | 0 | ~15 |
| 04 · Foco | 63 | 49 | 5 | 8,5 | 2 | 0 | ~15 |
| 05 · Encerramento do dia | 82 | 73 | 3,5 | 12 | 1 | 1 | ~40 |
| 06 · Categorias e metas | 113 | 106 | 2 | 20 | 2 | 1 | ~60 |
| 07 · Conquistas | 45 | 34 | 2,5 | 8 | 1 | 0 | 0 |
| 08 · Perfil | 64 | 40 | 2 | 23 | 1 | 1 | ~35 |
| 09 · Dashboard · Visão geral | 44 | 28 | 2,5 | 12,5 (+ 1 rodada descartada) | 1 | 0 | ~5 |
| 10 · Dashboard · Execução e Diagnóstico | 36 | 20 | 2 | 13,5 | 1 | 0 | 0 |
| 11 · Configurações e sons | 83 | 45 | 5 | 33 | 2 | 0 | ~25 |
| 12 · Backup | 117 | 55 | 4 | 58 (1 falha real) | 2 | 1 | ~50 |
| 13 · Foco absoluto | 217 | 45 | 6 | 160 (3 cortes por tempo, 1 falha por carga, 2 passaram) | 3 | 4 | ~170 |
| **Total 01–07** | **396 (6h36)** | **323** | **25,5** | **64** | **13** | **2** | **~147** |

Retrabalho é o tempo das rodadas além da primeira: correções pedidas pela revisão, verificações que falharam e investigação de testes instáveis. É estimativa.

## Evolução da verificação (só build e testes de tela)

| Tarefa | Testes de tela | Duração |
|---|---|---|
| 01 | 3 | 17 s |
| 02 | 15 | 93–117 s |
| 03 | 22 | 163–170 s |
| 04 | 37 | 231–246 s |
| 05 | 47 | 300 s |
| 06 | 55 | 352–359 s |
| 07 | ~64 | 452 s |
| 08 | 75 | 606–696 s |
| 09 | 92 | 747 s |
| 10 | 114 | 806 s |
| 11 | 126 | 891–1070 s |
| 12 | 135 | 987–1196 s |
| 13 | 147 | ~1560 s estimado (cortado em 1200 s no teste 115) |

A suíte roda inteira, em série, a cada verificação. O custo cresce com o projeto e se repete a cada rodada de retrabalho.

## Para onde foi o tempo (tarefas 01–07)

| Categoria | Minutos | % da parede |
|---|---|---|
| Implementação na primeira rodada | ~176 | 44% |
| Retrabalho (correções, falhas, investigação de testes instáveis) | ~147 | 37% |
| Verificação | ~64 | 16% (parte sobreposta) |
| Revisão | ~25 | 6% |

O que mais pesou:
- **Retrabalho, 37%.** Vem de três fontes:
  - 7 reprovações, das quais 2 foram regressões criadas pela própria correção;
  - cerca de 1h40 investigando testes de tela instáveis nas tarefas 05, 06 e 08;
  - testes rodados em dobro, pelo implementador e depois pela verificação.
- **Verificação crescente.** Cada rodada extra de retrabalho paga de novo a suíte inteira, que já passa de 10 min.

## Efeito das primeiras melhorias (a partir da etapa 9)

Na etapa 9 entraram o checklist do implementador (autorrevisão com `nb:review`, só os specs da etapa, conferência visual) e o `resetDb()` total. Resultado: aprovada na primeira revisão, sem falha de teste instável e 44 min de parede, contra 57 min de média nas etapas 1 a 7. O único desperdício foi o processo de teste deixado em segundo plano.

## Metas para o próximo loop

| Indicador | Linha de base | Meta |
|---|---|---|
| Parede média por tarefa | 57 min | ≤ 40 min |
| Retrabalho / parede | 37% | ≤ 15% |
| Reprovações por tarefa | 0,86 | ≤ 0,4 |
| Verificações com falha por tarefa | 0,29 (todas por testes instáveis ou estado vazado) | 0 por instabilidade |
| Verificação no fim do projeto | ~10 min | ≤ 5 min (paralelismo ou verificação seletiva) |

## Registro para os próximos loops

Para comparar, repetir a mesma tabela "Por tarefa", com as mesmas fontes, num arquivo `loop-release-<versão>-tempos.md`.

Este arquivo é completado ao fim do loop com as tarefas 08 a 13.

## Total da release 1.0.0

- Do `start` da etapa 1 (19/12 01:39 UTC) ao fim da etapa 13 (19/12 17:38 UTC): **~16h de parede** para 13 etapas, sem contar a verificação final.
- Verificação final (`finish`): build e 148 testes de tela em 1093 s (~18 min), tudo passando.
- Etapas 9 e 10, já com o checklist novo, foram as mais rápidas (44 e 36 min). O que mais custou daí em diante foi a suíte de telas: nas etapas 11 a 13 a verificação passou de 15 para mais de 20 min por rodada, e cada reprovação ou corte por tempo repetia esse custo.
