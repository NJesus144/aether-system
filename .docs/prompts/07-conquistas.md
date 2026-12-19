# Conquistas e eventos de progresso

## Contexto
Seção 3 do `PROJETO.md` e anexo 8 (8.2 a 8.7). Na V8: `update()` em `web/src/interface.js` (desbloqueios, nível, Rank e fila), `profile.js` (`emblem`, `medal`, `badgeView`, `equip`, `replay`, `playQueue`, `currentBlock`), `complete()` em `today.js` (aviso de conclusão), cartão "Próxima conquista" em `today.js`. **Decisões D4 e D5 de `.docs/roadmap.md` (conquistas revogáveis, nível pelo XP real) mudam o comportamento da V8 e valem acima dela.** Usa `ledger`, `reconcileAchievements`, `requirements` e `nextAchievements` do `@aether/domain`. Depende das etapas 3, 4, 5 e 6 (todos os fatos que alimentam as conquistas).

Prints: `02-hoje` (cartão Próxima conquista), `08-hoje-proxima-conquista`, `45-perfil-detalhe-conquista`, `46-perfil-titulo-equipado`, `60/61/62-promocao-rank`, `63/64-cenario-conquista-epica`. Na V8 navegável: cenários "Conquista épica", "Segredo" e "Promoção" e o botão "Rever promoção".

## Objetivo
Conquistas são desbloqueadas e revogadas automaticamente conforme os fatos mudam; o jogador vê, em sequência e sem perder o que está fazendo, a confirmação da quest, o novo nível, as conquistas, os segredos revelados e a promoção de Rank, e pode equipar títulos.

## Entidades e campos
| Model | Campos |
|---|---|
| `Achievement` | `index` (id, 0–35), `unlockedOn` (dia), `unlockedAt` |
| `ProgressEvent` | `kind` (`level_up` \| `level_down` \| `rank_up` \| `rank_down` \| `achievement` \| `secret` \| `revoked` \| `title`), `payload` (Json: índice, nível, Rank de/para, XP), `day`, `createdAt`, `seen` (bool) |

O `Player` já tem `highestLevel`, `highestRank`, `equippedTitle`, `frame`, `nameEffect`.

## Regras de negócio
1. **Reconciliação:** `ProgressService.sync(today)` monta os fatos, roda o `ledger`, aplica `reconcileAchievements` (D4) gravando/apagando `Achievement`, recalcula o `ledger` e grava os `ProgressEvent` novos. É idempotente. Roda em `GET /player/progress` e em `POST /progress/sync`. A web chama `sync` depois de **toda** mutação que muda fatos (concluir, desfazer, cancelar, remover, mover, sessões, tempo manual, revisão, metas) e na abertura do app.
2. **D4 · Revogação:** conquista não permanente cuja condição deixou de valer é apagada; registra `ProgressEvent` `revoked`; se o título equipado vinha dela, `equippedTitle = null`; se ela liberava a moldura (34/35) ou o efeito de nome (35), volta à moldura padrão / desliga o efeito. Reconquistar cria de novo e paga o XP de novo. **As do Caminho do Cultivo (6–12) nunca são revogadas.**
3. **D5 · Nível e Rank:** sempre do XP real. Subir de nível registra `level_up` e realça a barra (classe `flash`). Cair registra `level_down` (sem diálogo; aviso discreto). **Promoção de Rank** (diálogo animado) só quando o Rank passa do `highestRank`; reconquistar um Rank já visto registra `rank_up` sem o diálogo.
4. **Aviso de conclusão:** ao concluir, aviso de ~2 s com nome, XP ganho e atributo (+1 STR/INT/FÉ); ao desfazer, "Conclusão desfeita · XP revertido · −1 INT" e, se algo foi revogado, "· Conquista revogada: <nome>".
5. **Fila de eventos** (porte de `playQueue`): eventos simultâneos viram uma sequência única, na ordem conquistas → segredo → promoção; **não interrompe** foco rodando (espera pausa ou fim) nem um diálogo aberto; "Dispensar sequência" limpa a fila; eventos marcados `seen` não voltam; podem ser revistos no Histórico (etapa 8) sem dar bônus.
6. **Diálogo de conquista** (`badgeView`): "Conquista desbloqueada" (ou "Alerta do sistema" para segredo), emblema, nome, raridade (símbolo + texto), narrativa, requisito atingido com barras, "+N XP de conquista", título e Equipar/Continuar; moldura exclusiva (34, 35) e brilho do nome (35).
7. **Segredos:** nome e condição ocultos até o desbloqueio, inclusive em filtros, títulos e avisos.
8. **Títulos:** equipar um por vez, trocar ou remover; só de conquista obtida (`TITLE_NOT_UNLOCKED`). Reflete na hora em Hoje e no Perfil.
9. **Próxima conquista** (Hoje): a pública mais próxima (`nextAchievements`, 1 item) com o que falta; some se não houver; clicar abre o Perfil.
10. **Atributos:** +1 ponto por conclusão válida no atributo efetivo (congelado na conclusão); desfazer ou remover tira o ponto. `GET /player/progress` devolve os totais de STR, INT e FÉ.

## API
`GET /player/progress` (XP, nível, excedente, Rank, próximo Rank, XP do dia, atributos, conquistas obtidas com data, próximas 3, últimas obtidas), `POST /progress/sync` (aplica e devolve os eventos não vistos), `POST /progress/events/seen` (ids), `GET /progress/events` (histórico), `PUT /player/title` (`index` ou `null`), `PUT /player/cosmetics` (moldura, efeito — só os liberados).

## Telas
Diálogos de conquista, segredo e promoção de Rank (com os dois emblemas e a animação da V8; Continuar / Rever), aviso de conclusão, realce de nível, cartão Próxima conquista em Hoje. Porte os emblemas de conquista (`medal`) e de Rank (`emblem`) para `components/aether/emblems.tsx` se a etapa 2 ainda não tiver portado todos.

## Fora do escopo
Telas do Perfil (etapa 8) e sons (etapa 11; deixe `// som: conquista`, `// som: segredo`, `// som: rank`, `// som: xp`, `// som: nivel`, `// som: titulo` nos pontos de disparo).

## Critérios de aceite
- **QUANDO** o jogador conclui a primeira quest (prioridade única do dia) **ENTÃO** aparecem em sequência os diálogos de O Despertar e Precisão Absoluta, e o XP total vira 110.
- **QUANDO** desfaz essa conclusão **ENTÃO** as duas conquistas são revogadas, o título "O Desperto" é desequipado se estava equipado, o XP total volta a 0 e o aviso cita a revogação.
- **QUANDO** conclui de novo **ENTÃO** as duas voltam e o XP é 110 (pago de novo).
- **QUANDO** atinge 30 min de foco e depois remove a sessão **ENTÃO** Primeiro Cultivo continua obtida.
- **QUANDO** o XP cruza 400 **ENTÃO** o nível vira 2 e a barra realça; **QUANDO** um desfazer leva o XP abaixo de 400 **ENTÃO** o nível volta a 1 sem diálogo.
- **QUANDO** o Rank passa a D pela primeira vez **ENTÃO** aparece o diálogo Promoção de Rank E → D; **QUANDO** cai e volta a D **ENTÃO** não aparece de novo.
- **QUANDO** há um foco rodando e uma conquista é liberada por tempo manual **ENTÃO** o diálogo só aparece quando o foco é pausado ou encerrado.
- **QUANDO** equipa um título **ENTÃO** ele aparece na identidade de Hoje.
- **QUANDO** tenta equipar o título de uma conquista não obtida pela API **ENTÃO** recebe `TITLE_NOT_UNLOCKED`.
- **QUANDO** o segredo Rompedor de Correntes ainda não foi obtido **ENTÃO** seu nome não aparece em nenhuma tela nem resposta da API pública.
- Diálogos iguais aos prints de referência.

## Implementação
Módulo `progress` na API (service com transação; testes unitários de 1–3 e 10); `features/progress` na web (fila de eventos em provider no layout). `risk: high` (XP e revogação). Testes de tela em `apps/web/e2e/achievements.spec.ts`.
