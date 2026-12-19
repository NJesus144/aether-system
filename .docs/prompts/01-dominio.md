# Domínio de progressão (`packages/domain`)

## Contexto
O Aether System recria o Aether Codex (`.docs/reference/aether-codex/`). As regras de cálculo da V8 estão em `.docs/reference/aether-codex/domain/index.mjs` (JavaScript, um objeto mutável `db`). Esta etapa cria um pacote **puro** em TypeScript com essas regras, para a API e a web usarem as mesmas contas. Leia também `.docs/reference/aether-codex/PROJETO.md` (seções 3 e anexo 8) e as decisões D4, D5, D6 e as correções B3 e B18 de `.docs/roadmap.md`.

## Objetivo
Um workspace `packages/domain` (nome do pacote `@aether/domain`) com funções puras, tipadas e testadas, sem acesso a banco, rede ou relógio global (o "agora" e o "hoje" entram por parâmetro).

## Estrutura do pacote
- Acrescente `"packages/*"` aos `workspaces` da raiz. `package.json` com `"type": "module"`, `build` com `tsc` para `dist/` (ESM + `.d.ts`), `test` com Vitest, `lint` com o mesmo linter da API (oxlint). `exports` apontando para `dist`. O `turbo.json` já roda `^build` antes do build dos apps; garanta que `test` e `lint` dos apps também funcionem (se preciso, `dependsOn: ["^build"]` em `test`/`lint`).
- Adicione `@aether/domain` como dependência de `apps/api` e `apps/web` (`transpilePackages` no Next, se necessário).

## Conteúdo (portar da V8, com as correções)
1. **Datas** (`YYYY-MM-DD` como string): `add`, `dow`, `span`, `range`, `weekStart(d, weekStartDay)`, `isValidDate`, e `todayIn(timeZone, now: Date)` que devolve o dia local no fuso (use `Intl.DateTimeFormat`). Datas de calendário nunca passam por `toISOString()` do horário local.
2. **Formatação**: `fmt` (dd/mm ou dd/mm/aaaa; nulo → "Sem data"), `clock` (mm:ss / h:mm:ss), `dur` em segundos com a **correção B18** (sem espaços duplos nem sobrando: `3605 → "1h 5s"`, `3600 → "1h"`, `0 → "0min"`, negativos com `−`), `pct`, `rate`.
3. **Tabelas**: ranks `E…SSS`, limites de nível `[1,10,20,30,40,50,75,100]`, classes (`Desperto`…`Transcendente`), cores dos ranks, raridades e prêmios (`25,50,100,250,500,1000`), grupos (7) e cortes, `needs`, tipos de atividade iniciais, motivos iniciais, categorias iniciais (nome, cor, ícone), atributos (STR, INT, FE com nome, descrição e cor), nomes dos modos de foco (sem o modo de teste: decisão D8).
4. **Catálogo**: as 36 conquistas (nome, requisito em texto, narrativa, raridade, título ou nenhum) exatamente como em `badges` da V8; `titles()` com os 15 títulos e a conquista de origem; `group(i)`; `isPermanent(i)` = verdadeiro só para o **Caminho do Cultivo** (índices 6–12) — decisão D4.
5. **XP**: `xpBase(estimateMin)` (sem estimativa 20; ≤15 → 10; ≤30 → 20; ≤60 → 40; ≤90 → 60; ≤120 → 80; acima → 100); `xpQuest` (base congelada + 10 se prioridade + 30 se entrega); nível `1 + floor(xp/400)`, excedente `xp % 400`; `rankOf(level)`.
6. **Ledger** (`ledger(facts, { today, weekStart })`): porte de `ledger()` recebendo fatos tipados em vez do `db` mutável:
   - `quests` (id, dia de conclusão, cancelada/removida, prioridade, entrega, base, categoria, tipo, movimentos com **tipo** `reschedule | completion`), `sessions` (dia, segundos, categoria), `dayPlans` (dia, ids das prioridades originais, descanso, meta diária), `reviews` (dias), `goals` (categoria, horas, semana inicial, repetição, semana final), `achievements` (índice → dia de obtenção).
   - Devolve `xpByDay`, `totalXp`, `level`, `rank`, `counts` (quests, segundos de foco, semanas consistentes, entregas, dias com todas as prioridades), `secrets` (5 booleanos), `weeks`, `goalsMet`, `activeDays`.
   - **B3:** movimentos do tipo `completion` (a quest foi trazida para o dia em que foi concluída) **não** contam em `deferred` (nem para o segredo Rompedor de Correntes, nem como adiamento).
   - **D6:** `full(d)` exige que todas as prioridades originais do dia tenham sido concluídas **naquele dia**; cancelada/removida/adiada conta como não cumprida.
7. **Conquistas**: `requirements(i, stats)` (porte de `getRequirements`, uma barra por requisito nos feitos combinados), `ratio(i, stats)`, `nextAchievements(stats, won, n)` (públicas não obtidas, por percentual, sem segredos).
   - **`reconcileAchievements(stats, won, today)` — decisão D4**: devolve `{ unlock: number[], revoke: number[] }`. Desbloqueia as que atingiram o requisito e não estão obtidas. Revoga as obtidas **não permanentes** cujo requisito deixou de valer. Permanentes nunca são revogadas. O XP das conquistas entra no `ledger` a partir de `achievements` (o chamador aplica `unlock`/`revoke` e recalcula). Como o XP de conquista não altera nenhum requisito, uma passada basta; documente isso num teste.
8. **Atributos**: `recommendAttribute({ title, categoryName, typeIndex })` (porte de `recommend`, com as mesmas expressões e normalização sem acento) e `effectiveAttribute(quest)` (manual, "Sem atributo" ou automático; congelado na conclusão).
9. **Recorrência**: `occursOn(series, day)` para `daily | workdays | weekly | days` (com `first`, `until` exclusivo e `skip`), e `occurrencesBetween(series, from, to)`.

## Regras de negócio
1. Nenhuma função lê `Date.now()` nem o fuso da máquina: tudo entra por parâmetro.
2. Os valores e textos do catálogo são idênticos à V8 (sem reescrever narrativas).
3. Arredondamentos e limites iguais à V8, exceto as correções citadas.

## Fora do escopo
Banco, API e telas (etapas seguintes).

## Critérios de aceite
- **QUANDO** o jogador conclui a primeira e única prioridade, sem estimativa, num dia com plano fixado **ENTÃO** o ledger soma 20 (base) + 10 (prioridade) + 30 (plano completo) e o `reconcileAchievements` desbloqueia O Despertar e Precisão Absoluta (+25 cada), total 110 XP.
- **QUANDO** essa conclusão é desfeita **ENTÃO** `reconcileAchievements` revoga O Despertar e Precisão Absoluta e o total volta a 0 XP, nível 1 (D4, D5).
- **QUANDO** é refeita **ENTÃO** as duas são desbloqueadas de novo e o total volta a 110.
- **QUANDO** o foco acumulado passa de 30 min e depois uma sessão é removida, ficando abaixo **ENTÃO** Primeiro Cultivo continua obtida (permanente).
- **QUANDO** uma quest atrasada é concluída hoje (movimento `completion`) **ENTÃO** ela não conta como adiada nem para Rompedor de Correntes.
- **QUANDO** uma quest foi adiada em 3 datas distintas e concluída **ENTÃO** o segredo Rompedor de Correntes é satisfeito.
- **QUANDO** uma prioridade original foi cancelada **ENTÃO** o dia não é `full` e não ganha +30.
- **QUANDO** o XP total é 400 **ENTÃO** nível 2, excedente 0; **QUANDO** o nível é 10 **ENTÃO** Rank D.
- **QUANDO** `dur(3605)` **ENTÃO** `"1h 5s"`; `dur(3600)` → `"1h"`; `dur(0)` → `"0min"`.
- **QUANDO** `todayIn('America/Sao_Paulo', 2026-12-19T02:30:00Z)` **ENTÃO** `"2026-12-18"`.
- **QUANDO** uma série semanal começa numa quarta **ENTÃO** `occursOn` só é verdadeiro às quartas, a partir de `first`, antes de `until` e fora de `skip`.
- O catálogo tem 36 conquistas, 7 grupos e 15 títulos.
- `npm run build`, `npm test` e `npm run lint` na raiz passam com o pacote novo.

## Implementação
- Padrão nb; testes com Vitest no próprio pacote (`packages/domain/src/*.test.ts`), cobrindo cada critério acima.
- Não crie telas nem módulos da API nesta etapa.
