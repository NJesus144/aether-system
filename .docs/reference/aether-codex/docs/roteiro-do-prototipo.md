# Aether Codex • Pedido de protótipo navegável

Crie e entregue um protótipo interativo de alta fidelidade em português do Brasil. Quero testar a organização das telas, os estados e o esforço necessário para realizar ações comuns antes de aprovar a implementação. Trabalhe em uma cópia independente. Preserve o HTML anterior e o projeto oficial.

## Referências e entrega

- Leia a especificação funcional completa em aether-mvp.md. Ela define o conteúdo, as regras e os nomes. Para a aparência, parta do HTML mais recente aprovado nesta conversa (aether-v4.html se continuar sendo o último). Havendo conflito, mantenha a estética e atualize a função.
- Preserve a velocidade atual das ondas, a paleta, as molduras, a tipografia, os efeitos de luz e a linguagem dos ícones. Não adicione portal, ilustração de fundo, personagem ou espaço reservado para ele. Desenhe emblemas próprios e distintos por Rank, legíveis também em tamanho pequeno.
- Entregue um novo HTML autocontido, com prévia interativa quando disponível. Deve abrir localmente no navegador desktop sem instalação, serviços externos ou conta. Não publique. Não crie backend, banco de dados ou integrações.
- Use dados fictícios em memória. Uma alteração precisa aparecer nas telas relacionadas durante a sessão. Não use meus arquivos pessoais como dados de demonstração. Exemplos numéricos da especificação são independentes. Construa uma única base coerente para as telas.
- Abra diretamente em Hoje. Priorize a leitura em 1366 × 768 e 1920 × 1080. Teste também uma janela estreita, navegação por teclado, contraste, fechamento com Esc e movimento reduzido. Evite rolagem horizontal da página, efeitos por trás dos textos e blocos explicando a interface.

## Experiência que quero testar

1. **Hoje.** Deixe visíveis as prioridades, a tarefa atual, o cronômetro, o progresso do dia e a ação de criar uma quest. Mostre Rank, título, XP e uma próxima conquista em espaço compacto. Abra campos opcionais sob demanda. Quero poder criar, editar, marcar entrega, selecionar até três prioridades, concluir, desfazer, reagendar, visualizar amanhã, planejar uma recorrência e registrar tempo manualmente.
2. **Foco.** Faça o cronômetro funcionar. Permita escolher modo, iniciar, pausar, retomar, encerrar e alternar para a visualização reduzida sem perder a sessão. Inclua uma opção de teste de 10 segundos no menu de demonstração. O fim do cronômetro mantém a tarefa aberta até eu concluí-la.
3. **Encerrar dia.** Mostre o resumo calculado, uma pendência, a seleção de motivo e destino, a reflexão opcional e o planejamento de amanhã. Ao transferir uma tarefa, mantenha o tempo registrado e o histórico do dia original.
4. **Dashboard.** Crie as abas Visão geral, Execução e Diagnóstico conforme a seção 5.11. Inclua todos os detalhamentos das seções 5 a 7. Permita alternar semana e mês, filtrar, selecionar um dia do calendário, abrir as evidências de um insight e consultar a tarefa relacionada a um impedimento. Use os detalhes para reduzir a quantidade de informação simultânea.
5. **Perfil.** Mostre emblema, Rank, nível, barra de XP, título, estatísticas, três próximas conquistas, últimas obtidas e histórico. Inclua as 36 conquistas em grupos expansíveis, estados bloqueado e liberado, requisitos, raridades e os 15 títulos. Oculte nome e condição dos segredos ainda bloqueados. Permita equipar e remover um título e confira o reflexo em Hoje.
6. **Configurações.** Abra em painel secundário. Permita testar preferências de foco, categorias, metas, som e movimento reduzido. Mostre o fluxo de backup e restauração com dados de demonstração, identifique qualquer simulação e não altere arquivos reais.

## Cenários reproduzíveis

Disponibilize em um menu discreto “Demonstração”, fora da navegação principal, a restauração dos dados de exemplo e estes cenários independentes.

- **Primeiro uso** — Nível 1, Rank E, nenhuma tarefa. Criar e concluir a primeira quest libera O Despertar. Desfazer e concluir de novo não duplica XP nem emblema.
- **Dia em andamento** — Exercícios AWS, projeto de RAG e publicação no LinkedIn. Inclua atividades concluídas, pendentes e uma em foco. Deixe visível como encerrar a sessão e o dia.
- **Conquista épica** — Partir de 99h50 e registrar 10 minutos. Desbloquear Formação do Núcleo Dourado, mostrar +250 XP de conquista e permitir equipar Cultivador do Núcleo Dourado.
- **Segredo** — Concluir uma tarefa adiada em três datas distintas. Revelar Rompedor de Correntes apenas após a conclusão.
- **Promoção** — Partir do nível 29, Rank C, próximo do nível 30. Concluir uma quest e mostrar a passagem para B. Use limites de XP demonstrativos. Permita repetir a animação fora do fluxo normal sem gerar XP.
- **Sem dados** — Exibir período vazio, filtro sem resultados e ausência de metas. Oferecer uma saída clara para cada estado.

## Validação

Antes de entregar, percorra os fluxos principais e corrija botões sem resposta, sobreposições, textos cortados, resultados incoerentes e diálogos sem saída. Ações que dependam de infraestrutura podem ser simuladas desde que isso fique claro. Informe na entrega o que funciona, o que é simulado e o que não foi possível testar. Quero abrir e interagir com o arquivo, além de poder solicitar ajustes pontuais na próxima rodada.
