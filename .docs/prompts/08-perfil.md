# Perfil

## Contexto
Seção 2 do `PROJETO.md` ("Perfil", "Atributos") e anexo 9. Na V8: `web/src/profile.js` — `profile`, `profileLayout`, `playerPanel`, `pickProfile`, `badgeRow`, `titleRow`, `cosmetics`, `rankMap`, `pointsView`, `attrRecords`, `emblem`, `medal`. Depende da etapa 7 (progresso, conquistas, títulos e eventos).

Prints: `34/35-perfil-resumo`, `36/37-perfil-atributos`, `38/39-perfil-conquistas`, `40/41-perfil-titulos`, `42/43-perfil-historico`, `44-perfil-todos-os-ranks`, `45-perfil-detalhe-conquista`, `46-perfil-titulo-equipado`, `56-cenario-primeiro-uso-perfil`.

## Objetivo
Tela `/perfil` com identidade e atributos à esquerda, seção ativa no centro e menu vertical à direita (Resumo, Atributos, Conquistas, Títulos, Histórico); em janelas menores os blocos se reorganizam (uma coluna até 800 px), como na V8.

## Regras de negócio
1. **Identidade** (`playerPanel`): emblema do Rank, "RANK X · Classe", nome (com efeito de nome se ligado), título equipado, nível, XP no nível, barra, "Faltam N XP para o nível N+1", XP acumulado, data de início, próximo Rank com nível necessário (no SSS, mostra o Rank alcançado sem sugerir promoção inexistente), "Ver todos os Ranks" (diálogo com os 8 Ranks, níveis e emblemas: `rankMap`).
2. **Atributos (lateral):** STR, INT e FÉ com os totais; clicar abre a aba Atributos.
3. **Resumo:** Foco, Quests, Prioridades concluídas, Entregas, Dias ativos, Semanas consistentes, Conquistas x/36 — totais históricos, independentes dos filtros do Dashboard. "Próximas conquistas" (3 públicas mais próximas por percentual; nos feitos combinados vale o requisito menos avançado; sem segredos; vazio: "Caminhos públicos completos.") e "Últimas obtidas" (3; vazio: "Conclua sua primeira quest para despertar.").
4. **Atributos (aba):** total por atributo com descrição e cor; lista das quests que deram os pontos (mais recentes primeiro), abrindo os detalhes da quest.
5. **Conquistas:** coleção em 7 grupos expansíveis com contador obtidas/total; estados bloqueada, em progresso (com %) e obtida (com data); segredos bloqueados aparecem só como espaço reservado ("Conquista secreta" com cadeado), sem nome nem condição. Clicar abre o detalhe (o diálogo da etapa 7, sem "desbloqueada").
6. **Títulos:** os 15, com origem, raridade, data e estado (Equipado / Disponível / Bloqueado; título secreto oculto até obter); Remover título; **cosméticos** (`cosmetics`): moldura padrão ou exclusiva (liberada pelas conquistas 34/35) e efeito de nome (liberado pela 35). Só o que estiver liberado pode ser escolhido.
7. **Histórico:** eventos em ordem cronológica inversa (níveis, promoções, quedas, conquistas — com "Título liberado" —, revogações e títulos), cada um abrindo seu detalhe; rever a promoção de Rank pelo histórico mostra o diálogo sem dar bônus. Vazio: indicar o primeiro marco disponível.
8. Tudo calculado na API a partir do progresso (etapa 7); a web não recalcula regras.

## API
`GET /profile` (identidade, totais históricos, atributos, próximas, últimas), `GET /profile/achievements` (coleção por grupo, com segredos mascarados), `GET /profile/attributes/:key/quests`, `GET /progress/events` (etapa 7), `PUT /player/title` e `PUT /player/cosmetics` (etapa 7).

## Telas
Layout `profileLayout` com `#innerProfile`, menu vertical (`vMenu`) e as cinco abas, iguais aos prints nas duas resoluções e na janela estreita.

## Fora do escopo
Edição do nome (fica em Configurações → Visual, etapa 11).

## Critérios de aceite
- **QUANDO** o jogador novo abre o Perfil **ENTÃO** vê nível 1, Rank E, 0 XP, Conquistas 0/36 e as mensagens de vazio.
- **QUANDO** conclui a primeira quest e abre o Perfil **ENTÃO** O Despertar aparece em Últimas obtidas e a coleção mostra Caminho do Caçador 1/6.
- **QUANDO** abre a aba Conquistas **ENTÃO** os segredos não obtidos aparecem sem nome.
- **QUANDO** equipa "O Desperto" na aba Títulos **ENTÃO** ele aparece como Equipado e na identidade (Perfil e Hoje).
- **QUANDO** desfaz a quest que liberou "O Desperto" **ENTÃO** o título volta a Bloqueado, deixa de estar equipado e o Histórico mostra "revogada".
- **QUANDO** clica em STR na lateral **ENTÃO** abre a aba Atributos com as quests que deram pontos de STR.
- **QUANDO** abre "Ver todos os Ranks" **ENTÃO** vê os 8 Ranks com níveis 1, 10, 20, 30, 40, 50, 75 e 100.
- **QUANDO** a janela tem 760 px de largura **ENTÃO** o Perfil fica em uma coluna sem rolagem horizontal.
- Telas iguais aos prints de referência.

## Implementação
Módulo `profile` na API (ou endpoints no `progress`), `features/profile` na web; testes de tela em `apps/web/e2e/profile.spec.ts`.
