# release/1.0.0

Verificação final: lint, testes unitários, integração, build e testes de tela passaram.

## Concluídas
- **01-dominio** Domínio de progressão (packages/domain) — 1 revisão(ões), 0 falha(s) na verificação
  - 9e976aa build(domain): cria o pacote @aether/domain no monorepo e liga à api e à web
  - ea8a7fd feat(domain): adiciona datas no fuso, formatação (B18) e tabelas da V8
  - 28b1a35 feat(domain): adiciona o catálogo de 36 conquistas, os títulos e o cálculo de XP
  - 6d50688 feat(domain): porta o ledger de progressão com as correções B3 e D6
  - 6839ad2 feat(domain): adiciona requisitos e conquistas revogáveis (D4)
  - a26a5a1 feat(domain): adiciona recomendação de atributos e regras de recorrência
- **02-hoje-e-quests** Hoje e quests — 3 revisão(ões), 0 falha(s) na verificação
  - ce1e6aa feat(db): cria jogador, catálogo, quests, movimentos e plano do dia
  - 82e1813 feat(api): adiciona jogador, catálogo, quests, plano do dia e progresso
  - d5299aa feat(web): adiciona o emblema do Rank e os tipos gerados da API
  - 079fff1 feat(web): adiciona editor, detalhes e ações das quests
  - 71fc274 feat(web): adiciona a tela Hoje com primeiro acesso e boas-vindas reais
  - f814df2 test(web): cobre a tela Hoje, quests e o primeiro acesso
- **03-recorrencia** Recorrência — 3 revisão(ões), 0 falha(s) na verificação
  - 7ef6020 feat(db): cria a tabela de séries e a identidade única das ocorrências
  - c1fcaa3 feat(api): adiciona séries recorrentes com geração por demanda e recuperação
  - 2b535e9 feat(api): recorrência, escopo de edição, pular e encerrar série em quests
  - 4e96e54 feat(web): editor com repetição e ações de série nos detalhes
  - 668d446 test(web): cobre a recorrência de quests nas telas
- **04-foco** Foco, tempo manual e recuperação — 2 revisão(ões), 0 falha(s) na verificação
  - d18d295 feat(domain): adiciona as regras do cronômetro de foco e os horários no fuso do jogador
  - 7393f4a feat(db): cria as tabelas de sessões de foco e do cronômetro em curso
  - 1254b17 test(api): adiciona o relógio controlado da API para os testes de tela
  - c8190f5 feat(api): salva as preferências de foco e o ciclo do pomodoro no jogador
  - 9dc66ae feat(api): adiciona o foco com pausa, troca, virada do dia, recuperação e tempo manual
  - 452861d feat(web): cria o diálogo de Configurações com a aba Foco
  - bd2f4b0 feat(web): adiciona o painel Modo foco, os diálogos da sessão e o tempo manual
  - 2df9c38 test(web): cobre o foco, a recuperação, a troca de quest, a meia-noite e o tempo manual
- **05-encerramento-do-dia** Encerramento do dia — 1 revisão(ões), 1 falha(s) na verificação
  - 1d698a3 feat(db): cria as tabelas de revisões diárias e decisões das pendências
  - 980c244 feat(api): adiciona a revisão diária com encerramento do dia em transação
  - 527957a feat(web): substitui o encerramento provisório pelos diálogos de revisão e o Resumo do dia
  - e2f5b63 test(web): cobre o encerramento do dia, o bônus único e o foco em curso
- **06-categorias-e-metas** Categorias, tipos, motivos e metas semanais — 2 revisão(ões), 1 falha(s) na verificação
  - 1918f74 feat(db): cria a tabela de metas semanais
  - 06b8ea1 feat(domain): regras de metas semanais e ícones de categoria; metas em minutos no ledger
  - 74055ba feat(api): cadastro de categorias, tipos e motivos com arquivamento
  - 5d6fbf6 feat(api): metas semanais com versões, histórico e bônus de XP
  - ebeeb07 feat(api): recusa categoria, tipo e motivo arquivados em novos usos e filtra sessões por categoria
  - 9e95027 feat(web): abas Categorias, Metas e Outros das Configurações
  - 43584d1 test(web): cobre categorias, motivos e metas semanais nas Configurações
- **07-conquistas** Conquistas revogáveis e eventos de progresso — 1 revisão(ões), 0 falha(s) na verificação
  - 75cd314 feat(db): cria conquistas, eventos de progresso e o nível/Rank sincronizados do jogador
  - 9405dbf refactor(api): fatos do progresso leem na transação e quests somam pontos de atributo
  - 00a688d feat(api): reconciliação de conquistas revogáveis, eventos de progresso e títulos
  - 4f689ca build(domain): catálogo de conquistas fora do bundle da web (segredos ocultos)
  - bff0f20 feat(web): medalha de conquista e etiqueta de raridade nos emblemas do Aether
  - 4287e8c feat(web): fila de conquistas e promoção de Rank, avisos e Próxima conquista em Hoje
  - 1fd6c17 test(web): cobre conquistas revogáveis, nível, Rank, fila com foco e segredos
- **08-perfil** Perfil — 1 revisão(ões), 1 falha(s) na verificação
  - 799c1f0 feat(api): adiciona o módulo de perfil com resumo, coleção e atributos
  - 413a575 feat(web): adiciona a tela de Perfil com as cinco seções da V8
  - a788265 fix(web): cita a queda de nível no aviso de conclusão desfeita
  - 081f76b test(web): cobre o Perfil e o aviso de nível ao desfazer
  - 7aca70d test(web): isola cada spec de tela com resetDb em vez de limpezas parciais
- **09-dashboard-visao-geral** Dashboard · Visão geral — 1 revisão(ões), 0 falha(s) na verificação
  - 29fb2aa feat(domain): adiciona rótulos e formatação dos indicadores do Dashboard
  - e0c9588 feat(api): adiciona o módulo do Dashboard com períodos, análise e insights
  - 9a2c03f feat(web): adiciona a tela do Dashboard com a Visão geral e seus diálogos
  - 777d205 test(web): cobre período, filtros, calendário, insights e metas do Dashboard
- **10-dashboard-execucao-diagnostico** Dashboard · Execução e Diagnóstico — 1 revisão(ões), 0 falha(s) na verificação
  - 3492662 feat(api): lista sessões do foco por id para o Dashboard
  - 2259477 feat(api): adiciona as abas Execução e Diagnóstico do Dashboard
  - a2feb47 build(web): regenera os tipos da API do Dashboard
  - 58f2c6a feat(web): adiciona as abas Execução e Diagnóstico e ajustes da Visão geral
  - dc0d2b8 feat(web): abre o editor de meta na semana do período
  - c87ff3d test(web): cobre as abas Execução e Diagnóstico do Dashboard
- **11-configuracoes-e-sons** Configurações Visual e sons — 2 revisão(ões), 0 falha(s) na verificação
  - 1b00dc6 feat(api): aceita nome, movimento, cenário e preferências de som no jogador
  - 5e61e72 build(web): regenera os tipos da API do jogador
  - d07982c build(web): adiciona o Vitest para os testes unitários do web
  - 98be861 feat(web): adiciona o motor de som e a galeria de sons
  - af9235b feat(web): adiciona a aba Visual e abre Configurações pelos botões de som e engrenagem
  - 9fe9a57 feat(web): liga os eventos de foco, quests, progresso e perfil aos sons
  - 21287b1 test(web): cobre as abas Visual e Sons e os sons dos eventos
- **12-backup** Backup e exportação — 2 revisão(ões), 1 falha(s) na verificação
  - e4e650b fix(test): apaga as páginas regeneradas de outro build antes dos testes de tela
  - 1844d4d feat(db): adiciona as cópias de antes da restauração e a data do último backup
  - cce6725 refactor(api): junta as chaves das travas e aceita opções na transação
  - 77739b6 feat(api): aceita JSON de até 16 MB e responde o excesso em português
  - 28b6c44 feat(api): adiciona exportação JSON, CSV e Markdown e a restauração validada do backup
  - 4f768bd feat(web): adiciona a aba Backup com exportações, resumo e confirmação da restauração
  - 3bd5dfd test(web): cobre a ida e volta do backup, a recusa de arquivos e a atomicidade
- **13-foco-absoluto** Foco absoluto — 3 revisão(ões), 4 falha(s) na verificação
  - c35db14 feat(web): adiciona o Foco absoluto com transição, cabeçalho recolhido e Esc
  - 3e653a2 test(web): cobre o Foco absoluto (cabeçalho, Esc, movimento reduzido e clique duplo)

## Não entregues
Nenhuma.

## Leia o código antes do merge
- **01-dominio** Domínio de progressão (packages/domain) (risco alto)
- **04-foco** Foco, tempo manual e recuperação (risco alto)
- **07-conquistas** Conquistas revogáveis e eventos de progresso (risco alto)
- **12-backup** Backup e exportação (risco alto)

## Teste no app
### Domínio de progressão (packages/domain)
- [ ] QUANDO o jogador conclui a primeira e única prioridade, sem estimativa, num dia com plano fixado ENTÃO o ledger soma 20 (base) + 10 (prioridade) + 30 (plano completo) e o `reconcileAchievements` desbloqueia O Despertar e Precisão Absoluta (+25 cada), total 110 XP.
- [ ] QUANDO essa conclusão é desfeita ENTÃO `reconcileAchievements` revoga O Despertar e Precisão Absoluta e o total volta a 0 XP, nível 1 (D4, D5).
- [ ] QUANDO é refeita ENTÃO as duas são desbloqueadas de novo e o total volta a 110.
- [ ] QUANDO o foco acumulado passa de 30 min e depois uma sessão é removida, ficando abaixo ENTÃO Primeiro Cultivo continua obtida (permanente).
- [ ] QUANDO uma quest atrasada é concluída hoje (movimento `completion`) ENTÃO ela não conta como adiada nem para Rompedor de Correntes.
- [ ] QUANDO uma quest foi adiada em 3 datas distintas e concluída ENTÃO o segredo Rompedor de Correntes é satisfeito.
- [ ] QUANDO uma prioridade original foi cancelada ENTÃO o dia não é `full` e não ganha +30.
- [ ] QUANDO o XP total é 400 ENTÃO nível 2, excedente 0; QUANDO o nível é 10 ENTÃO Rank D.
- [ ] QUANDO `dur(3605)` ENTÃO `"1h 5s"`; `dur(3600)` → `"1h"`; `dur(0)` → `"0min"`.
- [ ] QUANDO `todayIn('America/Sao_Paulo', 2026-12-19T02:30:00Z)` ENTÃO `"2026-12-18"`.
- [ ] QUANDO uma série semanal começa numa quarta ENTÃO `occursOn` só é verdadeiro às quartas, a partir de `first`, antes de `until` e fora de `skip`.
- [ ] O catálogo tem 36 conquistas, 7 grupos e 15 títulos.
- [ ] `npm run build`, `npm test` e `npm run lint` na raiz passam com o pacote novo.

### Hoje e quests
- [ ] QUANDO o app abre pela primeira vez ENTÃO aparecem as boas-vindas com "Nenhuma missão pendente hoje." e, ao fechar, "Primeiro acesso"; o nome escolhido aparece na identidade.
- [ ] QUANDO o jogador cria uma quest só com o título ENTÃO ela aparece em Outras quests de hoje; reaberta no editor, a prévia mostra 20 XP.
- [ ] QUANDO tenta salvar sem título ENTÃO vê o erro dentro do diálogo e nada é criado.
- [ ] QUANDO marca a 4ª prioridade do dia ENTÃO vê "No máximo 3 prioridades por dia" e a quest não vira prioridade.
- [ ] QUANDO conclui a primeira prioridade (única do dia, sem estimativa) ENTÃO a faixa mostra Prioridades 1/1 e XP do dia +60, e o nível/XP da identidade atualizam.
- [ ] QUANDO desfaz essa conclusão ENTÃO o XP do dia volta a 0 e a quest volta a pendente.
- [ ] QUANDO conclui hoje uma quest que estava sem data ENTÃO ela aparece concluída hoje, o histórico não mostra adiamento e desfazer a devolve para Sem data.
- [ ] QUANDO abre o editor de uma quest concluída ENTÃO Prioridade e Entrega estão desabilitadas.
- [ ] QUANDO reagenda uma quest para amanhã com motivo ENTÃO ela sai de hoje, aparece em Amanhã e o histórico mostra origem, destino e motivo.
- [ ] QUANDO remove uma quest com histórico ENTÃO é pedida confirmação e ela some das listas (continua no banco com `removedAt`).
- [ ] QUANDO a API está fora do ar e o jogador salva uma quest ENTÃO vê a mensagem em português dentro do diálogo, e o diálogo continua aberto com o que foi digitado.
- [ ] QUANDO o título tem mais de 200 caracteres ENTÃO o campo não aceita (maxlength) e a API recusa com `VALIDATION_ERROR`.
- [ ] QUANDO o jogador troca de tela e volta ENTÃO as boas-vindas não reaparecem.
- [ ] A tela Hoje, o editor e os detalhes ficam visualmente iguais aos prints de referência (comparação feita na revisão).

### Recorrência
- [ ] QUANDO o jogador cria "Devocional" diária a partir de hoje ENTÃO ela aparece hoje e amanhã, uma vez em cada dia, mesmo navegando várias vezes.
- [ ] QUANDO cria uma série semanal com primeira data numa data que não é do dia da semana escolhido ENTÃO vê "A primeira data precisa coincidir com a frequência.".
- [ ] QUANDO cria uma série diária com primeira data há 3 dias ENTÃO os 3 dias passados já têm a ocorrência (B15).
- [ ] QUANDO conclui a ocorrência de hoje ENTÃO a de amanhã continua pendente.
- [ ] QUANDO pula a ocorrência de amanhã ENTÃO ela some de amanhã e não volta ao recarregar (B16).
- [ ] QUANDO edita "esta e as futuras" mudando o título a partir de amanhã ENTÃO amanhã e depois mostram o título novo, hoje mantém o antigo, e nenhum dia tem duas ocorrências.
- [ ] QUANDO edita "esta e as futuras" levando a data para um dia anterior à ocorrência ENTÃO nenhum dia fica com ocorrência duplicada (B9).
- [ ] QUANDO encerra a série na ocorrência de hoje ENTÃO amanhã não tem mais a quest e as concluídas antes continuam no histórico.
- [ ] QUANDO o app fica 3 dias sem abrir ENTÃO ao abrir, os 3 dias têm suas ocorrências (pendentes, no dia delas).

### Foco, tempo manual e recuperação
- [ ] QUANDO o jogador inicia o foco Clássico numa quest ENTÃO o painel mostra "Em concentração", os dígitos descem de 25:00 e a linha da quest mostra EM FOCO.
- [ ] QUANDO pausa e retoma ENTÃO o tempo pausado não entra no tempo efetivo.
- [ ] QUANDO recarrega a página com o foco rodando ENTÃO depois das boas-vindas aparece "Sessão recuperada" e a sessão está pausada com o tempo até o último checkpoint.
- [ ] QUANDO troca de quest durante o foco ENTÃO o relógio continua, a quest anterior ganha uma sessão não interrompida e a nova fica EM FOCO (B5).
- [ ] QUANDO o limite é atingido (use o relógio controlado do Playwright) ENTÃO a sessão é registrada como concluída, a quest continua aberta e o ciclo avança.
- [ ] QUANDO encerra antes do limite ENTÃO a sessão fica marcada como interrompida.
- [ ] QUANDO registra 30 min manuais num horário que coincide com outra sessão ENTÃO vê a mensagem de conflito dentro do diálogo e nada é gravado.
- [ ] QUANDO registra 30 min manuais válidos ENTÃO o resumo do dia soma 30 min ao Foco.
- [ ] QUANDO a sessão cruza a meia-noite rodando (relógio controlado) ENTÃO existem duas sessões, uma em cada dia, a tela mostra o novo dia e o relógio não parou (D7).
- [ ] QUANDO está no Dashboard com foco ativo ENTÃO o cabeçalho mostra o tempo; clicar volta a Hoje.
- [ ] QUANDO está no modo reduzido e aperta Esc ENTÃO volta ao painel normal.
- [ ] O painel e os diálogos ficam iguais aos prints de referência.

### Encerramento do dia
- [ ] QUANDO o jogador abre Encerrar dia com 3 quests planejadas e 1 concluída ENTÃO o resumo mostra Planejadas 3, Concluídas 1, Pendentes 2.
- [ ] QUANDO envia uma pendência para Amanhã com o motivo "Cansaço" e encerra ENTÃO ela aparece em Amanhã, o histórico mostra o motivo e o XP do dia ganha +10.
- [ ] QUANDO escolhe "Escolher data" com uma data passada ENTÃO vê "Escolha uma data futura." no diálogo.
- [ ] QUANDO usa "Aplicar o primeiro motivo a todas" ENTÃO todas as pendências recebem o primeiro motivo.
- [ ] QUANDO encerra o dia duas vezes ENTÃO o bônus de revisão conta uma vez só.
- [ ] QUANDO encerra com foco rodando ENTÃO primeiro é perguntado se deve salvar o tempo.
- [ ] QUANDO abre Resumo do dia depois de encerrar ENTÃO vê o resumo e a reflexão registrada.
- [ ] Diálogos iguais aos prints de referência.

### Categorias, tipos, motivos e metas semanais
- [ ] QUANDO o jogador cria a categoria "Música" com cor e ícone ENTÃO ela aparece nas opções do editor de quest.
- [ ] QUANDO tenta criar outra "Música" ativa ENTÃO vê "Já existe uma categoria com esse nome.".
- [ ] QUANDO arquiva "Música" ENTÃO ela some das opções de novas quests, mas quests antigas continuam mostrando "Música".
- [ ] QUANDO cria uma meta de 1h para AWS nesta semana e registra 1h de foco em AWS ENTÃO a meta mostra 100% e o XP do dia ganha +50, uma vez só.
- [ ] QUANDO edita a meta para 2h ENTÃO a semana passada continua avaliada com 1h e o histórico mostra as duas versões.
- [ ] QUANDO renomeia o motivo "Cansaço" ENTÃO o nome novo aparece no encerramento do dia.
- [ ] Abas iguais aos prints de referência.

### Conquistas revogáveis e eventos de progresso
- [ ] QUANDO o jogador conclui a primeira quest (prioridade única do dia) ENTÃO aparecem em sequência os diálogos de O Despertar e Precisão Absoluta, e o XP total vira 110.
- [ ] QUANDO desfaz essa conclusão ENTÃO as duas conquistas são revogadas, o título "O Desperto" é desequipado se estava equipado, o XP total volta a 0 e o aviso cita a revogação.
- [ ] QUANDO conclui de novo ENTÃO as duas voltam e o XP é 110 (pago de novo).
- [ ] QUANDO atinge 30 min de foco e depois remove a sessão ENTÃO Primeiro Cultivo continua obtida.
- [ ] QUANDO o XP cruza 400 ENTÃO o nível vira 2 e a barra realça; QUANDO um desfazer leva o XP abaixo de 400 ENTÃO o nível volta a 1 sem diálogo.
- [ ] QUANDO o Rank passa a D pela primeira vez ENTÃO aparece o diálogo Promoção de Rank E → D; QUANDO cai e volta a D ENTÃO não aparece de novo.
- [ ] QUANDO há um foco rodando e uma conquista é liberada por tempo manual ENTÃO o diálogo só aparece quando o foco é pausado ou encerrado.
- [ ] QUANDO equipa um título ENTÃO ele aparece na identidade de Hoje.
- [ ] QUANDO tenta equipar o título de uma conquista não obtida pela API ENTÃO recebe `TITLE_NOT_UNLOCKED`.
- [ ] QUANDO o segredo Rompedor de Correntes ainda não foi obtido ENTÃO seu nome não aparece em nenhuma tela nem resposta da API pública.
- [ ] Diálogos iguais aos prints de referência.

### Perfil
- [ ] QUANDO o jogador novo abre o Perfil ENTÃO vê nível 1, Rank E, 0 XP, Conquistas 0/36 e as mensagens de vazio.
- [ ] QUANDO conclui a primeira quest e abre o Perfil ENTÃO O Despertar aparece em Últimas obtidas e a coleção mostra Caminho do Caçador 1/6.
- [ ] QUANDO abre a aba Conquistas ENTÃO os segredos não obtidos aparecem sem nome.
- [ ] QUANDO equipa "O Desperto" na aba Títulos ENTÃO ele aparece como Equipado e na identidade (Perfil e Hoje).
- [ ] QUANDO desfaz a quest que liberou "O Desperto" ENTÃO o título volta a Bloqueado, deixa de estar equipado e o Histórico mostra "revogada".
- [ ] QUANDO clica em STR na lateral ENTÃO abre a aba Atributos com as quests que deram pontos de STR.
- [ ] QUANDO abre "Ver todos os Ranks" ENTÃO vê os 8 Ranks com níveis 1, 10, 20, 30, 40, 50, 75 e 100.
- [ ] QUANDO a janela tem 760 px de largura ENTÃO o Perfil fica em uma coluna sem rolagem horizontal.
- [ ] Telas iguais aos prints de referência.

### Dashboard · Visão geral
- [ ] QUANDO não há registros no período ENTÃO aparece "Sem registros neste período." com Mudar período e Planejar hoje.
- [ ] QUANDO o filtro não encontra nada ENTÃO aparece "Nenhum resultado para os filtros." com Limpar filtros.
- [ ] QUANDO há 2h de foco nesta semana e 1h na anterior ENTÃO Foco mostra 2h e "+100%" com "ant. 1h".
- [ ] QUANDO uma quest foi adiada 3 vezes dentro do período ENTÃO Adiadas conta 1.
- [ ] QUANDO hoje é 31/03 e o período é Mês atual com mesmos dias ENTÃO a comparação vai de 01/02 a 28/02 (B6, teste unitário).
- [ ] QUANDO clica num dia do calendário ENTÃO abre o detalhe daquele dia.
- [ ] QUANDO escolhe Personalizado com 400 dias ENTÃO vê a mensagem de limite.
- [ ] QUANDO clica num insight ENTÃO vê as evidências.
- [ ] Telas iguais aos prints de referência.

### Dashboard · Execução e Diagnóstico
- [ ] QUANDO há uma quest de 30 min estimados com 1h de foco ENTÃO Erros de estimativa mostra +30 min para ela.
- [ ] QUANDO duas pendências foram enviadas para amanhã com "Cansaço" ENTÃO Impedimentos mostra Cansaço · 2 ocorrências e as duas quests.
- [ ] QUANDO uma pendência foi mantida sem motivo ENTÃO a contagem "sem motivo informado" inclui ela.
- [ ] QUANDO há uma sessão às 10h ENTÃO a faixa 09–12 soma o tempo dela.
- [ ] QUANDO há um registro manual ENTÃO ele aparece como tempo manual, separado das sessões.
- [ ] QUANDO abre a aba Diagnóstico sem reflexões ENTÃO o histórico de reflexões mostra o estado vazio.
- [ ] Abas iguais aos prints de referência.

### Configurações Visual e sons
- [ ] QUANDO o jogador muda o nome em Visual ENTÃO a identidade em Hoje e no Perfil mostra o nome novo.
- [ ] QUANDO escolhe Cenário "Noite sem ondas" ENTÃO o body recebe `bg2` e o fundo para de desenhar as ondas; a escolha continua depois de recarregar.
- [ ] QUANDO escolhe Movimento "Reduzido" ENTÃO o body recebe `still`.
- [ ] QUANDO abre Sons pela primeira vez ENTÃO o geral está desligado e o volume em 65%.
- [ ] QUANDO clica em ouvir com o geral desligado e volume > 0 ENTÃO a prévia toca (verifique pelo motor com um teste unitário do hook: chamada de reprodução registrada).
- [ ] QUANDO o volume é 0 ENTÃO nem a prévia toca.
- [ ] QUANDO o geral está ligado e a quest é concluída ENTÃO tocam confirmar e XP na ordem e com o atraso definidos (teste unitário com relógio controlado).
- [ ] QUANDO o evento "Navegar" está desligado ENTÃO trocar de tela não toca nada.
- [ ] Abas iguais aos prints de referência.

### Backup e exportação
- [ ] QUANDO o jogador exporta o JSON e restaura o mesmo arquivo ENTÃO quests, sessões, conquistas, XP e nível ficam iguais (teste e2e da API).
- [ ] QUANDO escolhe um arquivo de backup ENTÃO vê o resumo antes de qualquer alteração.
- [ ] QUANDO cancela a confirmação ENTÃO nada muda.
- [ ] QUANDO o arquivo tem versão 2 ENTÃO vê "Arquivo de backup inválido: versão não suportada." e nada muda.
- [ ] QUANDO restaura 4 vezes ENTÃO existem só 3 cópias anteriores guardadas.
- [ ] QUANDO uma quest se chama "=SOMA(1)" ENTÃO a célula no CSV começa com `'=` (e o mesmo para `\t` e `\r`).
- [ ] QUANDO exporta o CSV ENTÃO o arquivo tem BOM, `;` e o cabeçalho da V8.
- [ ] QUANDO exporta o Markdown ENTÃO começa com "# Aether System".
- [ ] Aba igual ao print de referência.

### Foco absoluto
- [ ] QUANDO o jogador clica em Foco absoluto ENTÃO o body ganha `absolute`, aparece o painel "Foco absoluto" com "Sair do foco absoluto" e o cronômetro continua do mesmo ponto.
- [ ] QUANDO está no modo absoluto e leva o ponteiro ao topo ENTÃO o cabeçalho aparece; QUANDO desce ENTÃO ele some.
- [ ] QUANDO aperta Esc com o cabeçalho revelado ENTÃO o cabeçalho fecha; Esc de novo sai do modo absoluto.
- [ ] QUANDO o movimento reduzido está ligado ENTÃO a troca é direta, sem `data-shift`.
- [ ] QUANDO sai do modo absoluto ENTÃO volta o tema azul e o foco vai para o botão Foco absoluto.
- [ ] QUANDO clica duas vezes rápido no botão ENTÃO só uma troca acontece.
- [ ] Tela igual aos prints de referência (tema vermelho, layout e relógio).
