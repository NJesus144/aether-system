# Retrospectiva do build-loop · release/1.0.0

Primeiro projeto construído com o `nb:build-loop` (13 etapas, uma por vez). Este arquivo registra os percalços do loop e o que mudar para os próximos. O objetivo é **ganhar tempo sem perder qualidade**.

Atualizado durante o loop. Os tempos são aproximados e contam implementação, verificação, revisão e retrabalho.

## Linha do tempo

| Etapa | Tempo | Revisões | Verificações com falha | O que pesou |
|---|---|---|---|---|
| 01 · Domínio | ~15 min | 1 | 0 | — |
| 02 · Hoje e quests | ~45 min | 3 | 0 | 2 reprovações; a segunda foi regressão criada pela correção da primeira |
| 03 · Recorrência | ~45 min | 3 | 0 | 2 reprovações; a segunda foi regressão criada pela correção da primeira |
| 04 · Foco | ~1h15 | 2 | 0 | concorrência (duplo clique gravava 2 sessões), recuperação ao recarregar |
| 05 · Encerramento do dia | ~1h45 | 1 | 1 | teste de tela instável, conferência visual esquecida, processos de teste concorrentes |
| 06 · Categorias e metas | ~2h15 | 2 | 1 | teste instável (relógio) e investigação longa; tipos arquivados no editor |
| 07 · Conquistas | ~50 min | 1 | 0 | — |
| 08 · Perfil | ~1h05 | 1 | 1 | estado vazando entre arquivos de teste; criado `resetDb()` total |
| 09 · Dashboard · Visão geral | ~45 min | 1 | 0 (1 rodada descartada) | Playwright do implementador em segundo plano colidiu com o verify |
| 10 · Dashboard · Execução e Diagnóstico | ~36 min | 1 | 0 | — |
| 11 · Configurações e sons | ~1h25 | 2 | 0 | som de nível não tocava (estado lido antes do render) |
| 12 · Backup | ~2h | 2 | 1 | diálogo sumia após restaurar; achada a causa da recarga das boas-vindas (route-cache de outro build) |
| 13 · Foco absoluto | ~3h35 | 3 | 4 (3 por tempo, 1 por lentidão sob carga) | suíte de telas passou do limite de 20 min do script; processos órfãos após o corte; 2 reprovações pelo mesmo comportamento (fechar o cabeçalho ao navegar) |

## Percalços

### 1. Correções que criam regressões
- **O que aconteceu.**
  - Etapa 2: o achado era a faixa de prioridades. A correção quebrou o rodapé "Plano original", que lia o mesmo campo.
  - Etapa 3: o achado era a recuperação lenta das séries. A correção, gerar em lote, passou a contar prioridades em dobro.
- **Custo.** Uma rodada inteira por caso (implementação, verificação e revisão), uns 20 a 30 min. E uma delas consumiu a última revisão disponível.
- **Causa.** O implementador corrige o ponto apontado e não procura os outros usos do que mudou.
- **Melhoria.**
  - Na correção, o implementador lista todos os lugares que leem o campo ou a função alterados e confere cada um.
  - Antes de entregar, roda `nb:review` sobre o próprio diff.
  - Para a skill: incluir esse passo nas instruções do `nb:implementer` ao corrigir.

### 2. Concorrência descoberta só na revisão
- **O que aconteceu.**
  - Etapa 4: dois cliques em "Encerrar", ou um checkpoint junto com uma pausa, gravavam a sessão duas vezes.
  - Nas etapas 5 e 7 isso foi evitado desde o início porque o pedido já avisava.
- **Causa.** O prompt da feature não dizia que mutações podem chegar em paralelo (duplo clique, abas, eventos do navegador).
- **Melhoria.**
  - Para a `nb:feature-brief`: toda etapa com mutação que grava histórico ou XP leva uma regra e um critério de aceite de "duas chamadas simultâneas gravam uma vez", e o padrão de trava (`pg_advisory_xact_lock` por recurso, dentro da transação).
  - Para a `nb:backend-patterns`: documentar esse padrão.

### 3. Desempenho em recuperação e lotes
- **O que aconteceu.** Etapa 3: a recuperação de dias sem abrir o app fazia 2 ou 3 consultas por série e por dia numa só transação. Com meses parado, estouraria o tempo limite para sempre e o app não abriria mais.
- **Melhoria.** Para a `nb:backend-patterns`: rotina de recuperação ou catch-up com custo fixo por chamada (`createMany`, `groupBy`), mais um teste que conta as chamadas ao repository.

### 4. Testes de tela instáveis (o maior desperdício)
- **O que aconteceu.**
  - Relógio: a página rodava em tempo real e a API ficava congelada. Em máquina lenta, o contador já tinha andado. Corrigido com `setFixedTime` no `controlClock` (etapa 6).
  - Estado vazando entre arquivos: cada spec limpava só as tabelas que conhecia. Com tabelas novas (conquistas, metas), dados de um teste mudavam o XP de outro (etapa 8: +75 em vez de +50).
  - Recarga completa ao trocar de tela, fazendo as boas-vindas reaparecerem (etapas 5, 6 e 12). **Causa achada na etapa 12:** o `next start` grava páginas regeneradas em `.next/server/route-cache`, que o Next prefere às do build e que o cache do turbo não apaga. O HTML vinha de um build antigo e o RSC do atual; com ids de build diferentes, o cliente fazia navegação completa. Corrigido apagando `route-cache` depois do build em `scripts/test-ui.mjs` (vale levar para o template da `nb:new-project`).
- **Custo.** Mais de 1h30 de investigação, mais verificações repetidas.
- **Melhoria.**
  - Para o template da `nb:new-project`: já trazer um `resetDb()` que esvazia todas as tabelas (lidas do catálogo do Postgres) e recria o seed antes de cada teste.
  - Para o template da `nb:new-project`: trazer um helper de relógio controlado que move API e página juntas.
  - Para a `testes-de-tela.md`: proibir limpeza parcial por tabela.

### 5. Processos de teste concorrendo com a verificação
- **O que aconteceu.**
  - Etapa 5: a verificação rodou ao mesmo tempo que o `test:ui` do implementador (prints da conferência visual). O banco `_test` e o `.next` são compartilhados, e isso gerou falhas falsas.
  - Um revisor deixou trabalho em segundo plano por cerca de 87 min.
- **Reincidência (etapa 9).** O implementador entregou com um `playwright test` ainda rodando em segundo plano, e o verify começou junto. Além disso, agentes de etapas já integradas (6 e 7) seguiam vivos "esperando trabalho em segundo plano" horas depois. O orquestrador parou tudo e rodou o verify de novo (~13 min perdidos).
- **Melhoria.**
  - Regra para os agentes: nunca deixar processo de teste em segundo plano ao entregar; testes sempre em primeiro plano. O revisor não roda `test:ui`.
  - Para o orquestrador: antes de cada `verify`, conferir `pgrep -af "playwright test"` e encerrar os agentes das etapas já integradas.
  - Para o script do loop: antes de verificar, recusar ou esperar se houver outro Playwright usando o mesmo banco (arquivo de trava).

### 6. Suíte completa rodada duas vezes
- **O que aconteceu.** O implementador rodava todos os testes de tela antes de entregar, e o `verify` rodava tudo de novo.
- **Custo.** A suíte cresce a cada etapa: 1,5 min na etapa 2, 10 min na etapa 8.
- **Melhoria.**
  - O implementador roda só os specs da etapa e os que tocou; a suíte completa fica para o `verify`. Aplicado a partir da etapa 8.
  - Para a skill: deixar isso escrito nas instruções do implementador.

### 7. Suíte de telas lenta e serial (LIMITAÇÃO ESTRUTURAL — resolver antes do próximo projeto grande)
- **O que aconteceu.** O `verify` roda o build e toda a suíte em série, a cada rodada, com 1 worker (banco compartilhado). A suíte cresce a cada etapa: 17 s na 1, ~10 min na 8, ~18 min na 11, 19 min 40 s na 12 e ~26 min na 13 (147 testes, ~10 s por teste).
- **Onde quebrou (etapa 13).** O `loop.mjs` tem `STEP_TIMEOUT_MS = 20 min` por passo. A etapa 13 passou desse limite três vezes seguidas sem nenhum teste falhando (parou no teste 115 de 147). Cada corte gastou uma das 6 verificações permitidas, e a verificação final (`finish`) também teria batido no limite.
- **Agravante.** O `spawnSync` com `timeout` mata só o shell; o `test-ui.mjs`, o Playwright, a API, o `next-server` e o Chromium continuam rodando órfãos. A rodada seguinte disputa a máquina com eles (carga 7 em 4 núcleos) e fica ainda mais lenta. Foi preciso matá-los à mão.
- **Paliativo aplicado.** O limite subiu para 45 min na cópia local do plugin (`build-loop/scripts/loop.mjs`, decisão do usuário). Isso só adia o problema: num projeto com mais telas a suíte passa de 45 min também.
- **Melhoria (obrigatória para o próximo loop).**
  - No plugin: o corte por tempo tem que matar a árvore de processos inteira (`detached` + `process.kill(-pid)`), e o limite deveria ser configurável em `tasks.json` ou proporcional ao número de testes.
  - Banco por worker do Playwright para rodar em paralelo (ex.: `<banco>_test_<worker>` criado no `globalSetup`); com 4 workers a suíte da etapa 13 cairia para ~7 min.
  - Ou o `verify` intermediário roda só os specs afetados, e a suíte completa roda no `integrate` e no `finish`.
  - Mudança estrutural: avaliar fora de um loop em andamento.

### 8. Conferência visual pulada
- **O que aconteceu.** Etapa 5: o implementador entregou sem comparar as telas com os prints de referência. O orquestrador pediu antes da verificação.
- **Melhoria.** Para projetos com fidelidade visual, o pedido de cada tarefa e o checklist do implementador exigem prints do Playwright comparados com `.docs/reference/screens/`, nas resoluções de referência.

### 9. Lacunas de especificação que viram reprovação
- **O que aconteceu.**
  - Etapa 6: a API passou a recusar tipo arquivado, mas o editor de quest continuava oferecendo e até usando como padrão.
  - Etapa 2: a regra de qual plano vale para a faixa de prioridades tinha ficado implícita no código da V8.
- **Melhoria.**
  - Para a `nb:feature-brief`: ao introduzir arquivamento ou desativação, listar todos os lugares que exibem a lista e exigir o filtro.
  - Ao portar regras de um original, citar a linha da referência para cada número exibido.

### 10. Comunicação com os agentes
- **O que aconteceu.**
  - Agentes que ficam "esperando o próprio trabalho em segundo plano" entregam o relatório antes da hora, e as respostas seguintes se perdem se não vierem por mensagem.
  - O relatório do revisor tem de ser gravado sem alteração em `parecer.md`, e as revisões anteriores ficam por conta do orquestrador (`parecer-N.md`).
- **Melhoria.**
  - Para o script: guardar automaticamente cada revisão como `review-N.md`. Ele já faz isso; o orquestrador pode passar esse caminho direto.
  - Para os agentes: responder sempre por mensagem e não deixar trabalho em segundo plano.

### 11. Detalhes de ambiente
- **Migrations.**
  - O `migrate dev` pede confirmação interativa quando cria um índice único; o implementador usou `migrate diff`.
  - Os timestamps gerados ficaram fora de ordem e tiveram de ser renomeados.
  - Para o script `loop.mjs migrate`: aceitar o aviso não interativo e gerar o timestamp depois da última migration.
- **`gh` não instalado no WSL.** O PR é aberto manualmente pelo usuário.
- **Estatística de linguagens no GitHub.** Os HTML da V8 em `.docs/reference` dominavam a contagem. Resolvido com `.docs/** linguist-documentation` no `.gitattributes`. Para a skill: incluir isso quando houver pasta de referência.

### 12. Template das skills acoplado a um visual (shadcn + Tailwind) que o projeto não usa
- **O que aconteceu.** A `nb:new-project` cria a base já com o visual padrão do nb: 20 componentes shadcn em `components/ui`, 4 em `components/shared` (`empty-state`, `error-state`, `page-header`, `theme-toggle`), a página `/design` (`features/design-system`, guia visual do tema shadcn), o bloco `nb:theme` no `globals.css`, `app/theme.ts`, `next-themes`, `class-variance-authority`, `radix-ui`, `tw-animate-css` e `shadcn/tailwind.css`. Neste projeto a decisão foi fidelidade total à V8 (CSS próprio em `styles/aether`, blocos em `components/aether`), e quase nada disso é usado.
- **Inventário no fim da release 1.0.0.**
  - `components/ui`: só `sonner` (Toaster) e `tooltip` (TooltipProvider) são usados, ambos em `app/providers.tsx`; `button` só é usado por outros componentes shadcn. Os outros 17 não têm uso.
  - `components/shared`: nenhum dos 4 é usado pelo app.
  - `/design` e `features/design-system`: só mostram o tema shadcn neutro, que não é o visual do app.
  - `next-themes` (`ThemeProvider` com tema fixo), `app/theme.ts` e o bloco `nb:theme` existem só para alimentar o tema shadcn; `lucide-react` só nos arquivos acima; `sonner` também em `lib/errors.ts` (`toast.error`), enquanto as telas usam `ui.toast` do Aether.
  - O `CLAUDE.md` gerado ainda diz "não edite o bloco `nb:theme` nem `app/theme.ts`", protegendo arquivos sem função.
- **Custo.** Confusão sobre o que é do app (o usuário perguntou se `/design` fazia parte), dependências e CSS a mais no bundle, regras do `CLAUDE.md` sobre arquivos mortos, e o risco de agentes usarem shadcn/Tailwind por estarem disponíveis (o utilitário `absolute` do Tailwind chegou a quebrar o layout na etapa 13).
- **Melhoria (skills `nb:new-project` e `nb:design-brief`).** As skills devem servir a qualquer projeto, não a um estilo:
  - Separar a base em núcleo (API, banco, cliente HTTP, TanStack Query, erros, testes) e camada visual opcional.
  - A `nb:new-project` pergunta (ou a `nb:design-brief` decide) qual camada visual instalar: shadcn + Tailwind (padrão atual), CSS próprio / design existente a portar, ou outra biblioteca. Só a escolhida é instalada.
  - Página `/design`, `components/shared`, `next-themes` e bloco `nb:theme` só vêm com a camada shadcn; em projeto com visual próprio, a `nb:design-brief` gera o guia a partir do design real (ou não gera).
  - O `CLAUDE.md` gerado lista só as regras dos arquivos que existem.
  - Um passo de limpeza (`--remove-ui-kit` ou equivalente) para projetos que mudam de visual depois de criados.

## Prioridade das melhorias para o próximo loop

1. `resetDb()` total e helper de relógio no template de testes de tela (itens 4 e 5).
2. Checklist do implementador: outros usos do que mudou, concorrência, filtros de arquivados, conferência visual, `nb:review` no próprio diff, só os specs afetados (itens 1, 2, 6, 8 e 9).
3. `feature-brief` gerando critérios de concorrência e de "onde a lista aparece" (itens 2 e 9).
4. Trava contra testes de tela simultâneos no script do loop (item 5).
5. **Paralelismo ou verificação seletiva da suíte de telas, e corte por tempo que mate a árvore de processos (item 7). Subiu para prioridade 1 depois da etapa 13: sem isso, projetos maiores não fecham o loop.**
6. Camada visual opcional no template da `nb:new-project` / `nb:design-brief`, para não instalar shadcn, Tailwind, `/design` e tema quando o projeto tem visual próprio (item 12).
