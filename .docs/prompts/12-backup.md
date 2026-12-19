# Backup e exportação

## Contexto
Anexo 11 do `PROJETO.md` e seção 7 (JSON, CSV, Markdown). Na V8: `web/src/backup.js` (`download`, `csv`, `exportCsv`, `exportNotes`, `exportJson`, `openFile`, `backupPanel`) e as rotas de backup da API original (`.docs/reference/aether-codex/api/src/`). Decisão D1 e correções B12, B13 e B19 de `.docs/roadmap.md`. Depende da etapa 7 (todos os dados existem).

Print: `53-config-backup`.

## Objetivo
Aba **Backup** em Configurações: exportar JSON completo (restaurável), CSV (quests e registros de tempo) e Markdown (reflexões e resumos para o Obsidian); ver a data do último backup; restaurar um JSON com resumo prévio e confirmação.

## Regras de negócio
1. **JSON:** `{ app: "Aether System", version: 1, exportedAt, data: {...} }` com **todas** as tabelas (jogador e preferências, categorias, tipos, motivos, quests, movimentos, séries, planos dos dias, sessões, sessão ativa, revisões e itens, metas, conquistas, eventos). Nome do arquivo `aether-system-<hoje>-backup.json` (D1). Grava `Player.lastBackupAt` (campo novo).
2. **CSV** (`aether-system-<hoje>-registros.csv`): BOM UTF-8, `;` como separador, `\r\n`, colunas da V8 (Tipo, ID, Quest, Data, Categoria, Atividade, Situação, Prioridade, Entrega, Estimativa (min), Foco (s), Início, Pausa (s), Observação). **B13:** valores que começam com `=`, `+`, `-`, `@`, `\t` ou `\r` recebem `'` na frente.
3. **Markdown** (`aether-system-<hoje>-reflexoes.md`): título "# Aether System" e, por dia (mais recente primeiro), foco, XP, quests concluídas, avaliação e reflexões — como `exportNotes`.
4. **Restaurar:** escolher o arquivo → `POST /backup/preview` valida (versão, estrutura, vínculos, datas, limites) e mostra o resumo **sem gravar**: nome, quests, sessões, conquistas, XP, nível e Rank, data de exportação. Confirmação explícita avisando que **substitui o perfil inteiro**. `POST /backup/restore` substitui tudo numa transação e antes guarda uma cópia do estado atual em `BackupSnapshot` (Json), mantendo **só as 3 mais recentes** (B12). Arquivo inválido → mensagem em português dizendo o que está errado (ex.: "Arquivo de backup inválido: versão não suportada."), nada é alterado.
5. Depois de restaurar, a web limpa o cache de consultas, roda o `sync` de progresso e volta para Hoje (sem mostrar de novo as conquistas restauradas como novas: eventos restaurados entram como `seen`).
6. **B19:** referências a quests inexistentes no arquivo são recusadas na validação (ou, para sessões órfãs, mostradas como "Quest removida" — escolha recusar e diga qual registro).
7. A API aceita JSON de até 16 MB; acima disso, "O arquivo passa de 16 MB.".

## API
`GET /backup/export` (JSON), `GET /backup/export.csv`, `GET /backup/export.md`, `POST /backup/preview`, `POST /backup/restore`.

## Telas
Aba Backup com a mesma marcação de `backupPanel` (exportar JSON/CSV/Markdown, último backup, restaurar com resumo e confirmação).

## Fora do escopo
Backup automático, nuvem, importação de CSV.

## Critérios de aceite
- **QUANDO** o jogador exporta o JSON e restaura o mesmo arquivo **ENTÃO** quests, sessões, conquistas, XP e nível ficam iguais (teste e2e da API).
- **QUANDO** escolhe um arquivo de backup **ENTÃO** vê o resumo antes de qualquer alteração.
- **QUANDO** cancela a confirmação **ENTÃO** nada muda.
- **QUANDO** o arquivo tem versão 2 **ENTÃO** vê "Arquivo de backup inválido: versão não suportada." e nada muda.
- **QUANDO** restaura 4 vezes **ENTÃO** existem só 3 cópias anteriores guardadas.
- **QUANDO** uma quest se chama "=SOMA(1)" **ENTÃO** a célula no CSV começa com `'=` (e o mesmo para `\t` e `\r`).
- **QUANDO** exporta o CSV **ENTÃO** o arquivo tem BOM, `;` e o cabeçalho da V8.
- **QUANDO** exporta o Markdown **ENTÃO** começa com "# Aether System".
- Aba igual ao print de referência.

## Implementação
Módulo `backup` na API (validação com DTOs, transação, testes unitários e e2e), aba em `features/settings`; testes de tela em `apps/web/e2e/backup.spec.ts`. `risk: high` (substitui todos os dados).
