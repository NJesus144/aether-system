# Dashboard · Visão geral (base, período, filtros)

## Contexto
Seção 4 do `PROJETO.md` e anexo 5 (5.1, 5.2, 5.4, 5.6, 5.11), 6 e 7.2. Na V8: `web/src/dashboard.js` — `defaults`, `bounds`, `analytics`, `setPeriod`, `filterMenu`, `resetFilters`, `value`, `delta`, `dashboard` (aba 0 e estados vazios), `distribution` (categoria), `calendarView`, `dayDetail`, `reflection`, `goalsView`, `insights` (até 3 positivos, 3 de atenção e 1 recomendação). Correção **B6** de `.docs/roadmap.md`. Depende das etapas 5 e 6.

Prints: `22/23-dash-visao-geral`, `24-dash-detalhe-do-dia`, `25-dash-evidencia-insight`, `26-dash-categoria`, `27-dash-periodo`, `28-dash-filtros`, `29-dash-gerenciar-metas`, `58-cenario-sem-dados-dashboard`.

## Objetivo
Tela `/dashboard` com cabeçalho (título, intervalo atual e de comparação, Período, Filtros, pílula dos filtros ativos), abas Visão geral / Execução / Diagnóstico (Execução e Diagnóstico ficam na etapa 10 — mostre as abas, com um painel vazio provisório) e a Visão geral completa.

## Regras de negócio
1. **Períodos:** Semana atual, Semana anterior, Mês atual, Mês anterior, Personalizado (até 366 dias; fim ≥ início; "O período personalizado vai de 1 a 366 dias."). Semana conforme `weekStart`.
2. **Comparação:** período anterior equivalente; com a opção "mesmos dias decorridos" (padrão ligado) nos períodos em curso. **B6:** o fim da comparação nunca passa de `início do período atual − 1` (ex.: em 31/03, Mês atual compara 01/02–28/02).
3. **Filtros:** categoria (inclui Não categorizado), tipo, só prioridades, só entregas. Os filtros valem para todos os indicadores; "Limpar filtros" na pílula.
4. **Cálculo na API** (porte de `analytics`, usando o plano histórico): uma quest adiada várias vezes conta uma vez; reagendar não altera resultados passados; tempo em segundos; pausas e intervalos fora; dia sem denominador mostra "—", nunca 0%.
5. **Indicadores** (`statStrip`): Foco, Concluídas, Conclusão (%), Prioridades (%), Dias ativos, Entregas, Adiadas — cada um com variação (p.p. para taxas) e valor anterior.
6. **Consistência (calendário):** intensidade por tempo de foco (sem atividade, até 1h, 1–2h, 2–4h, 4–6h, mais de 6h; descanso planejado com marcação própria), contagem de dias cumpridos (≠ dias com atividade). Clicar num dia abre o detalhe: planejadas, concluídas, adiadas, foco, categorias, sessões, motivos, reflexão e XP.
7. **Tempo por categoria:** participação %, tempo, concluídas, sessões, comparação; clicar abre as quests que contribuíram.
8. **Metas semanais:** barras com tempo / meta, %, "Faltam X"; "Gerenciar" abre Configurações → Metas (etapa 6); sem metas: estado vazio com ação.
9. **Insights determinísticos** (regras do anexo 6.2 e de `insights` da V8): até 3 positivos, 3 de atenção e 1 recomendação; cada um abre suas evidências (os dados que o originaram). Não concluir sem dados suficientes, não tratar descanso planejado como falha, não atribuir causa.
10. **Estados vazios:** "Sem registros neste período." (Mudar período / Planejar hoje) e "Nenhum resultado para os filtros." (Limpar filtros / Planejar hoje).

## API
`GET /dashboard/overview?period=&start=&end=&match=&category=&type=&priority=&delivery=` (intervalos, indicadores, calendário, categorias, metas, insights), `GET /dashboard/day/:day`, `GET /dashboard/category/:id?…`, `GET /dashboard/insights/:key/evidence?…`. Filtros e período ficam na URL da página (padrão nb).

## Telas
Mesma marcação de `dashboard()` aba 0 e dos diálogos de período, filtros, dia, categoria e evidências.

## Fora do escopo
Abas Execução e Diagnóstico (etapa 10).

## Critérios de aceite
- **QUANDO** não há registros no período **ENTÃO** aparece "Sem registros neste período." com Mudar período e Planejar hoje.
- **QUANDO** o filtro não encontra nada **ENTÃO** aparece "Nenhum resultado para os filtros." com Limpar filtros.
- **QUANDO** há 2h de foco nesta semana e 1h na anterior **ENTÃO** Foco mostra 2h e "+100%" com "ant. 1h".
- **QUANDO** uma quest foi adiada 3 vezes dentro do período **ENTÃO** Adiadas conta 1.
- **QUANDO** hoje é 31/03 e o período é Mês atual com mesmos dias **ENTÃO** a comparação vai de 01/02 a 28/02 (B6, teste unitário).
- **QUANDO** clica num dia do calendário **ENTÃO** abre o detalhe daquele dia.
- **QUANDO** escolhe Personalizado com 400 dias **ENTÃO** vê a mensagem de limite.
- **QUANDO** clica num insight **ENTÃO** vê as evidências.
- Telas iguais aos prints de referência.

## Implementação
Módulo `dashboard` na API com um service de análise puro e testado (períodos, comparação, indicadores, calendário, insights); `features/dashboard` na web; testes de tela em `apps/web/e2e/dashboard.spec.ts`.
