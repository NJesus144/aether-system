# Aether Codex · Produto, regras e implementação

**Versão local 1.0 · referência visual V8 · português do Brasil**

Aether Codex organiza o dia por missões e sessões de foco. O jogador vê quais compromissos escolheu, como usou o tempo, o que entregou e onde perdeu ritmo. A progressão dá feedback imediato e preserva um histórico de conquistas. O aplicativo atende um jogador por instalação e foi desenhado para desktop.

Esta primeira parte descreve o código entregue e as decisões que mudaram depois da especificação. O anexo ao final conserva a especificação funcional completa, incluindo textos das conquistas, regras, exemplos e critérios de análise. Em caso de divergência, valem as decisões descritas aqui. Os exemplos do anexo são independentes.

## 1. O que mudou durante a validação

| Decisão final | Comportamento |
|---|---|
| Identidade sem personagem | O emblema, o título, o nível e os atributos identificam o jogador. O estudo inicial de arqueiro e paladino ficou fora do produto. |
| Boas-vindas | Cada abertura ou recarga mostra o aviso azul com quatro cantos ornamentados. A troca de aba interna mantém a sessão e não reabre a saudação. |
| Conteúdo da saudação | A frase “[Bem-vindo, jogador.]” é fixa, como na referência. A contagem usa as missões de hoje, excluindo as concluídas, canceladas e removidas. Há textos próprios para zero, uma ou várias. |
| Entrada | Acessar painel, X ou Esc dispensam o aviso. No primeiro uso é possível escolher um nome ou manter Jogador. O nome pode ser alterado em Configurações → Visual. |
| Espaço e hierarquia | A tela Hoje usa mais largura. A tarefa selecionada, a categoria, a recompensa estimada e o relógio ficam juntos. |
| Perfil | Identidade e atributos à esquerda, seção ativa no centro e menu vertical à direita. Em janelas menores os blocos se reorganizam. |
| Atributos | STR, INT e FÉ foram acrescentados depois do documento original. Uma quest pode conceder um ponto além de XP. |
| Foco absoluto | Modo visual vermelho opcional com entrada e saída animadas. O cronômetro continua independente do tema. |
| Sons | 20 eventos, 22 efeitos originais, volume geral, controles individuais e versões alternativas para XP e nível. |
| Versão executável | A aplicação usa a data local, um perfil inicialmente vazio, servidor local e armazenamento SQLite. A V8 avulsa oferece cenários em memória com data fixa. |

## 2. Jornada diária

1. Abra o app e confira o número de pendências. Na tela Hoje, selecione **Nova quest**. O título é obrigatório. Data, estimativa em minutos, categoria, tipo, referência, descrição, recorrência, entrega, prioridade e atributo ficam no editor.
2. Reserve até três prioridades. Consulte amanhã, outro dia ou as pendências sem data. Uma missão sem data precisa de data para receber prioridade. Ao mover uma prioridade para um dia cheio, o sistema conserva a missão e retira a prioridade atual. O histórico mantém o plano de origem.
3. Use a ação de foco em uma linha ou escolha a tarefa no painel do timer. Pausar, retomar, estender, trocar tarefa, registrar tempo manual, reduzir o painel e mudar o tema são ações distintas. Um intervalo não concede tempo produtivo.
4. Encerre a sessão para registrar o tempo. A quest permanece aberta até confirmação. Ao concluir durante o foco, o tempo da missão é fechado antes da recompensa.
5. No encerramento diário, revise o resumo. Para cada pendência, mantenha a data, envie para amanhã, escolha outra data, remova a data ou cancele. Um motivo e uma observação podem ser informados. A primeira justificativa pode ser aplicada às demais pendências.
6. A avaliação de 1 a 5 e as três reflexões são opcionais. Encerrar registra a revisão do dia e oferece o planejamento de amanhã. O resumo permanece consultável.

### Histórico e recorrência

A missão mantém o identificador ao ser adiada. Cada transferência registra origem, destino, data da operação, estimativa, prioridade, motivo e nota. A exclusão é lógica. O tempo já registrado permanece associado ao identificador. Duplicar cria um registro independente. As ações de organizar permitem subir e descer dentro da lista.

As frequências são diária, dias úteis, semanal e dias da semana selecionados. Uma ocorrência é identificada pela série e data original. Consultar um dia várias vezes não multiplica ocorrências. O sistema materializa as tarefas por demanda e recupera os dias desde a última abertura. É possível editar uma ocorrência, alterar as futuras, pular uma data ou encerrar a série.

### Concentração

| Modo | Foco | Intervalo curto |
|---|---:|---:|
| Clássico | 25 min | 5 min |
| Deep Work | 50 min | 10 min |
| Imersão | 90 min | 15 min |
| Personalizado | Configurável | Configurável |
| Cronômetro livre | Progressivo | Manual |

Por padrão, uma pausa longa de 20 minutos fica disponível a cada quatro ciclos completos. Apenas uma sessão pode ficar ativa. O relógio calcula o tempo pela diferença de marcas de tempo, com atualização visual a cada 250 ms. O fim de um ciclo não conclui a tarefa. Os registros manuais entram no tempo efetivo e ficam separados das sessões automáticas na análise de interrupções.

O estado de um foco ativo é salvo no início, nas alterações, a cada dez segundos e quando a página fica oculta. Em uma interrupção inesperada, podem faltar os segundos após o último salvamento confirmado. Na volta, o aviso vem primeiro. A sessão recuperada fica pausada, com opções de retomar no mesmo dia, encerrar ou corrigir o tempo. Cancelar a correção conserva a sessão pausada. O tempo fora do app não é somado automaticamente. Sessões do dia anterior devem ser encerradas ou corrigidas.

## 3. Progressão efetivamente usada

| Estimativa | Sem estimativa | Até 15 min | 16–30 min | 31–60 min | 61–90 min | 91–120 min | Acima de 120 min |
|---|---:|---:|---:|---:|---:|---:|---:|
| XP base | 20 | 10 | 20 | 40 | 60 | 80 | 100 |

A base fica registrada no primeiro início de foco, lançamento de tempo ou conclusão. Alterações posteriores de estimativa não elevam essa base. Os bônus são cumulativos.

| Evento | XP | Critério |
|---|---:|---|
| Prioridade | 10 | Quest marcada como prioritária concluída |
| Entrega | 30 | Entrega concluída, com ou sem referência |
| Prioridades do dia | 30 | Todas as prioridades originais, pelo menos uma, concluídas na data |
| Meta semanal | 50 | Tempo de uma categoria atingiu a meta da semana |
| Revisão | 10 | Uma revisão registrada para a data |
| Conquista | 25 a 1.000 | Primeiro desbloqueio, conforme a raridade |

Cada nível consome 400 XP. O nível é `1 + piso(XP / 400)` e o excedente é `XP % 400`. É o balanceamento da V8, sujeito a ajustes após uso. Os níveis 1, 10, 20, 30, 40, 50, 75 e 100 iniciam os Ranks E, D, C, B, A, S, SS e SSS.

**Exemplo verificado.** Concluir a primeira e única prioridade sem estimativa rende 20 XP de base, 10 de prioridade e 30 pelo plano completo. O Despertar e Precisão Absoluta rendem 25 XP cada. O total chega a 110 XP. Desfazer retira os 60 XP condicionais. Os dois emblemas e seus 50 XP permanecem. Refazer recupera os 60 XP, sem pagar os emblemas novamente.

O plano se fixa na primeira atividade registrada. Cumprir um dia significa concluir pelo menos uma prioridade original ou atingir a meta de foco do dia. Um descanso planejado não entra nesse cálculo. Uma semana precisa de três dias planejados ou mais e taxa de cumprimento de pelo menos 80%. A apuração ocorre após o fim da semana ou no fechamento do último dia. Registrar qualquer atividade e cumprir o plano são indicadores separados.

O catálogo tem 36 conquistas organizadas em sete grupos e 15 títulos equipáveis. O Perfil mostra as três próximas conquistas públicas, as mais recentes, a coleção, os títulos e o histórico. Os segredos conservam nome e condição ocultos até a conquista. O jogador pode equipar um título e trocar de moldura quando desbloqueada. O efeito de nome exige a conquista mítica. O anexo, seção 8.6, traz o catálogo completo.

### Atributos

| Atributo | Exemplos | Cor |
|---|---|---|
| STR · Força | Academia, corrida, cardio, artes marciais | `#FFAC76` |
| INT · Inteligência | Estudar AWS, programar, revisar, praticar inglês | `#77DCFF` |
| FÉ · Espiritualidade | Devocional, oração, leitura bíblica | `#E3B1FF` |

O modo Automático examina o título, depois a categoria e o tipo de atividade, usando termos locais normalizados. Há escolha manual e opção Sem atributo. O valor é de um ponto por conclusão válida, sem multiplicador por tempo. Desfazer ou remover a missão retira o ponto. Editar a classificação recalcula a atribuição. O Perfil permite consultar as missões que originaram os pontos.

## 4. Dashboard e diagnóstico

A visão geral reúne indicadores, consistência, distribuição por categoria, metas semanais e sugestões. Execução concentra tempo previsto e realizado, conclusão, entregas, concentração e tipos de atividade. Diagnóstico mostra impedimentos, adiamentos, erros de estimativa, padrões e reflexões. Cada bloco pode abrir detalhes, evidências ou a tarefa correspondente.

O recorte oferece a semana ou o mês atual e anterior, além de período próprio de até 366 dias. Há filtros de categoria, tipo, prioridade e entrega. Comparações podem considerar os mesmos dias decorridos. Metas são semanais por categoria. O tempo é registrado em segundos. Pausas e intervalos ficam fora dos totais. Um dia sem denominador não equivale a desempenho zero.

Os insights usam regras determinísticas. A visão geral limita os destaques para facilitar a leitura. Os critérios incluem aumentos de conclusão e entrega, três ou mais adiamentos, repetição de motivo, excesso de carga, estimativas excedidas, baixa conclusão das prioridades e metas em risco. Os limites e exemplos originais estão nas seções 5 a 7 do anexo.

## 5. Direção visual e movimento

| Elemento | Implementação |
|---|---|
| Tipografia | Barlow Condensed nos títulos e Inter no texto. Arquivos locais `Head.ttf` e `Body.ttf` sob SIL OFL 1.1. |
| Tema normal | Base `#040A17`, texto `#EEF8FF`, ciano `#6BE4FF` e texto secundário `#A5B9DA`. |
| Tema absoluto | Variações rubi e carmim sobre vinho quase preto. A luz de entrada usa `#FF224C`. A saída usa `#20CEFF`. |
| Largura | A área principal ocupa 92% em telas largas, com máximo de 1780 px. O perfil passa a uma coluna em até 800 px. |
| Cartões | Fundo azul profundo translúcido, filetes luminosos e recortes discretos. A ornamentação dos quatro cantos é reservada aos modais. |
| Aviso | Diálogo central de até 620 px, trilhos de luz, cantos em SVG refletidos e coroa central. Fundo desfocado, ícone de exclamação, saudação em caixa alta e destaque verde em Jogador. |
| Fundo | Canvas 2D gerado em tempo real com filamentos, brilho e 4.200 partículas. A velocidade das ondas usa multiplicador 0,7. Densidade de pixels limitada para controlar o custo. |
| Ícones | Traçados SVG e emblemas próprios. A interface não carrega imagens de portal nem personagens. |
| Acessibilidade | Diálogos nativos, fechamento por Esc, indicações de foco e controles rotulados. Movimento reduzido respeita a preferência do sistema e a opção Visual. |

O Foco absoluto posiciona o jogador e a próxima conquista à esquerda. A área principal traz o foco ampliado, o resumo do dia e as missões. O cabeçalho recolhe e reaparece ao mover o cursor para os 22 pixels superiores. A abertura dura 320 ms. Há controle próprio em dispositivos de toque.

A mudança de tema usa `document.startViewTransition`. Uma faixa percorre a tela da direita para a esquerda em vermelho e faz o caminho de volta em azul. A duração é de 680 ms. Em navegadores sem essa API, uma camada escurece em 205 ms e clareia em 370 ms usando Web Animations. Com movimento reduzido a mudança é direta. A troca de layout mantém a referência da sessão, o ciclo e a tarefa.

## 6. Identidade sonora

O pacote usa amostras originais estéreo, 44,1 kHz, MP3. Cada arquivo é carregado na primeira utilização e decodificado pela Web Audio API. O HTML independente contém os próprios bytes. Os arquivos do projeto ficam em `apps/web/public/sons`. As formas de onda mostram o envelope de cada amostra.

**Configurações → Sons** oferece Progresso, Foco, Marcos e Interface. O interruptor geral começa desligado, com volume preparado em 65%. As prévias explícitas funcionam mesmo com o interruptor geral desligado. Volume zero silencia também as prévias. O navegador pode exigir uma interação para liberar o áudio.

XP permite escolher Cristal ou Pulso. Nível permite Aurora ou Ascensão. Cada uma dessas famílias tem um interruptor e um seletor. Os outros 18 eventos são independentes. Na mesma ação, o clique de confirmação pode vir primeiro, o XP após 85 ms e o marco principal após 410 ms. Uma recompensa importante tem precedência sobre sons secundários de interface. Não há som por movimento do mouse ou por segundo de cronômetro.

A tabela segue a ordem de `preview/aether-efeitos.mp3`. Na galeria, os controles são agrupados por finalidade.

| Início | Som | Duração | Característica |
|---|---|---|---|
| 00:00 | XP · Cristal | 0,79 s | Três notas rápidas e um brilho curto. |
| 00:02 | XP · Pulso | 0,89 s | Contagem crescente com ataque eletrônico. |
| 00:04 | Nível · Aurora | 2,23 s | Arpejo luminoso com um acorde sustentado. |
| 00:07 | Nível · Ascensão | 2,29 s | Graves, metais e uma resolução triunfal. |
| 00:10 | Entrar no Foco absoluto | 1,68 s | Varredura crescente, impacto grave e ressonância metálica. |
| 00:12 | Voltar ao foco normal | 1,58 s | Sopro que desacelera e se dissolve em três notas. |
| 00:14 | Iniciar Pomodoro | 0,86 s | Dois pulsos marcam o início da sessão. |
| 00:16 | Pausar | 0,54 s | Intervalo descendente, seco e discreto. |
| 00:17 | Retomar | 0,55 s | O mesmo intervalo em sentido ascendente. |
| 00:18 | Tempo concluído | 2,08 s | Dois pares de sinos anunciam o fim do bloco. |
| 00:21 | Conquista desbloqueada | 2,38 s | Cascata de cristais e um acorde dourado. |
| 00:24 | Segredo revelado | 1,96 s | Dois avisos tensos antes da revelação. |
| 00:27 | Promoção de Rank | 3,34 s | Percussão grave, metais em camadas e brilho prolongado. |
| 00:31 | Dia encerrado | 2,32 s | Acorde suave de encerramento com cauda curta. |
| 00:34 | Concluir quest | 0,39 s | Clique de confirmação, antes da recompensa. |
| 00:35 | Desfazer conclusão | 0,52 s | Dois toques de madeira em queda. |
| 00:36 | Todas as prioridades | 1,23 s | Sequência curta ao completar o plano original. |
| 00:38 | Meta semanal | 1,72 s | Dois acordes para a meta de uma categoria. |
| 00:41 | Navegar | 0,25 s | Toque discreto ao trocar de tela ou aba. |
| 00:42 | Abrir painel | 0,43 s | Deslize leve ao abrir um modal. |
| 00:43 | Fechar painel | 0,39 s | Retorno breve ao fechar um modal. |
| 00:44 | Equipar título | 0,86 s | Encaixe metálico e uma nota de cristal. |

## 7. Arquitetura, dados e manutenção

| Local | Responsabilidade |
|---|---|
| `apps/web/app` | Next.js 16 App Router, React 19, estrutura do documento, navegação, estado de erro, suporte aos modais e folha de estilos. |
| `apps/web/src/controller.js` | Inicialização, data local, carregamento, recuperação do foco e ciclo de vida. |
| `apps/web/src/interface.js` | Renderização das áreas interativas, botões, fila de eventos, abertura e atualização da progressão. |
| `today.js`, `quests.js`, `focus.js` e `absolute.js` | Agenda, editores, revisão, relógio e alternância de tema. |
| `dashboard.js`, `profile.js` e `preferences.js` | Relatórios, coleção, atributos, metas e preferências. |
| `waves.js`, `sound.js` e `sounds.js` | Fundo procedural, controle de áudio e metadados das amostras. |
| `storage.js` e `backup.js` | Escrita serializada, revisão, recuperação de erros, exportação e restauração. |
| `packages/domain/index.mjs` | Cálculos compartilhados entre a interface e a API, catálogo, datas, recorrência, metas, XP e atributos. |
| `apps/api/src` | NestJS 11 em TypeScript, validação com Zod, roteamento local e armazenamento transacional com `node:sqlite`. |

A implementação é híbrida. React controla a estrutura, a navegação e o ciclo de vida. Os painéis e as partes internas dos diálogos preservam os templates de HTML e a manipulação de DOM da versão aprovada, agora distribuídos por módulos JavaScript. Os estilos, o Canvas e os SVGs são reutilizados diretamente. O sistema funciona sem iframe, Three.js ou servidor de imagens. A migração de cada painel para JSX pode ser incremental.

O frontend em `127.0.0.1:3000` encaminha `/api` para o NestJS em `127.0.0.1:3001`. Ambos iniciam pela raiz com `npm run dev`. A pasta `data` é criada na inicialização. O armazenamento usa um documento de estado por perfil, com revisão numérica para evitar que uma aba antiga sobrescreva outra silenciosamente.

| Método e rota | Contrato |
|---|---|
| `GET /api/health` | Disponibilidade da API. |
| `GET /api/state` | Revisão, data de gravação e dados atuais. Perfil inexistente retorna estado nulo. |
| `PUT /api/state` | Recebe revisão e estado. Valida a estrutura e os vínculos, recalcula o resumo e incrementa a revisão. |
| `POST /api/backup/preview` | Recebe versão 1 e estado. Retorna nome, quantidade de quests, sessões, conquistas, XP, nível e Rank sem gravar. |
| `POST /api/backup/restore` | Recebe revisão e backup confirmado. Preserva a versão anterior na tabela interna `before_restore` e substitui o perfil na mesma transação. |

O estado guarda perfil, configurações, catálogo personalizado, tarefas, séries, transferências, compromissos originais, sessões, revisões, metas, conquistas, histórico e checkpoint do timer. XP e Rank atuais são derivados. A interface aplica as ações de negócio. O servidor valida o documento recebido, as chaves, os vínculos, os horários de sessões, as prioridades e as recompensas equipadas. A API é local e confia no jogador. Não há autenticação, antifraude ou separação entre contas.

Uma alteração concorrente gera HTTP 409. Dados incompatíveis geram HTTP 400. Se houver falha de gravação, é possível tentar de novo ou exportar os dados da aba antes de recarregar. O perfil tem limite de 15 MB. A API aceita requisições JSON de até 16 MB. O banco fica em texto claro na máquina.

O JSON é o formato de restauração. CSV usa ponto e vírgula e inclui quests e registros de tempo. Markdown reúne resumos e reflexões para importação manual no Obsidian. A data de exportação indica a geração do arquivo pelo navegador. O app não tem como verificar se o usuário conservou a cópia.

## 8. Validação, limites e evolução

- `npm ci`, `npm test` e `npm run build` foram executados também após extração em diretório limpo com Node.js 24 em Linux.
- Os 12 testes cobrem progressão, atributos, metas, consistência, recorrência, cenários da V8, validação de backup, conflitos, persistência e restauração em SQLite temporário.
- No Chrome em desenvolvimento foram conferidos o aviso, a criação de missão, a classificação automática, a prévia de XP, a troca de tema com timer em curso, a recuperação após recarga, dois desbloqueios na mesma conclusão, o título e as telas de Perfil e Dashboard.
- A segunda abertura no navegador para conferir o build de produção foi bloqueada pelo ambiente. A interface de produção e o iniciador do Windows não foram testados diretamente. Os sons passaram por verificação técnica e ficam disponíveis para avaliação auditiva pelo usuário.
- O arquivo HTML de demonstração reinicia ao recarregar. Os cenários de promoção e segredo, o relógio de dez segundos e o backup simulado pertencem à demonstração. O projeto usa armazenamento real e não injeta as tarefas fictícias.
- Os valores de balanceamento, a classificação por palavras e as recomendações do dashboard podem ser ajustados. Não há análise automática de vagas, conexão com o cofre do Obsidian ou IA remota. Também não há penalidade por inatividade.
- As regras e exemplos detalhados abaixo documentam a intenção original do produto. Os atributos, o tema vermelho, a transição, a saudação e a identidade sonora desta primeira parte são as atualizações posteriores.

---

# Anexo · Especificação funcional de origem

O conteúdo abaixo reproduz o documento de produto fornecido para rastreabilidade. Os termos “deverá” e “previsto” descrevem o pedido original. Para o comportamento implementado e os limites de validação, consulte as seções anteriores.


# Aether Codex • Especificação funcional do MVP

**Versão revisada para validação de produto.** Aplicação individual, local, para navegador desktop. As seções 1 a 7 descrevem a rotina e as análises. As seções 8 e 9 definem a progressão do usuário. As seções 10 e 11 cobrem preferências e dados. Os exemplos são independentes e ilustrativos. Os valores de balanceamento ainda podem mudar.

## 1. Visão geral do produto

O Aether Codex será uma aplicação de produtividade pessoal gamificada, voltada ao planejamento diário, gerenciamento de tarefas, concentração, acompanhamento de desempenho e evolução pessoal.

A aplicação deverá transformar o esforço realizado pelo usuário em progresso mensurável e visual, permitindo identificar padrões de comportamento, dificuldades recorrentes e oportunidades de melhoria.

### 1.1. Objetivos principais

- Facilitar a organização das tarefas diárias.
- Estimular a concentração durante a execução das atividades.
- Mensurar o tempo investido em diferentes áreas.
- Identificar dificuldades que comprometem a produtividade.
- Permitir a comparação de desempenho entre períodos.
- Estimular a consistência por meio da gamificação.
- Tornar perceptível a evolução pessoal e profissional.

### 1.2. Princípios do produto

- Baixa complexidade de utilização.
- Poucos campos obrigatórios.
- Interface visualmente limpa.
- Registro automático de informações sempre que possível.
- Gamificação sem penalidades excessivas.
- Métricas que auxiliem na tomada de decisões.
- Funcionamento local e independente de serviços externos.
- Personalização sem excesso de configurações.

### 1.3. Estrutura de navegação

A aplicação terá três telas principais.

| Tela | Responsabilidade |
| --- | --- |
| Hoje | Planejamento, execução de tarefas e concentração |
| Dashboard | Análise de desempenho e identificação de melhorias |
| Perfil | Rank, emblema, nível, títulos, conquistas e histórico de evolução |

As configurações, o planejamento futuro, o encerramento diário e o gerenciamento de categorias poderão ser acessados por menus secundários ou janelas sobrepostas, evitando a criação de páginas desnecessárias.

## 2. Tela Hoje

Será a tela principal da aplicação e o ambiente em que o usuário passará a maior parte do tempo.

Seu objetivo será apresentar tudo o que precisa ser realizado no dia e permitir que o usuário comece uma atividade rapidamente.

Exibir um resumo compacto do Perfil com emblema do Rank, título equipado, nível e barra de XP. Destacar apenas uma próxima conquista pública, com requisito restante e acesso ao Perfil. Se não houver outras, ocultar a sugestão. Prioridades e cronômetro têm precedência visual.

### 2.1. Gerenciamento de tarefas — Quests

O usuário poderá cadastrar, editar, excluir, concluir, cancelar, duplicar e reagendar tarefas.

**Informações de uma tarefa**

| Campo | Obrigatório | Descrição |
| --- | --- | --- |
| Título | Sim | Nome da atividade |
| Descrição | Não | Informações complementares |
| Categoria | Não | Área à qual a atividade pertence |
| Tipo de atividade | Não | Natureza do trabalho realizado |
| Prioridade | Não | Importância da atividade |
| Data de execução | Não | Dia planejado, assumindo hoje por padrão |
| Tempo estimado | Não | Duração prevista |
| Recorrência | Não | Frequência de repetição |
| Entrega | Não | Indica se representa um resultado concreto |

**Informações registradas automaticamente**

- Data de criação.
- Data de conclusão.
- Tempo total de foco.
- Quantidade de sessões realizadas.
- Quantidade de reagendamentos.
- Histórico de datas planejadas.
- Experiência recebida.
- Situação atual.

**Estados de uma tarefa**

| Estado | Significado |
| --- | --- |
| Pendente | Ainda não foi iniciada |
| Em andamento | Possui atividade iniciada e ainda não foi concluída |
| Concluída | Foi finalizada pelo usuário |
| Cancelada | Deixou de ser necessária |

O reagendamento será registrado no histórico da tarefa, preservando sua situação e o progresso já realizado.

**Comportamentos esperados**

- Permitir a criação rápida utilizando somente o título.
- Permitir a conclusão sem utilização do Pomodoro.
- Permitir desfazer uma conclusão realizada por engano.
- Manter o tempo acumulado mesmo após reagendamentos.
- Permitir reorganizar manualmente a ordem das tarefas.
- Diferenciar visualmente tarefas concluídas e pendentes.
- Solicitar confirmação antes de excluir tarefas com histórico relevante.

Desfazer e concluir novamente uma tarefa não deverá gerar recompensas duplicadas.

### 2.2. Categorias

As categorias permitirão identificar em quais áreas o usuário está investindo seu tempo.

**Categorias iniciais sugeridas**

| Categoria | Exemplos de atividades |
| --- | --- |
| Engenharia de IA | RAG, agentes, embeddings e avaliações |
| AWS | Certificações, simulados e laboratórios |
| Desenvolvimento | Projetos, programação e arquitetura |
| Inglês | Conversação, leitura e exercícios |
| Carreira | Currículo, candidaturas e LinkedIn |
| Leitura | Livros e artigos |
| Pessoal | Organização e compromissos pessoais |
| Saúde | Treinos e atividades físicas |

**Funcionalidades**

- Criar categorias personalizadas.
- Editar nome, cor e ícone.
- Arquivar categorias que deixaram de ser utilizadas.
- Associar tarefas a uma categoria principal.
- Filtrar o dashboard por categoria.
- Definir metas semanais individuais.
- Visualizar o histórico de tempo investido.

Tarefas sem categoria serão agrupadas em Não categorizado.

O arquivamento de uma categoria não apagará seu histórico.

### 2.3. Tipos de atividade

Os tipos de atividade permitirão compreender como o tempo está sendo utilizado dentro de determinada categoria.

**Tipos iniciais**

| Tipo | Finalidade |
| --- | --- |
| Estudo teórico | Aulas, vídeos, documentação e leitura técnica |
| Prática | Exercícios, simulados e experimentações |
| Projeto | Desenvolvimento de uma solução concreta |
| Revisão | Flashcards, revisão de erros e conteúdos anteriores |
| Produção | Artigos, publicações e materiais próprios |
| Outros | Atividades que não se enquadram nas anteriores |

**Exemplo de utilização**

| Tarefa | Categoria | Tipo |
| --- | --- | --- |
| Assistir a uma aula sobre RAG | Engenharia de IA | Estudo teórico |
| Testar diferentes estratégias de chunking | Engenharia de IA | Prática |
| Implementar busca híbrida | Engenharia de IA | Projeto |
| Revisar questões de DynamoDB | AWS | Revisão |
| Publicar artigo sobre embeddings | Carreira | Produção |

Essa separação permitirá que o dashboard identifique a distribuição entre aquisição de conhecimento, aplicação prática e produção de resultados.

### 2.4. Prioridades diárias

O usuário poderá selecionar as atividades que possuem maior importância para determinado dia.

A proposta inicial será permitir destacar até três tarefas prioritárias.

**Funcionalidades**

- Marcar e desmarcar uma tarefa como prioridade.
- Exibir prioridades no topo da lista.
- Diferenciar visualmente essas tarefas.
- Acompanhar o progresso das prioridades separadamente.
- Identificar prioridades frequentemente adiadas.
- Comparar a conclusão das prioridades entre períodos.

**Exemplo**

```text
PRIORIDADES DO DIA                         2/3

✓ Implementar pipeline de avaliação RAG
✓ Resolver 25 questões AWS
○ Publicar projeto no GitHub

OUTRAS QUESTS                              1/3

✓ Revisar flashcards
○ Praticar inglês
○ Organizar anotações
```

O dashboard deverá diferenciar a conclusão geral da conclusão das prioridades.

Isso evitará que um grande volume de atividades secundárias esconda a falta de progresso nas tarefas mais importantes.

### 2.5. Planejamento diário e futuro

O usuário poderá organizar as atividades do dia atual e de datas futuras.

**Funcionalidades**

- Visualizar tarefas de hoje.
- Visualizar tarefas de amanhã.
- Navegar entre datas.
- Cadastrar tarefas para datas futuras.
- Reagendar tarefas.
- Consultar dias anteriores.
- Transferir tarefas pendentes.
- Manter uma lista de tarefas ainda sem data definida.
- Consultar o tempo total estimado para o dia.

**Resumo do planejamento**

Ao adicionar tarefas, o sistema atualizará automaticamente a carga planejada.

```text
PLANEJAMENTO DE AMANHÃ

Tarefas planejadas              7
Prioridades                     3
Tempo estimado              7h30
Tempo disponível             6h00

Atenção: planejamento excede em 1h30
o tempo disponível informado.
```

O tempo disponível será uma configuração opcional. Caso não seja informado, o sistema apresentará somente a soma das estimativas.

Tarefas sem estimativa deverão ser identificadas para evitar que o usuário interprete uma previsão incompleta como a carga total do dia.

### 2.6. Tarefas recorrentes

O usuário poderá configurar atividades que se repetem frequentemente, evitando cadastrá-las todos os dias.

**Frequências disponíveis**

- Diariamente.
- De segunda a sexta-feira.
- Semanalmente.
- Em dias específicos da semana.

**Exemplos**

- Revisar flashcards diariamente.
- Praticar inglês de segunda a sexta-feira.
- Realizar um simulado AWS aos sábados.
- Realizar uma revisão semanal aos domingos.

**Comportamentos esperados**

- Cada ocorrência terá seu próprio registro de conclusão.
- A conclusão de uma tarefa não afetará as próximas ocorrências.
- Será possível pular uma ocorrência específica.
- Será possível editar somente uma ocorrência ou todas as futuras.
- Será possível encerrar uma recorrência.
- Ocorrências antigas não serão acumuladas automaticamente como tarefas do dia seguinte.

## 3. Sistema de foco — Pomodoro

O sistema de foco será integrado à tela Hoje e permitirá registrar quanto tempo foi efetivamente dedicado às atividades.

### 3.1. Modos de concentração

| Modo | Concentração | Descanso |
| --- | --- | --- |
| Clássico | 25 min | 5 min |
| Deep Work | 50 min | 10 min |
| Imersão | 90 min | 15 min |
| Personalizado | Configurável | Configurável |
| Cronômetro livre | Sem limite | Manual |

O usuário poderá selecionar seu modo preferido e defini-lo como padrão.

### 3.2. Controle de sessão

**O usuário poderá:**

- Selecionar uma tarefa.
- Iniciar uma sessão de foco.
- Pausar e retomar.
- Finalizar antecipadamente.
- Estender o período de concentração.
- Iniciar um intervalo.
- Pular um intervalo.
- Trocar de tarefa.
- Descartar uma sessão iniciada por engano.

Apenas uma sessão de concentração poderá permanecer ativa por vez.

Ao trocar de tarefa, o tempo da atividade anterior será preservado.

### 3.3. Registro automático de sessões

**Cada sessão deverá registrar:**

- Tarefa associada.
- Categoria.
- Tipo de atividade.
- Data.
- Horário de início.
- Horário de término.
- Duração planejada.
- Duração efetiva.
- Tempo pausado.
- Quantidade de pausas.
- Situação da sessão.

O tempo de descanso e as pausas não serão contabilizados como tempo de foco.

O término de uma sessão não concluirá automaticamente a tarefa, pois uma atividade poderá exigir diversas sessões.

Caso o navegador seja fechado ou atualizado durante uma sessão, o sistema deverá permitir sua recuperação e oferecer a possibilidade de corrigir o tempo registrado.

### 3.4. Registro manual de tempo

O usuário poderá registrar atividades realizadas sem o cronômetro.

**Exemplos**

- Estudar utilizando material impresso.
- Assistir a uma aula fora do computador.
- Realizar uma atividade e esquecer de iniciar o Pomodoro.
- Corrigir uma sessão encerrada incorretamente.

**Será possível informar:**

- Tarefa relacionada.
- Data.
- Duração.
- Observação opcional.

Os registros manuais serão identificados no histórico e considerados nas métricas de tempo.

### 3.5. Modo foco

O usuário poderá ativar uma visualização reduzida para minimizar distrações.

**Durante esse modo, permanecerão visíveis somente:**

- Fundo de ondas lentas, com opção de reduzir ou desativar o movimento.

- Nome da tarefa.
- Cronômetro.
- Controles da sessão.
- Progresso da sessão atual.

Menus, indicadores secundários, demais tarefas e informações analíticas serão ocultados temporariamente.

### 3.6. Resumo diário

A tela Hoje deverá apresentar um resumo atualizado durante a execução das atividades.

| Indicador | Descrição |
| --- | --- |
| Tempo de foco | Soma do tempo efetivamente registrado |
| Quests concluídas | Quantidade concluída em relação ao total |
| Prioridades | Quantidade de prioridades concluídas |
| XP diário | Experiência conquistada naquele dia |

**Exemplo:**

```text
FOCO          QUESTS       PRIORIDADES       XP

4h35           5/8              2/3          +240
```

Esses serão os principais indicadores permanentes da tela inicial.

## 4. Encerramento diário — Daily Review

O encerramento diário permitirá ao usuário refletir sobre seu desempenho, identificar dificuldades e preparar o próximo dia.

Deverá ser um processo rápido, com duração aproximada de um a dois minutos.

### 4.1. Resumo automático

**Ao selecionar Encerrar dia, o sistema apresentará:**

- Total de tarefas planejadas.
- Total de tarefas concluídas.
- Tarefas pendentes.
- Prioridades concluídas.
- Tempo planejado.
- Tempo efetivamente registrado.
- Tempo investido por categoria.
- Experiência conquistada.
- Entregas realizadas.

O usuário não precisará preencher informações que o sistema já possui.

### 4.2. Tratamento das tarefas pendentes

Para cada tarefa pendente, o usuário poderá selecionar uma ação.

| Ação | Resultado |
| --- | --- |
| Transferir para amanhã | Reagenda para o próximo dia |
| Reagendar | Permite selecionar outra data |
| Retornar às pendências | Remove a data de execução |
| Cancelar | Encerra a tarefa sem conclusão |
| Manter pendente | Preserva a tarefa na data original |

O histórico do planejamento original será mantido.

### 4.3. Registro de impedimentos

O usuário poderá associar um motivo às tarefas que não conseguiu concluir.

**Motivos iniciais**

- Distração.
- Procrastinação.
- Cansaço.
- Falta de tempo.
- Planejamento excessivo.
- Dificuldade técnica.
- Falta de conhecimento.
- Imprevisto.
- Mudança de prioridade.
- Dependência externa.
- Erro de estimativa.
- Outros.

Será possível adicionar uma observação e aplicar o mesmo motivo a várias tarefas simultaneamente.

Esses registros alimentarão os indicadores de dificuldades recorrentes no dashboard.

### 4.4. Reflexão diária

O usuário poderá preencher uma pequena reflexão.

**Perguntas**

Como você avalia seu desempenho hoje?

Escala de 1 a 5.

O que funcionou bem hoje?

Campo de texto opcional.

O que dificultou seu progresso?

Campo de texto opcional.

O que pretende fazer diferente amanhã?

Campo de texto opcional.

Todas as respostas serão armazenadas e poderão ser consultadas posteriormente.

Não será obrigatório realizar uma reflexão para utilizar o sistema no dia seguinte.

### 4.5. Planejamento do próximo dia

**Após o encerramento, o usuário poderá:**

- Visualizar tarefas recorrentes do dia seguinte.
- Consultar tarefas transferidas.
- Adicionar novas atividades.
- Selecionar prioridades.
- Conferir o tempo estimado.
- Finalizar o planejamento ou deixá-lo para o dia seguinte.

## 5. Dashboard de produtividade

O dashboard será responsável por consolidar as informações registradas durante a utilização da aplicação e transformá-las em informações úteis para o planejamento.

A proposta é que ele permita tanto uma análise rápida quanto uma investigação mais detalhada, sem exibir todas as informações simultaneamente.

### 5.1. Filtros e períodos

**Períodos disponíveis**

- Semana atual.
- Semana anterior.
- Mês atual.
- Mês anterior.
- Período personalizado.

**Filtros disponíveis**

- Categoria.
- Tipo de atividade.
- Prioridade.
- Entregas.

As informações deverão ser atualizadas conforme os filtros selecionados.

A comparação padrão será realizada com o período anterior equivalente. Caso a semana atual esteja incompleta, o sistema deverá permitir comparar os mesmos dias decorridos da semana anterior.

### 5.2. Indicadores principais — Overview

A primeira seção do dashboard apresentará os principais indicadores do período.

**Exemplo com dados fictícios:**

| Indicador | Atual | Anterior | Variação |
| --- | --- | --- | --- |
| Tempo de foco | 28h30 | 24h | +18,8% |
| Tarefas concluídas | 32 | 25 | +28% |
| Taxa de conclusão | 80% | 66% | +14 p.p. |
| Prioridades concluídas | 80% | 60% | +20 p.p. |
| Dias com atividade | 5 | 4 | +1 dia |
| Entregas realizadas | 4 | 2 | +2 |
| Tarefas adiadas | 4 | 8 | −50% |

**Regras de interpretação**

**Tempo de foco**

Soma das sessões de concentração e dos registros manuais, descontando pausas e intervalos.

**Taxa de conclusão**

Percentual de tarefas planejadas no período que foram concluídas dentro do período.

**Taxa de conclusão das prioridades**

Percentual de tarefas prioritárias planejadas que foram concluídas dentro do período.

**Dias com atividade**

Quantidade de dias em que houve tempo registrado ou tarefas concluídas.

**Tarefas adiadas**

Quantidade de tarefas distintas cujo planejamento foi transferido para uma data posterior.

**Entregas realizadas**

Quantidade de tarefas marcadas como entrega e concluídas durante o período.

O sistema deverá preservar o planejamento histórico para que reagendamentos não alterem retroativamente os resultados anteriores. Uma mesma tarefa não deverá ser contabilizada como várias tarefas distintas por ter sido reagendada repetidamente.

### 5.3. Gráfico de tempo planejado versus realizado

**Pergunta que deverá responder**

Estou planejando uma quantidade realista de atividades?

O gráfico apresentará duas barras para cada intervalo analisado.

- Tempo estimado das atividades.
- Tempo efetivamente dedicado às atividades.

**Visualização semanal**

Cada coluna representará um dia da semana.

| Dia | Planejado | Realizado |
| --- | --- | --- |
| Segunda | 6h | 5h30 |
| Terça | 6h | 4h |
| Quarta | 5h | 5h |
| Quinta | 6h | 5h30 |
| Sexta | 6h | 3h |
| Sábado | 4h | 3h |
| Domingo | — | — |

**Visualização mensal**

As informações serão agrupadas por semana, com possibilidade de consultar dias específicos.

**Informações complementares**

- Total de horas planejadas.
- Total de horas realizadas.
- Diferença entre planejamento e execução.
- Quantidade de tarefas sem estimativa.
- Tarefas que mais excederam o tempo previsto.
- Categorias com maiores divergências de estimativa.

O sistema deverá considerar também a conclusão das tarefas ao interpretar esses resultados. Realizar todas as atividades em menos tempo poderá representar uma estimativa conservadora ou maior eficiência.

### 5.4. Distribuição de tempo por categoria

**Pergunta que deverá responder**

Em quais áreas estou investindo meu tempo?

Essa seção apresentará um gráfico de distribuição percentual acompanhado de uma lista detalhada.

| Categoria | Tempo | Participação |
| --- | --- | --- |
| Engenharia de IA | 12h | 40% |
| AWS | 9h | 30% |
| Desenvolvimento | 6h | 20% |
| Inglês | 1h30 | 5% |
| Carreira | 1h30 | 5% |

**Informações disponíveis**

- Tempo total por categoria.
- Percentual do tempo total.
- Quantidade de tarefas concluídas.
- Quantidade de sessões realizadas.
- Comparação com o período anterior.
- Progresso da meta semanal, quando configurada.

Ao selecionar uma categoria, o usuário poderá consultar as atividades que contribuíram para aqueles resultados.

### 5.5. Distribuição de tempo por tipo de atividade

**Pergunta que deverá responder**

Estou equilibrando aquisição de conhecimento e aplicação prática?

O dashboard apresentará a divisão entre os diferentes tipos de atividade.

| Tipo | Tempo | Participação |
| --- | --- | --- |
| Estudo teórico | 12h | 40% |
| Prática | 6h | 20% |
| Projetos | 7h30 | 25% |
| Revisão | 3h | 10% |
| Produção | 1h30 | 5% |

Será possível aplicar filtros específicos.

Por exemplo, ao selecionar Engenharia de IA, o usuário poderá visualizar quanto tempo foi dedicado a:

- Assistir a aulas.
- Ler documentação.
- Realizar experimentos.
- Implementar projetos.
- Revisar conceitos.
- Produzir conteúdo sobre o assunto.

O objetivo será permitir que o usuário identifique desequilíbrios considerando seus próprios objetivos, sem assumir que existe uma proporção universalmente ideal entre teoria e prática.

### 5.6. Calendário de consistência — Heatmap

**Pergunta que deverá responder**

Estou conseguindo manter uma rotina consistente?

O calendário apresentará uma representação visual dos dias do período.

Cada dia receberá uma intensidade de cor proporcional ao tempo de foco registrado.

**Legenda inicial sugerida**

| Tempo registrado | Intensidade |
| --- | --- |
| Nenhuma atividade | Sem preenchimento |
| Até 1 hora | Muito baixa |
| De 1h a 2h | Baixa |
| De 2h a 4h | Moderada |
| De 4h a 6h | Alta |
| Acima de 6h | Muito alta |
| Descanso planejado | Marcação própria |

As intensidades serão apenas uma representação da duração registrada.

**Ao selecionar um dia**

**O sistema apresentará:**

- Tarefas planejadas.
- Tarefas concluídas.
- Tarefas adiadas.
- Tempo de foco.
- Distribuição por categoria.
- Sessões realizadas.
- Motivos de impedimento.
- Reflexão diária.
- Experiência conquistada.

**Indicadores de consistência**

- Dias com atividade.
- Dias de descanso planejado.
- Dias sem atividade registrada.
- Média de tempo por dia ativo.
- Percentual de dias planejados com atividade.
- Distribuição de produtividade por dia da semana.

### 5.7. Análise de conclusão de tarefas

**Pergunta que deverá responder**

Estou conseguindo cumprir aquilo que me proponho a fazer?

Essa seção apresentará a distribuição dos resultados das tarefas planejadas.

**Indicadores**

- Tarefas planejadas.
- Tarefas concluídas.
- Tarefas pendentes.
- Tarefas reagendadas.
- Tarefas canceladas.
- Prioridades concluídas.
- Taxa de conclusão geral.
- Taxa de conclusão por categoria.

**Tarefas frequentemente adiadas**

O sistema apresentará uma lista de atividades que foram reagendadas repetidamente.

| Tarefa | Adiamentos | Primeiro planejamento |
| --- | --- | --- |
| Publicar artigo no LinkedIn | 5 | 03/12 |
| Finalizar documentação do RAG | 3 | 08/12 |
| Revisar currículo | 2 | 10/12 |

O usuário poderá abrir cada tarefa e consultar seu histórico.

Essa informação permitirá identificar atividades que estão sendo constantemente evitadas ou que precisam ser divididas em etapas menores.

### 5.8. Análise de impedimentos

**Pergunta que deverá responder**

Quais fatores estão dificultando minha execução?

Essa seção utilizará os motivos informados durante o encerramento diário e os reagendamentos.

**Exemplo:**

| Motivo | Ocorrências | Participação |
| --- | --- | --- |
| Distração | 8 | 32% |
| Planejamento excessivo | 6 | 24% |
| Cansaço | 5 | 20% |
| Dificuldade técnica | 4 | 16% |
| Imprevisto | 2 | 8% |

**Funcionalidades**

- Classificar impedimentos por frequência.
- Comparar ocorrências com o período anterior.
- Filtrar impedimentos por categoria.
- Consultar as tarefas relacionadas.
- Visualizar observações registradas pelo usuário.
- Identificar impedimentos recorrentes ao longo das semanas.
- Mostrar quantas pendências ficaram sem motivo informado.

Os dados representarão os motivos relatados pelo usuário. O sistema não deverá atribuir automaticamente falta de disciplina ou procrastinação a uma tarefa não concluída.

### 5.9. Análise de concentração

**Pergunta que deverá responder**

Como estão sendo minhas sessões de trabalho e estudo?

**Indicadores**

- Total de sessões realizadas.
- Duração média das sessões.
- Tempo médio de foco por dia.
- Quantidade de sessões interrompidas.
- Quantidade de pausas.
- Períodos com maior concentração de sessões.
- Tempo registrado manualmente.

**Distribuição por horário**

| Período | Tempo de foco |
| --- | --- |
| 06h–09h | 8h30 |
| 09h–12h | 10h |
| 12h–15h | 2h |
| 15h–18h | 6h |
| 18h–21h | 3h30 |

O usuário poderá identificar em quais horários costuma realizar mais atividades.

Essa análise deverá ser apresentada como um indicador de comportamento. O horário com maior volume de estudo não necessariamente representa o horário de maior capacidade cognitiva.

### 5.10. Acompanhamento de entregas

**Pergunta que deverá responder**

Quais resultados concretos estou produzindo?

Ao criar ou editar uma tarefa, o usuário poderá marcá-la como uma entrega.

**Exemplos:**

- Publicar um projeto no GitHub.
- Finalizar a implementação de um recurso.
- Realizar o deploy de uma aplicação.
- Publicar um artigo técnico.
- Finalizar uma certificação.
- Enviar uma candidatura.

**Informações apresentadas**

- Quantidade de entregas concluídas.
- Distribuição por categoria.
- Comparação com o período anterior.
- Histórico de entregas.
- Tempo investido nas tarefas de entrega.
- Links ou referências opcionais associados.

**Exemplo de histórico**

```text
DEZEMBRO — 4 ENTREGAS

18/12  Implementação do Query Processor
Engenharia de IA

15/12  Publicação sobre busca híbrida
Carreira

12/12  Deploy do projeto HealthUp
Desenvolvimento

08/12  Finalização do pipeline de avaliação
Engenharia de IA
```

Essa funcionalidade também poderá servir como um registro de realizações para futuras atualizações do currículo e publicações no LinkedIn.

### 5.11. Organização visual do dashboard

Embora o dashboard possua diversas informações disponíveis, não apresentaria tudo simultaneamente.

Dividiria o conteúdo em três abas internas.

| Visão geral | Execução | Diagnóstico |
| --- | --- | --- |
| Indicadores principais | Planejado versus realizado | Impedimentos |
| Insights automáticos | Conclusão de tarefas | Tarefas adiadas |
| Calendário de consistência | Sessões de concentração | Erros de estimativa |
| Distribuição por categoria | Tipos de atividade | Padrões recorrentes |
| Metas semanais | Entregas | Histórico de reflexões |

A aba Visão geral será exibida por padrão e deverá ser suficiente para uma análise rápida da semana.

## 6. Insights automáticos

O sistema deverá interpretar os dados registrados e apresentar observações sobre o desempenho do usuário.

Inicialmente, esses insights serão produzidos a partir de regras e comparações das próprias métricas, sem depender de um modelo de inteligência artificial.

### 6.1. Estrutura dos insights

Os insights serão divididos em três grupos.

- Pontos positivos.
- Pontos de atenção.
- Sugestões de melhoria.

Para evitar excesso de informações, serão exibidos inicialmente até três pontos positivos, três pontos de atenção e uma recomendação principal.

### 6.2. Regras de identificação

A tabela abaixo apresenta os critérios iniciais sugeridos. Os limites numéricos poderão ser ajustados após um período de utilização.

| Situação identificada | Observação apresentada |
| --- | --- |
| Aumento da taxa de conclusão | Evolução na capacidade de execução |
| Aumento das prioridades concluídas | Melhoria na realização das atividades importantes |
| Meta semanal atingida | Reconhecimento do objetivo alcançado |
| Aumento de entregas | Crescimento na produção de resultados |
| Tarefa adiada três vezes ou mais | Sugestão de divisão em etapas menores |
| Meta abaixo de 70% ao final da semana | Sugestão de revisão do planejamento |
| Planejamento excessivo recorrente | Sugestão de reduzir a carga planejada |
| Estimativas frequentemente ultrapassadas | Sugestão de reservar mais tempo para atividades semelhantes |
| Mesmo impedimento registrado repetidamente | Destaque para a dificuldade recorrente |
| Prioridades com baixa conclusão | Sugestão de executar prioridades no início do dia |
| Redução de atividades práticas | Alerta quando houver uma meta prática relacionada |
| Categoria prioritária sem atividade | Sugestão de revisar a distribuição do tempo |

### 6.3. Exemplo de resultado

**Resumo da sua semana**

Você registrou 28h30 de foco e concluiu 80% das atividades planejadas.

**Pontos positivos**

- Sua taxa de conclusão aumentou 14 pontos percentuais.
- Você realizou quatro entregas, duas a mais que na semana anterior.
- Todas as metas de estudo de AWS foram atingidas.

**Pontos de atenção**

- Cinco tarefas foram adiadas por excesso de planejamento.
- A publicação de um artigo técnico foi reagendada quatro vezes.
- Você atingiu 60% da meta de desenvolvimento de projetos.

**Sugestão para a próxima semana**

Reserve a primeira sessão de concentração de segunda-feira para desenvolver o artigo técnico, dividindo sua produção em rascunho, revisão e publicação.

**Restrições**

- Não apresentar conclusões sem dados suficientes.
- Não interpretar correlação como causa.
- Não produzir recomendações contraditórias.
- Não classificar descansos planejados como falhas.
- Permitir consultar os dados que originaram cada insight.
- Priorizar observações que possam resultar em uma ação concreta.

## 7. Metas semanais

O usuário poderá determinar quanto tempo pretende investir em cada categoria durante a semana.

### 7.1. Cadastro de metas

**Cada meta possuirá:**

- Categoria.
- Quantidade de horas desejadas.
- Semana de início.
- Repetição semanal opcional.
- Situação ativa ou inativa.

### 7.2. Acompanhamento

```text
METAS DA SEMANA

Engenharia de IA
████████████████░░░░   12h / 15h    80%

AWS
████████████████████   10h / 10h   100%

Desenvolvimento
████████████░░░░░░░░    3h / 5h     60%

Inglês
██████████░░░░░░░░░░    1h30 / 3h   50%
```

**Informações disponíveis**

- Meta estabelecida.
- Tempo acumulado.
- Tempo restante.
- Percentual de conclusão.
- Histórico das semanas anteriores.
- Quantidade de semanas em que a meta foi atingida.

As alterações nas metas futuras não deverão modificar automaticamente os resultados das semanas anteriores.

## 8. Sistema de gamificação

A gamificação deverá estimular o usuário a executar suas atividades e tornar sua evolução perceptível.

O sistema será integrado à experiência de produtividade sem exigir gerenciamento constante de mecânicas de RPG.

### 8.1. Identidade do usuário

Na primeira utilização, permitir definir o nome de exibição ou continuar com um nome provisório. Iniciar no nível 1, Rank E, com 0 XP e nenhum título equipado. O emblema do Rank ocupa o destaque do Perfil. Os emblemas de conquista formam a coleção pessoal.

### 8.2. Sistema de experiência — XP

O usuário ganha XP ao concluir uma quest. O tempo de foco alimenta o Caminho do Cultivo, sem conceder XP por minuto.

Para evitar que o cadastro de uma tarefa exija o preenchimento de muitos campos, sugiro calcular inicialmente a recompensa com base no tempo estimado antes do início da execução.

| Tempo estimado | Experiência sugerida |
| --- | --- |
| Até 15 minutos | 10 XP |
| 16 a 30 minutos | 20 XP |
| 31 a 60 minutos | 40 XP |
| 61 a 90 minutos | 60 XP |
| 91 a 120 minutos | 80 XP |
| Acima de 120 minutos | 100 XP |
| Sem estimativa | 20 XP |

**Bonificações adicionais**

| Evento | Bônus sugerido |
| --- | --- |
| Concluir uma prioridade | +10 XP |
| Concluir todas as prioridades planejadas | +30 XP |
| Concluir uma entrega | +30 XP |
| Atingir uma meta semanal | +50 XP |
| Realizar a revisão diária | +10 XP |

**Regras gerais**

- Cada tarefa concederá sua recompensa somente uma vez por conclusão válida.
- Cada ocorrência recorrente poderá gerar sua própria recompensa.
- Desfazer uma conclusão reverterá a experiência correspondente.
- Uma recompensa já recebida não poderá ser obtida repetidamente pela mesma ação.
- O tempo adicional gasto além da estimativa não aumentará automaticamente a recompensa.
- Não haverá perda de experiência por inatividade.
- Os bônus diários e semanais não poderão ser recebidos repetidamente no mesmo período.

Esses valores são uma proposta inicial de balanceamento. O objetivo será validar se a velocidade de evolução é satisfatória durante o uso real.

Os bônus de prioridade e de entrega se somam ao XP base. O bônus diário exige ao menos uma prioridade planejada. Cada meta atingida rende seu bônus uma vez por categoria e semana. Alterar uma estimativa depois do início não aumenta a recompensa. O XP de uma conquista é concedido uma única vez e separado do XP de tarefa.

### 8.3. Nível e Rank

Mostrar XP acumulado, nível atual, progresso dentro do nível, XP restante e próximo Rank com nível necessário. Ao subir de nível, preservar o excedente. O Rank acompanha o nível automaticamente. No topo, mostrar o Rank alcançado sem sugerir uma promoção inexistente. A curva de XP por nível fica para validação. Usar valores demonstrativos consistentes no protótipo.

| Rank | A partir do nível | Classificação | Emblema |
|---|---:|---|---|
| E | 1 | Desperto | Cristal cinza simples |
| D | 10 | Aprendiz | Cristal verde com moldura metálica |
| C | 20 | Veterano | Escudo azul ornamentado |
| B | 30 | Elite | Escudo roxo com asas e runas |
| A | 40 | Mestre | Coroa vermelha com elementos arcanos |
| S | 50 | Ascendente | Insígnia dourada com aura pulsante |
| SS | 75 | Monarca | Insígnia azul celestial com partículas |
| SSS | 100 | Transcendente | Insígnia branca prismática |

### 8.4. Raridades e recompensas

O Rank identifica a progressão geral do usuário. A raridade identifica a dificuldade de cada conquista. Usar símbolo e texto além da cor. Cada conquista concede um emblema próprio, o XP da raridade e, quando indicado, um título equipável.

| Raridade | Cor | XP adicional |
|---|---|---:|
| Comum | Cinza | 25 |
| Incomum | Verde | 50 |
| Rara | Azul | 100 |
| Épica | Roxo | 250 |
| Lendária | Dourado | 500 |
| Mítica | Vermelho | 1.000 |

### 8.5. Critérios de contagem

- Contar cada tarefa concluída uma vez, inclusive cada ocorrência recorrente. Reagendar não cria outra tarefa. Entregas são tarefas concluídas com a marca de entrega. Não exigir link.
- Somar tempo efetivo de sessões e registros manuais válidos, sem intervalos, pausas ou sobreposição em duplicidade.
- Para o Estrategista, contar dias com uma a três prioridades originais, todas concluídas na data planejada. Fixar a lista ao iniciar a primeira atividade do dia, permitindo planejar pela manhã. Remover ou adiar uma prioridade posteriormente não apaga o compromisso. Dias sem prioridades não contam.
- Para a Vontade, um dia planejado é cumprido ao concluir pelo menos uma prioridade ou atingir a meta diária de foco previamente configurada. Sem meta diária, vale a prioridade. Avisar se não houver critério definido. Descansos ficam fora da conta.
- Uma semana consistente exige pelo menos três dias planejados antecipadamente e 80% ou mais desses dias cumpridos. Quatro de cinco bastam. Usar o início de semana configurado e apurar ao fechar a semana. Preservar o plano histórico. Semanas acumuladas não precisam ser consecutivas, exceto onde indicado nos segredos. Distinguir no Dashboard “dia com atividade” de “dia cumprido”.
- Não perder conquistas por inatividade. Ao corrigir uma conclusão indevida, reverter o XP da ação e os bônus condicionais inválidos, sem duplicá-los ao refazer. Marcos já concedidos permanecem registrados e não pagam XP outra vez.
- Cada feito lendário requer todas as condições cumulativamente. Mostrar uma barra por requisito. Ambos concedem moldura exclusiva. O feito mítico também libera um efeito opcional para o nome.

### 8.6. Catálogo completo • 36 conquistas e 15 títulos

Cada linha define nome, condição, texto narrativo, raridade e título. Registrar também o emblema, o progresso atual, o estado, a data de desbloqueio e o XP recebido. O traço indica ausência de título. As condições secretas abaixo são de uso interno e só aparecem ao usuário após o desbloqueio.

#### Caminho do Caçador • quests concluídas

| Conquista | Requisito | Descrição | Raridade | Título |
|---|---|---|---|---|
| O Despertar | 1 quest | O sistema reconheceu sua presença. Sua primeira missão ficou registrada. | Comum | O Desperto |
| Aprendiz da Guilda | 10 quests | Seu nome apareceu no registro da guilda. | Incomum | — |
| Caçador de Missões | 50 quests | A guilda já sabe a quem confiar uma missão difícil. | Rara | — |
| Guerreiro Veterano | 100 quests | Cem batalhas deixaram marcas na sua lâmina. | Rara | Guerreiro Veterano |
| Executor Implacável | 500 quests | Quinhentas missões levam o seu selo. | Épica | — |
| Senhor das Mil Batalhas | 1.000 quests | Os cronistas reservaram um volume inteiro para seus feitos. | Lendária | Senhor das Mil Batalhas |

#### Caminho do Cultivo • tempo de foco acumulado

| Conquista | Requisito | Descrição | Raridade | Título |
|---|---|---|---|---|
| Primeiro Cultivo | 30 minutos | Por alguns instantes, o mundo silenciou. | Comum | — |
| Percepção do Qi | 5 horas | Você sentiu a primeira corrente de energia. | Incomum | — |
| Fundação Espiritual | 25 horas | Pedra por pedra, você firmou os alicerces do cultivo. | Rara | — |
| Formação do Núcleo Dourado | 100 horas | A energia de cada sessão se condensou num núcleo dourado. | Épica | Cultivador do Núcleo Dourado |
| Nascimento da Alma | 250 horas | Uma nova consciência desperta no centro do núcleo. | Épica | — |
| Tribulação Celestial | 500 horas | Os céus reconheceram seu avanço. A tempestade chegou. | Lendária | — |
| Ascensão Imortal | 1.000 horas | Você cruzou a última fronteira do reino mortal. | Mítica | Imortal |

#### Caminho da Vontade • semanas consistentes acumuladas

| Conquista | Requisito | Descrição | Raridade | Título |
|---|---|---|---|---|
| Chama Persistente | 1 semana | A primeira chama resistiu ao vento. | Incomum | — |
| Coração de Ferro | 4 semanas | A repetição começou a temperar sua vontade. | Rara | — |
| Espírito Indomável | 8 semanas | Mesmo nos dias difíceis, você reencontrou o caminho. | Rara | Espírito Indomável |
| Juramento Inquebrável | 12 semanas | Sua palavra ganhou o peso de um juramento. | Épica | — |
| Coração do Dragão | 26 semanas | A chama que você alimentou agora pulsa no peito de um dragão. | Lendária | — |
| O Inabalável | 52 semanas | As estações mudaram e você continuou voltando ao caminho. | Mítica | O Inabalável |

#### Caminho da Criação • entregas concluídas

| Conquista | Requisito | Descrição | Raridade | Título |
|---|---|---|---|---|
| A Primeira Obra | 1 entrega | Uma ideia ganhou forma em suas mãos. | Incomum | — |
| Forjador de Destinos | 5 entregas | Cada golpe na forja abriu uma nova possibilidade. | Rara | — |
| Mestre da Forja | 10 entregas | Suas obras carregam uma assinatura reconhecível. | Rara | Mestre da Forja |
| Arquiteto de Sonhos | 25 entregas | Onde havia esboços, agora se ergue uma cidade. | Épica | — |
| Criador de Relíquias | 50 entregas | As obras saídas da sua forja atravessam gerações. | Lendária | — |
| Forjador de Mundos | 100 entregas | Cem obras depois, você já pode traçar o mapa de um mundo. | Mítica | Forjador de Mundos |

#### Caminho do Estrategista • dias com todas as prioridades cumpridas

| Conquista | Requisito | Descrição | Raridade | Título |
|---|---|---|---|---|
| Precisão Absoluta | 1 dia | Você escolheu o alvo e cumpriu sua missão. | Comum | — |
| Estrategista | 10 dias | Você aprendeu a reconhecer a batalha decisiva. | Rara | — |
| General Invicto | 50 dias | Cada movimento do seu exército tem um propósito. | Épica | — |
| Monarca da Ordem | 100 dias | Mesmo em meio ao caos, você sabe o que vem primeiro. | Lendária | Monarca da Ordem |

#### Conquistas secretas

| Conquista | Requisito | Descrição | Raridade | Título |
|---|---|---|---|---|
| O Retorno do Herói | Concluir uma quest após 7 dias completos sem atividade registrada, havendo atividade anterior. | A guilda guardou o seu lugar. | Incomum | — |
| Rompedor de Correntes | Concluir a mesma quest após adiá-la em 3 datas distintas. | O último elo caiu. Uma missão antiga chegou ao fim. | Rara | Rompedor de Correntes |
| Do Conhecimento à Realidade | Na mesma semana e categoria, concluir um estudo teórico, uma prática e uma entrega. | O saber deixou as páginas do manuscrito e ganhou forma. | Rara | — |
| Ressurgido das Cinzas | Após 2 semanas planejadas seguidas abaixo de 50% de dias cumpridos, alcançar 2 semanas consistentes seguidas. | Sob as cinzas ainda havia uma centelha. | Épica | Ressurgido das Cinzas |
| Anomalia do Sistema | Por 4 semanas seguidas, atingir todas as metas semanais previamente definidas (mínimo 1 por semana), cumprir todas as prioridades em pelo menos 80% dos dias planejados e concluir ao menos 1 entrega por semana. | O sistema solicitou uma reavaliação da sua classificação. | Épica | Anomalia do Sistema |

#### Feitos lendários

| Conquista | Requisito | Descrição | Raridade | Título |
|---|---|---|---|---|
| O Monarca sem Coroa | 250 h de foco, 500 quests, 15 entregas e 12 semanas consistentes. | A guilda reconheceu seu reinado antes mesmo da coroação. | Lendária | Monarca sem Coroa |
| Aquele que Desafiou os Céus | 1.000 h de foco, 1.000 quests, 50 entregas, 52 semanas consistentes e 100 dias com todas as prioridades cumpridas. | Os céus traçaram um limite. Você escreveu o próximo capítulo. | Mítica | Aquele que Desafiou os Céus |

### 8.7. Feedback e desbloqueios

| Evento | Resposta visual |
|---|---|
| Quest concluída | Confirmação discreta de cerca de 2 segundos, nome, XP ganho e atualização da barra. |
| Novo nível | Realce breve da barra e do número, sem interromper a ação. |
| Conquista | Emblema, nome, raridade, narrativa, requisito atingido, XP e recompensa. Ações “Continuar” e “Equipar” quando houver título. |
| Segredo revelado | “Alerta do sistema”, condição satisfeita e revelação do emblema, requisito e prêmio. |
| Promoção de Rank | Transição entre os dois emblemas, classificação e novo Rank. Usar ondas de energia e iluminação com moderação. |

Agrupar eventos simultâneos em uma sequência única. Aguardar pausa ou término do foco para pedir interação. Permitir dispensar e rever no histórico sem conceder bônus novamente. Respeitar as preferências de som e movimento.

## 9. Tela Perfil

### 9.1. Identidade e estatísticas

Destacar o emblema atual, nome, título, nível, XP, próximo Rank e data de início. Exibir horas de foco, quests, prioridades, entregas, dias ativos, semanas consistentes e conquistas obtidas sobre 36. Os totais são históricos, independentes dos filtros do Dashboard.

### 9.2. Central de conquistas

Mostrar as três conquistas públicas mais próximas e as últimas desbloqueadas. Ordenar as próximas por percentual concluído, usando para os feitos combinados o requisito menos avançado. Omitir segredos bloqueados. Sem histórico, apresentar os primeiros marcos disponíveis.

Organizar a coleção completa em sete grupos expansíveis, com contador por grupo. Diferenciar bloqueada, em progresso e obtida. Selecionar um emblema abre requisitos, progresso, descrição, recompensas e data quando obtida. Antes de revelar um segredo, mostrar apenas o espaço reservado. Não antecipar a condição em filtros, títulos ou notificações.

### 9.3. Títulos e personalização

Permitir consultar os títulos obtidos, sua origem, raridade e data. Equipar um por vez, trocar ou remover. Refletir a escolha imediatamente em Hoje e Perfil. Permitir selecionar a moldura e o efeito de nome já desbloqueados. Todos os elementos são cosméticos, sem multiplicador de XP.

### 9.4. Histórico de evolução

Exibir em ordem cronológica inversa os níveis, promoções, conquistas e títulos liberados. Abrir o detalhe de cada registro. Se ainda não houver evento, indicar o primeiro marco disponível.

## 10. Configurações

As configurações serão acessadas por um menu secundário.

### 10.1. Preferências de produtividade

- Duração padrão do Pomodoro.
- Duração dos intervalos.
- Intervalo longo.
- Quantidade de sessões antes do intervalo longo.
- Modo de concentração padrão.
- Tempo disponível para atividades por dia.
- Meta diária opcional de foco, distinta da disponibilidade de tempo e das metas semanais por categoria.
- Dias de descanso planejados.
- Primeiro dia da semana.

### 10.2. Preferências visuais

- Ativar ou desativar animações.
- Reduzir efeitos visuais.
- Ativar ou desativar sons.
- Ajustar volume.
- Selecionar o cenário de fundo entre os disponíveis.

### 10.3. Personalização

- Gerenciar categorias.
- Gerenciar tipos de atividade.
- Gerenciar metas semanais.
- Gerenciar motivos de impedimento.
- Alterar o nome de exibição do usuário.

## 11. Persistência, histórico e backup

Considerando que a aplicação inicialmente funcionará localmente e acumulará informações pessoais relevantes, a preservação dos dados deverá fazer parte do MVP.

### 11.1. Persistência

**Deverão permanecer armazenados:**

- Tarefas e respectivos históricos.
- Sessões de concentração.
- Registros manuais de tempo.
- Planejamentos anteriores.
- Categorias.
- Metas semanais.
- Reflexões diárias.
- Impedimentos.
- Nome, Rank, emblemas, moldura, títulos disponíveis e título equipado.
- Progresso das 36 conquistas, datas de desbloqueio, bônus já recebidos e histórico de promoções.
- Experiência e níveis.
- Recompensas desbloqueadas.
- Configurações pessoais.

### 11.2. Backup

**O usuário poderá:**

- Exportar todos os dados da aplicação.
- Consultar a data do último backup.
- Restaurar um backup anterior.
- Visualizar um resumo dos dados antes da restauração.
- Receber um aviso antes de substituir informações existentes.

### 11.3. Exportação

**Formatos desejados para o MVP:**

| Formato | Finalidade |
| --- | --- |
| JSON | Backup completo e restauração |
| CSV | Análise externa das tarefas e sessões |
| Markdown | Exportação das reflexões e resumos para o Obsidian |

## 12. Limites desta versão

Ficam fora do MVP personagens, avatares animados, classes, atributos, skins, armas, inventário, loja e combate. A identidade visual é construída com emblemas, títulos e molduras. Não premiar dias perfeitos, trabalho de madrugada, sessões excessivamente longas ou sequências diárias obrigatórias. Integrações com IA, Obsidian e GitHub, autenticação, nuvem e aplicativo móvel ficam para avaliação futura. A exportação em Markdown continua prevista.
