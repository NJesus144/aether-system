# Dashboard · Execução e Diagnóstico

## Contexto
Anexo 5 (5.3, 5.5, 5.7, 5.8, 5.9, 5.10, 5.11) e 6 do `PROJETO.md`. Na V8: `web/src/dashboard.js` — abas 1 e 2 de `dashboard()`, `chart`, `diffTime`, `errors`, `completion`, `focusData`, `obstacles`, `distribution` (tipo), `insights(A, B, true)`, `reflection`, `qList`. Usa o período, os filtros e o service de análise da etapa 9.

Prints: `30/31-dash-execucao`, `32/33-dash-diagnostico`.

## Objetivo
Completar o Dashboard com as abas Execução e Diagnóstico.

## Regras de negócio
1. **Execução**
   - **Planejado × realizado:** barras por dia (semana) ou por semana (mês, com detalhe do dia); totais planejado/realizado, diferença, quests sem estimativa, as que mais excederam e as categorias com maior divergência. Considerar a conclusão ao interpretar (todas feitas em menos tempo não é falha).
   - **Conclusão:** planejadas, concluídas, pendentes, reagendadas, canceladas, prioridades concluídas, taxa geral e por categoria.
   - **Entregas:** concluídas no período vs. anterior, tempo em entregas, lista por categoria com data e referência.
   - **Concentração:** total de sessões, duração média, foco médio por dia ativo, sessões interrompidas, pausas, distribuição por faixa de horário (06–09, 09–12, 12–15, 15–18, 18–21, 21–06), tempo manual separado. Texto de cautela: o horário com mais volume não é necessariamente o de maior capacidade.
   - **Tipos de atividade:** distribuição por tipo com comparação, respeitando o filtro de categoria.
2. **Diagnóstico**
   - **Impedimentos:** motivos por frequência (dos reagendamentos e do encerramento do dia), participação, comparação com o período anterior, pendências sem motivo informado, quests relacionadas (abrem os detalhes) e observações.
   - **Tarefas adiadas:** as reagendadas repetidamente (adiamentos e primeiro planejamento), abrindo o histórico.
   - **Erros de estimativa:** quests concluídas com tempo real × estimado, as que mais excederam.
   - **Padrões recorrentes:** todos os insights (não só os 7 da Visão geral), cada um com evidências.
   - **Histórico de reflexões:** avaliações e respostas por dia.
3. Mesmas regras de cálculo da etapa 9 (plano histórico, sem duplicar quests reagendadas, segundos, dia sem denominador → "—"). Nunca rotular a pessoa ("procrastinação") por conta própria: só mostrar o que foi informado.

## API
`GET /dashboard/execution?…` e `GET /dashboard/diagnosis?…` com os mesmos parâmetros da etapa 9.

## Telas
Mesma marcação das abas 1 e 2 de `dashboard()`.

## Fora do escopo
Gráficos interativos além do que a V8 tem.

## Critérios de aceite
- **QUANDO** há uma quest de 30 min estimados com 1h de foco **ENTÃO** Erros de estimativa mostra +30 min para ela.
- **QUANDO** duas pendências foram enviadas para amanhã com "Cansaço" **ENTÃO** Impedimentos mostra Cansaço · 2 ocorrências e as duas quests.
- **QUANDO** uma pendência foi mantida sem motivo **ENTÃO** a contagem "sem motivo informado" inclui ela.
- **QUANDO** há uma sessão às 10h **ENTÃO** a faixa 09–12 soma o tempo dela.
- **QUANDO** há um registro manual **ENTÃO** ele aparece como tempo manual, separado das sessões.
- **QUANDO** abre a aba Diagnóstico sem reflexões **ENTÃO** o histórico de reflexões mostra o estado vazio.
- Abas iguais aos prints de referência.

## Implementação
Estender o módulo `dashboard` (testes unitários de cada bloco) e `features/dashboard`; testes de tela em `apps/web/e2e/dashboard-tabs.spec.ts`.
