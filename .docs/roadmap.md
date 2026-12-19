# Roteiro: Aether System

> Escrito pela skill `nb:feature-brief`. Atualize o status a cada etapa concluída.
> O produto já está especificado em `.docs/reference/aether-codex/PROJETO.md` (Aether Codex). Este roteiro define **como** recriá-lo no padrão nb e **o que muda** em relação ao original (seção "Decisões"). Em conflito, vale este roteiro.

## Visão geral

Aplicação pessoal de produtividade gamificada, em português, para uma pessoa só, no navegador do desktop. O jogador planeja as missões (quests) do dia, registra sessões de foco, encerra o dia com uma revisão e acompanha a evolução (XP, nível, Rank, atributos, conquistas e títulos) e o desempenho (dashboard). É a recriação do Aether Codex com o nome Aether System, **com o visual idêntico ao da V8** (ver `design.md`).

## Perfis e acessos

| Perfil | Como entra | O que pode fazer | O que não pode ver |
|---|---|---|---|
| Jogador (único) | sem login: abre o app no próprio computador | tudo | — |

Não há login, contas nem papéis nesta versão (decisão do usuário). A API escuta só em `localhost`. Todos os dados pertencem ao único jogador: **não existe filtro por dono** e não há respostas 403/404 por acesso.

## Permissões

| Entidade | Ver | Criar | Editar | Excluir |
|---|---|---|---|---|
| Todas | Jogador | Jogador | Jogador | Jogador (exclusão lógica onde houver histórico) |

## Áreas da aplicação

- **Hoje** (`/`): agenda do dia, missões, foco, revisão diária. Tela principal.
- **Dashboard** (`/dashboard`): Visão geral, Execução, Diagnóstico.
- **Perfil** (`/perfil`): identidade, Rank, atributos, conquistas, títulos, histórico.
- **Diálogos** (sem rota): Configurações (Foco, Visual, Sons, Categorias, Metas, Outros, Backup), editor e detalhes da quest, encerramento do dia, eventos de progresso, boas-vindas.

## Entidades principais

| Entidade | Quem cadastra | Depende de |
|---|---|---|
| Player (nome, cosméticos, preferências) | criado no primeiro acesso | — |
| Category, ActivityType, ImpedimentReason | seed inicial + jogador | — |
| Quest (+ QuestMove: histórico de datas) | jogador / recorrência | Category, ActivityType, Series |
| Series (recorrência) | jogador | Category, ActivityType |
| DayPlan (plano fixado do dia) | sistema, na primeira atividade do dia | Quest |
| FocusSession (+ ActiveRun: cronômetro em curso) | sistema / jogador (tempo manual) | Quest |
| DailyReview (+ motivos das pendências) | jogador | ImpedimentReason |
| WeeklyGoal | jogador | Category |
| Achievement (conquistas obtidas) e ProgressEvent (histórico) | sistema | tudo acima |

## Arquitetura (vale para todas as etapas)

- **Regras de progressão num pacote puro** `packages/domain` (TypeScript, sem dependências de framework), usado pela API e pela web. XP, nível, Rank e conquistas são **derivados dos fatos** (quests, sessões, planos, revisões, metas) por uma função `ledger`, como na V8 (`.docs/reference/aether-codex/domain/index.mjs`). O banco guarda fatos; o progresso é calculado.
- **API NestJS + Prisma (PostgreSQL)**, uma feature por módulo (`apps/api/src/modules/<feature>`), padrão `nb:backend-patterns`. Datas de calendário como `String` `YYYY-MM-DD` (o "dia" do jogador); instantes como `DateTime`; tempos em **segundos** (`Int`).
- **Fuso:** variável `APP_TIMEZONE` (padrão `America/Sao_Paulo`). O "hoje" é calculado nesse fuso pelo `packages/domain` e devolvido pela API (`GET /api/player` traz `today`). A web usa esse valor e o mesmo fuso para perceber a virada do dia.
- **Web:** telas com os blocos de `components/aether` e a marcação dos templates da V8 (`design.md`); dados só via TanStack Query (`nb:frontend-patterns`).
- **Erros:** toda falha de gravação aparece para o jogador em português: dentro do diálogo aberto (`fail`) ou no aviso (`toast`). Nunca falhar em silêncio, nunca mensagem em inglês ("Failed to fetch" vira "Não foi possível falar com o servidor local. Verifique se o Aether está rodando.").
- **Sons:** as etapas que disparam eventos sonoros chamam `useSound().play('<evento>')` a partir da etapa 11; antes dela, deixam o ponto de chamada pronto via `useAetherUi().emit` ou um comentário `// som: <evento>` no lugar exato.

## Decisões (mudanças em relação ao Aether Codex)

| # | Decisão |
|---|---|
| D1 | Nome **Aether System** em todo lugar onde aparecia "Aether Codex" (título da aba, textos, exportações, nomes de arquivo). O logo continua **AETHER**. |
| D2 | **Visual idêntico à V8** (`design.md`). Nada de shadcn/Tailwind nas telas do Aether. |
| D3 | **Sem login.** Uma pessoa só. PostgreSQL no Docker, em tabelas (não um documento JSON único). |
| D4 | **Conquistas revogáveis.** Só as do **Caminho do Cultivo** (tempo de foco, índices 6–12) são permanentes depois de obtidas. Todas as outras (Caçador, Vontade, Criação, Estrategista, secretas e os dois feitos lendários) valem **enquanto a condição for verdadeira**: se uma ação for desfeita e a condição deixar de valer, a conquista é revogada — some o XP dela, o título/moldura/efeito que ela liberava é desequipado se estiver em uso, e o histórico registra "revogada". Reconquistar paga o XP de novo e registra novo desbloqueio. |
| D5 | **Nível e Rank refletem sempre o XP real** (podem cair). A animação de promoção de Rank só toca quando o Rank sobe acima do maior Rank já alcançado (sem repetir animação por desfazer/refazer); o histórico registra quedas e retomadas. |
| D6 | **Prioridade original cancelada, removida ou adiada conta como não cumprida** (comportamento da V8, mantido): o dia não ganha o bônus de +30 nem conta para o Estrategista. |
| D7 | **Virada da meia-noite com foco em curso:** a sessão é dividida em duas, sem parar o relógio — a parte até 23:59:59 fica no dia anterior, a parte depois da meia-noite no dia novo. A página **não recarrega** na virada: a tela passa a mostrar o novo dia (se houver diálogo aberto, espera ele fechar). |
| D8 | Sem modo de teste de 10 s e sem o botão Demonstração (eram da prévia). O app começa vazio, no nível 1, Rank E. |

## Correções de bugs do original (obrigatórias)

| # | Bug no Aether Codex | Comportamento correto | Etapa |
|---|---|---|---|
| B1 | Conflito de gravação (409) que "Tentar novamente" nunca resolvia | Não se aplica: gravação por entidade. Toda falha de gravação mostra mensagem e permite tentar de novo; nada é perdido em silêncio. | 2 |
| B2 | Aviso de erro escondido atrás do diálogo aberto | Erro dentro do diálogo (`fail`) quando houver um aberto | 2 |
| B3 | Concluir quest atrasada ou sem data contava como adiamento, podia tirar a prioridade e o desfazer não devolvia a data | Concluir não é adiamento: não entra em `deferred`, não tira prioridade, e desfazer devolve a quest à data anterior | 1, 2 |
| B4 | Ligar/desligar Entrega ou Prioridade numa quest concluída mudava o XP | Esses campos ficam bloqueados enquanto a quest estiver concluída ("Desfaça a conclusão para alterar") | 2 |
| B5 | "Trocar tarefa" durante o foco parava o relógio e marcava a sessão como interrompida | Troca encerra a parte da sessão anterior como concluída (não interrompida) e continua contando na nova quest | 4 |
| B6 | Comparação "mesmos dias decorridos" do mês invadia o período atual | O período de comparação nunca passa do dia anterior ao início do período atual | 9 |
| B7 | Texto colado muito longo travava todas as gravações | Limites nos campos, com `maxlength` na tela e validação com mensagem na API (título 200; descrição, nota e reflexões 2.000; referência 500) | 2, 5 |
| B8 | Sessão recuperada além do limite voltava em 00:00 e só podia ser "Interrompida" | Na recuperação, se o tempo já atingiu o limite, a sessão é encerrada como concluída e o ciclo avança | 4 |
| B9 | "Esta e futuras" para uma data anterior duplicava ocorrências | A série antiga termina em `min(nova data, ocorrência)` e as pendentes a partir da nova data são removidas antes da série nova gerar as suas | 3 |
| B10 | Mensagens de erro em inglês | Sempre em português | 2 |
| B11 | Contador de ciclos do Pomodoro nunca zerava | Zera depois da pausa longa e na virada do dia | 4 |
| B12 | Cópia antes da restauração crescia sem limite | Guardar só as 3 mais recentes | 12 |
| B13 | Proteção de fórmula no CSV não cobria `\t` e `\r` | Prefixar com `'` valores que começam com `=`, `+`, `-`, `@`, `\t` ou `\r` | 12 |
| B14 | Validação de sobreposição de sessões guardava o fim errado | Sessões do mesmo dia não se sobrepõem (usar o maior fim) | 4 |
| B15 | Série com primeira data no passado só gerava os dias passados ao navegar até eles | Ao criar a série, gerar as ocorrências de `first` até hoje | 3 |
| B16 | "Pular ocorrência" não usava `skip` | Pular grava a data em `skip` da série e remove a ocorrência pendente | 3 |
| B17 | Checkpoint do foco podia se perder ao fechar a aba | Checkpoint no `pagehide`/aba oculta com `keepalive` (ou `sendBeacon`) | 4 |
| B18 | `dur` gerava espaços duplos ("1h  5s") | Formatação sem espaços sobrando | 1 |
| B19 | Quest inexistente (id de backup inconsistente) derrubava a tela | Tratar com nome padrão "Quest removida" | 4, 12 |

## Etapas

### 0. Base e casca visual — [x] concluída
- **Entrega:** projeto nb, banco, referência do original, prints da V8 e a casca do Aether (CSS, fontes, sons, cabeçalho, fundo, diálogo, boas-vindas).

### 1. Domínio de progressão — [x] concluída
- **Entrega:** `packages/domain` com datas no fuso, formatação, XP, nível, Rank, catálogo das 36 conquistas e 15 títulos, requisitos, `ledger`, atributos e recorrência, com testes.
- **Por que agora:** todas as etapas calculam algo com essas regras.
- **Caminho:** manual · prompt `.docs/prompts/01-dominio.md`.

### 2. Hoje e quests — [x] concluída
- **Entrega:** jogador, categorias/tipos/motivos iniciais, quests (criar, editar, detalhes, concluir, desfazer, prioridades, datas, sem data, reagendar, duplicar, cancelar, remover, ordenar), tela Hoje com identidade, resumo do dia e lista; primeiro acesso; contagem das boas-vindas.
- **Depende de:** 1 · prompt `.docs/prompts/02-hoje-e-quests.md`.

### 3. Recorrência — [x] concluída
- **Depende de:** 2 · prompt `.docs/prompts/03-recorrencia.md`.

### 4. Foco — [x] concluída
- **Depende de:** 2 · prompt `.docs/prompts/04-foco.md`.

### 5. Encerramento do dia — [x] concluída
- **Depende de:** 2, 4 · prompt `.docs/prompts/05-encerramento-do-dia.md`.

### 6. Categorias, tipos, motivos e metas semanais — [x] concluída
- **Depende de:** 2 · prompt `.docs/prompts/06-categorias-e-metas.md`.

### 7. Conquistas e eventos de progresso — [x] concluída
- **Depende de:** 3, 4, 5, 6 · prompt `.docs/prompts/07-conquistas.md`.

### 8. Perfil — [x] concluída
- **Depende de:** 7 · prompt `.docs/prompts/08-perfil.md`.

### 9. Dashboard · Visão geral — [x] concluída
- **Depende de:** 5, 6 · prompt `.docs/prompts/09-dashboard-visao-geral.md`.

### 10. Dashboard · Execução e Diagnóstico — [x] concluída
- **Depende de:** 9 · prompt `.docs/prompts/10-dashboard-execucao-diagnostico.md`.

### 11. Configurações e sons — [x] concluída
- **Depende de:** 7 · prompt `.docs/prompts/11-configuracoes-e-sons.md`.

### 12. Backup e exportação — [x] concluída
- **Depende de:** 7 · prompt `.docs/prompts/12-backup.md`.

### 13. Foco absoluto — [x] concluída
- **Depende de:** 4, 7 · prompt `.docs/prompts/13-foco-absoluto.md`.

## Fora da primeira versão

- Login, várias contas, nuvem, celular.
- Integrações (Obsidian, GitHub, IA).
- Botão Demonstração e cenários fictícios.

## Decisões em aberto

- Nenhuma.
