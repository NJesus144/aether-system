# Configurações (Visual) e identidade sonora

## Contexto
Seção 6 do `PROJETO.md` (identidade sonora: 20 eventos, 22 amostras, ordem e características) e anexo 10.2. Na V8: `web/src/sound.js` (`fxPrefs`, `fxPick`, `fxAllowed`, `fxUnlock`, `fxRead`, `fxNow`, `fxStart`, `fxStop`, `fxListen`, `fxPlan`, `fxEvent`, `fxOption`, `fxGroup`, `fxBoard`, `fxBind`, `fxDismiss`), `web/src/sounds.js` (metadados e curvas das formas de onda) e a aba Visual de `preferences.js` (página 1). Arquivos de som já estão em `apps/web/public/sons/`. Depende da etapa 7 (eventos de progresso) e do diálogo de Configurações (etapa 4).

Prints: `48-config-visual`, `49-config-sons`.

## Objetivo
Aba **Visual** (nome de exibição, movimento, cenário de fundo) e aba **Sons** (galeria com prévia, formas de onda, interruptor geral, volume, famílias XP e Nível, eventos individuais), mais o motor de som ligado a todos os eventos do app.

## Regras de negócio
1. **Visual:** nome (1–38; vazio vira "Jogador"); Movimento (Ativado / Reduzido / Desativado → classe `still` e fundo parado); Cenário (Ondas azuis / Crepúsculo / Noite sem ondas → `bg0/bg1/bg2`; `bg2` desliga as ondas). Salvar aplica na hora (`setFlags`) e persiste no `Player`. Movimento reduzido do sistema também vale.
2. **Motor de som** (`features/sound`, hook `useSound().play(evento)`): Web Audio API; cada arquivo é baixado e decodificado na primeira utilização e guardado em cache (falha de decodificação limpa o cache daquele arquivo); o navegador pode exigir uma interação para liberar o áudio (`fxUnlock`).
3. **Preferências:** interruptor geral (começa desligado), volume (começa 65%), XP: Cristal ou Pulso (interruptor + seletor), Nível: Aurora ou Ascensão (interruptor + seletor), os outros 18 eventos com interruptor próprio. Persistir em `Player.soundOn`, `volume`, `soundPrefs`.
4. **Prévias** (botão ouvir na galeria) tocam mesmo com o geral desligado; **volume 0 silencia também as prévias**.
5. **Precedência e ordem na mesma ação:** clique de confirmação primeiro, XP após 85 ms, marco principal após 410 ms; recompensa importante (conquista, segredo, Rank, nível) tem precedência sobre sons secundários de interface. Sem som por movimento do mouse nem por segundo de cronômetro. Fechar um evento interrompe o som dele (`fxDismiss`).
6. **Ligar os eventos** nos pontos deixados pelas etapas anteriores (`// som: ...` e `useAetherUi().on`): XP, nível, entrar/sair do Foco absoluto (a etapa 13 chama), iniciar, pausar, retomar, tempo concluído, conquista, segredo, Rank, dia encerrado, concluir quest, desfazer, todas as prioridades, meta semanal, navegar, abrir painel, fechar painel, equipar título.
7. O botão de som do cabeçalho abre Configurações → Sons (substitui o diálogo provisório da casca); o de engrenagem abre Configurações → Foco.

## API
`PATCH /player` aceita `name`, `reducedMotion`, `background`, `soundOn`, `volume`, `soundPrefs` (validados).

## Telas
Abas Visual e Sons com a mesma marcação de `preferences.js` e `fxBoard` (grupos Progresso, Foco, Marcos, Interface; `#soundBoard`, `[data-listen]`, `.fxTabs`, `.fxPick`, `#fxStatus`), iguais aos prints.

## Fora do escopo
Upload de sons próprios.

## Critérios de aceite
- **QUANDO** o jogador muda o nome em Visual **ENTÃO** a identidade em Hoje e no Perfil mostra o nome novo.
- **QUANDO** escolhe Cenário "Noite sem ondas" **ENTÃO** o body recebe `bg2` e o fundo para de desenhar as ondas; a escolha continua depois de recarregar.
- **QUANDO** escolhe Movimento "Reduzido" **ENTÃO** o body recebe `still`.
- **QUANDO** abre Sons pela primeira vez **ENTÃO** o geral está desligado e o volume em 65%.
- **QUANDO** clica em ouvir com o geral desligado e volume > 0 **ENTÃO** a prévia toca (verifique pelo motor com um teste unitário do hook: chamada de reprodução registrada).
- **QUANDO** o volume é 0 **ENTÃO** nem a prévia toca.
- **QUANDO** o geral está ligado e a quest é concluída **ENTÃO** tocam confirmar e XP na ordem e com o atraso definidos (teste unitário com relógio controlado).
- **QUANDO** o evento "Navegar" está desligado **ENTÃO** trocar de tela não toca nada.
- Abas iguais aos prints de referência.

## Implementação
`features/sound` (motor + hook + testes unitários com Web Audio simulado), abas em `features/settings`; testes de tela em `apps/web/e2e/settings-visual-sound.spec.ts` (verificando estado e classes, não o áudio real).
