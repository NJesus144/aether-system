# Design — Aether System

> Fonte da verdade do visual. **Regra número 1: fidelidade total à versão aprovada (V8).** O Aether System recria o Aether Codex; toda tela, estado, cor, fonte, ícone, espaçamento e animação deve ficar igual ao original. Na dúvida, o original vence este documento.

## 0. Onde está a referência

| Referência | Uso |
|---|---|
| `.docs/reference/screens/1366x768/` e `.../1920x1080/` | **Gabarito visual.** 64 prints da V8 por resolução (telas, diálogos, menus, foco absoluto, cenários). Toda tela nova é comparada com eles. |
| `.docs/reference/aether-codex/preview/aether-v8.html` | A V8 funcionando (abre com duplo clique). Use para ver estados e animações que os prints não mostram. Botão Demonstração → cenários. |
| `.docs/reference/aether-codex/web/src/*.js` | Templates de HTML de cada tela (today, quests, focus, absolute, dashboard, profile, preferences, backup, sound). **A marcação React deve reproduzir as mesmas tags e classes.** |
| `.docs/reference/aether-codex/domain/index.mjs` | Regras de cálculo da V8 (XP, conquistas, recorrência, métricas). |
| `.docs/reference/aether-codex/PROJETO.md` | Especificação funcional completa. |

## 1. Identidade

- **Três adjetivos:** luminoso, épico, focado.
- **Público:** uma pessoa (o dono), no navegador do desktop, organizando o dia; prioridade de leitura em 1366×768 e 1920×1080.
- **Não deve parecer:** dashboard genérico de template, app corporativo, interface shadcn padrão.

## 2. Como o visual está montado

- **CSS próprio, não Tailwind.** Os estilos estão em `apps/web/src/styles/aether/`, importados por `index.css` **nessa ordem** (a cascata depende dela; não reordene):
  - `tokens.css` — as paletas: tema normal (azul) em `:root` e Foco absoluto (rubi/carmim) em `:root:has(body.absolute)`, nas variáveis `--ink0…--ink261` e `--ion`. Para mudar uma cor nos dois temas, mude aqui.
  - `01-base` … `08-sons-e-avisos` — as regras da folha original, divididas por área.
- **Tailwind sem preflight** (`globals.css`): o reset dele mudaria botões, SVGs e títulos. Utilitários do Tailwind e componentes do shadcn (`components/ui`) **não são usados nas telas do Aether**; ficam só para telas auxiliares (ex.: `/design`, que é apenas de desenvolvimento e não segue este visual).
- **Componentes do Aether** em `apps/web/src/components/aether/`:
  - `primitives.tsx` — `Panel`, `Row`, `Line`, `Track`, `Metrics`, `Tabs`, `Field`, `Fields`, `Tick`, `Fold`, `Empty`, `Buttons`, `Primary`, `Minor`, `IconButton`, `Btn`, `Mut`, `Heading`. Cada um gera a mesma marcação do helper equivalente da V8 (`interface.js`).
  - `icons.tsx` — todos os ícones SVG da V8 (`<Icon name="…" />`). Ícone novo: mesmo estilo de traço 24×24.
  - `ui-provider.tsx` — `useAetherUi()`: **um único diálogo nativo** (`openDialog`, `closeDialog`, `fail`), o aviso flutuante (`toast`), as classes do `<body>` (`setFlags({ absolute, mini, still, bg })`) e eventos de interface (`on('dialog-open' | 'dialog-close' | 'navigate')`).
  - `shell.tsx`, `header.tsx`, `waves.tsx`, `welcome.tsx` — casca, cabeçalho, fundo procedural e boas-vindas.
- **Classes e ids da V8 são contrato.** Ids usados pelo CSS: `#app`, `#content`, `#close`, `#error`, `#notice`, `#menuHandle`, `#mainHeader`, `#nav`, `#tools`, `#navtime`, `#shiftEdge`, `#shiftVeil`, `#phase`, `#fill`, `#soundBoard`, `#absoluteHeading`, `#innerProfile`, `#fxStatus`, `#attrHint`. Ao portar uma tela, copie a estrutura do template original (tag por tag, classe por classe), trocando só a forma de gerar (JSX em vez de string).

## 3. Paleta (resumo; os valores completos estão em `tokens.css`)

| Papel | Tema normal | Foco absoluto |
|---|---|---|
| Fundo | `#040A17` | `#110709` |
| Texto | `#EEF8FF` | `#FEFBFC` |
| Destaque | `#6BE4FF` (ciano) | `#FF90A6` |
| Texto secundário | `#A5B9DA` | `#E7BFC6` |
| Luz da transição | saída `#20CEFF` | entrada `#FF224C` |
| Atributos | STR `#FFAC76` · INT `#77DCFF` · FÉ `#E3B1FF` | iguais |
| Raridades | Comum cinza · Incomum verde · Rara azul · Épica roxo · Lendária dourado · Mítica vermelho (sempre com símbolo e texto além da cor) | iguais |

## 4. Tipografia

| Papel | Fonte | Arquivo |
|---|---|---|
| Títulos (`h2`, números grandes, botões principais) | Barlow Condensed (`font-family: Head`) | `public/fonts/Head.ttf` |
| Texto | Inter (`font-family: Body`) | `public/fonts/Body.ttf` |

Licença SIL OFL 1.1 em `public/fonts/FONT-LICENSE.txt`. Sem fontes do Google: tudo local.

## 5. Forma, estrutura e movimento

- **Largura:** área principal 92% em telas largas, máximo 1780 px; o Perfil passa a uma coluna até 800 px.
- **Cartões:** fundo azul profundo translúcido, filetes luminosos e recortes discretos. Ornamentação nos quatro cantos **só nos diálogos**.
- **Diálogo:** central, até 620 px (`wide` para os largos), trilhos de luz, cantos em SVG refletidos, coroa central, fundo desfocado. Fecha com X, Esc ou ação própria.
- **Navegação:** cabeçalho no topo (Hoje, Dashboard, Perfil); configurações e sons por ícones à direita; o resto em diálogos.
- **Fundo:** Canvas 2D com filamentos, névoa e 4.200 partículas, ondas ×0,7, 30 fps; vermelho no Foco absoluto; cenário 2 desliga.
- **Foco absoluto:** troca para o tema vermelho com `document.startViewTransition` (faixa da direita para a esquerda em vermelho, volta em azul, 680 ms); sem a API, véu de 205 ms + 370 ms com Web Animations; com movimento reduzido, troca direta. O cabeçalho recolhe e reaparece nos 22 px superiores (abertura de 320 ms).
- **Movimento reduzido:** respeita a preferência do sistema e a opção em Configurações → Visual (classe `still`).

## 6. Regras de componentes

- Tela nova = mesma marcação do template da V8, montada com os blocos de `components/aether`. Não invente classes; se precisar de uma regra de CSS nova, acrescente no arquivo da área em `styles/aether/`, no fim, usando as variáveis de `tokens.css`.
- Ações principais com `Primary`; secundárias com `Minor`; ícones com `IconButton` (sempre com `tip`, que vira rótulo acessível).
- Todo diálogo passa por `useAetherUi().openDialog`. Erros de validação dentro do diálogo com `fail`; confirmações rápidas com `toast`.
- Estados vazios sempre com uma saída clara (`Empty` com ação), como nos cenários "Primeiro uso" e "Sem dados".
- Textos em português do Brasil, com os mesmos rótulos da V8.

## 7. Conferência visual

Antes de dar uma tela por pronta, compare com os prints de `.docs/reference/screens/` na mesma resolução: layout, cores, fontes, ícones, alinhamentos e estados. Diferenças aceitas só onde o dado é outro (nomes, números, datas).

## 8. Não fazer

- Usar componentes do shadcn ou classes utilitárias do Tailwind nas telas do Aether.
- Mudar cores, tamanhos ou espaçamentos "para melhorar": a referência é a V8.
- Recriar ícones com outra biblioteca (lucide etc.).
- Imagens de portal, personagens ou ilustrações: a identidade é feita de emblemas, títulos e molduras em SVG.
- Som por movimento do mouse ou por segundo de cronômetro.
