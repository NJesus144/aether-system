# Foco absoluto

## Contexto
Seção 5 do `PROJETO.md` ("Direção visual e movimento": Foco absoluto, transição de tema, cabeçalho recolhido) e `design.md` seção 5. Na V8: `web/src/absolute.js` (`revealBar`, `closeBar`, `toggleAbsolute`, `swapFocusLayout`, ouvintes de ponteiro, `focusDayActions`, `nextPanel`, `absoluteHome`, `tracer`, `absolutePanel`), o Esc em `focus.js` e os estilos já portados em `styles/aether/06-foco-absoluto.css` e `07-transicao.css` (tema em `tokens.css`). Depende das etapas 4 (foco) e 7 (próxima conquista).

Prints: `12-absoluto-transicao`, `13/14-absoluto`, `15-absoluto-menu-revelado`.

## Objetivo
O botão "Foco absoluto" alterna para o modo vermelho com a transição animada e reorganiza a tela Hoje; o cronômetro continua independente do tema.

## Regras de negócio
1. **Alternar:** `setFlags({ absolute })` (classe `absolute` no body → paleta rubi de `tokens.css` e ondas vermelhas no `Waves`). Ao entrar, vai para Hoje no dia de hoje e sai do modo reduzido. O foco vai para `#absoluteHeading` ao entrar e para o botão Foco absoluto ao sair.
2. **Transição:** com `document.startViewTransition`, marca `data-shift="red"` (entrada) ou `"blue"` (saída) no `<html>` e troca o layout dentro da transição (faixa da direita para a esquerda em vermelho, volta em azul, 680 ms — CSS já existe). Sem a API: véu `#shiftVeil` escurece em 205 ms (`ease-in`) e clareia em 370 ms (`ease-out`) via Web Animations, com `data-shade`. Com movimento reduzido (sistema ou Configurações → Visual): troca direta. Não aceitar outro clique enquanto a transição roda. A sessão, o ciclo e a quest selecionada não mudam.
3. **Layout absoluto** (`absoluteHome`, `absolutePanel`): à esquerda o jogador (emblema, Rank, nome, título, nível, XP, próximo Rank, Ver todos os Ranks), a próxima conquista com % e "Encerrar dia"; ao centro o painel FOCO ABSOLUTO com estado, título grande, categoria, XP, atributo, Tempo manual, Modo reduzido, relógio grande (classe `longClock` quando passa de 5 caracteres), trilho, fase, controles e "Sair do foco absoluto"; abaixo a faixa de resumo e as Missões diárias com data, Nova quest e Resumo do dia; enfeites `tracer` nas bordas.
4. **Cabeçalho recolhido:** no modo absoluto o cabeçalho some; aparece ao mover o ponteiro para os 22 px superiores (abertura de 320 ms, classe `revealed`) e some ao descer abaixo da altura do cabeçalho + 7 px, ao clicar fora, ou quando o ponteiro sai da janela. Em toque, a alça `#menuHandle` alterna (com `aria-expanded`). O cabeçalho mostra "Sair do foco absoluto".
5. **Esc** (sem diálogo aberto): fecha primeiro o painel ativo (modo reduzido ou cabeçalho revelado, devolvendo o foco a `#app`), depois sai do modo absoluto.
6. Sons de entrada e saída (`useSound().play('absoluto-entrar' | 'absoluto-sair')`, etapa 11).
7. O estado absoluto não persiste ao recarregar (como na V8).

## Telas
Mesma marcação de `absolute.js` e da V8 navegável (botão FOCO ABSOLUTO), iguais aos prints nas duas resoluções.

## Fora do escopo
Outros temas.

## Critérios de aceite
- **QUANDO** o jogador clica em Foco absoluto **ENTÃO** o body ganha `absolute`, aparece o painel "Foco absoluto" com "Sair do foco absoluto" e o cronômetro continua do mesmo ponto.
- **QUANDO** está no modo absoluto e leva o ponteiro ao topo **ENTÃO** o cabeçalho aparece; **QUANDO** desce **ENTÃO** ele some.
- **QUANDO** aperta Esc com o cabeçalho revelado **ENTÃO** o cabeçalho fecha; Esc de novo sai do modo absoluto.
- **QUANDO** o movimento reduzido está ligado **ENTÃO** a troca é direta, sem `data-shift`.
- **QUANDO** sai do modo absoluto **ENTÃO** volta o tema azul e o foco vai para o botão Foco absoluto.
- **QUANDO** clica duas vezes rápido no botão **ENTÃO** só uma troca acontece.
- Tela igual aos prints de referência (tema vermelho, layout e relógio).

## Implementação
`features/absolute` na web (provider ou hook ligado ao `AetherUiProvider`); testes de tela em `apps/web/e2e/absolute.spec.ts` (classes, foco, Esc, cabeçalho com `page.mouse`).
