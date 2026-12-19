import { GROUP_CUTS, type Rarity } from './tables.js';

export interface Achievement {
  name: string;
  /** Requisito em texto (nas secretas, só aparece depois do desbloqueio). */
  requirement: string;
  /** Texto narrativo. */
  story: string;
  rarity: Rarity;
  /** Título equipável que a conquista libera, ou nulo. */
  title: string | null;
}

type Row = [name: string, requirement: string, story: string, rarity: Rarity, title: string];

/** Catálogo da V8 (`badges`), na mesma ordem: o índice é a identidade da conquista. */
const ROWS: Row[] = [
  [
    'O Despertar',
    '1 quest',
    'O sistema reconheceu sua presença. Sua primeira missão ficou registrada.',
    'Comum',
    'O Desperto',
  ],
  ['Aprendiz da Guilda', '10 quests', 'Seu nome apareceu no registro da guilda.', 'Incomum', '—'],
  [
    'Caçador de Missões',
    '50 quests',
    'A guilda já sabe a quem confiar uma missão difícil.',
    'Rara',
    '—',
  ],
  [
    'Guerreiro Veterano',
    '100 quests',
    'Cem batalhas deixaram marcas na sua lâmina.',
    'Rara',
    'Guerreiro Veterano',
  ],
  ['Executor Implacável', '500 quests', 'Quinhentas missões levam o seu selo.', 'Épica', '—'],
  [
    'Senhor das Mil Batalhas',
    '1.000 quests',
    'Os cronistas reservaram um volume inteiro para seus feitos.',
    'Lendária',
    'Senhor das Mil Batalhas',
  ],
  ['Primeiro Cultivo', '30 minutos', 'Por alguns instantes, o mundo silenciou.', 'Comum', '—'],
  ['Percepção do Qi', '5 horas', 'Você sentiu a primeira corrente de energia.', 'Incomum', '—'],
  [
    'Fundação Espiritual',
    '25 horas',
    'Pedra por pedra, você firmou os alicerces do cultivo.',
    'Rara',
    '—',
  ],
  [
    'Formação do Núcleo Dourado',
    '100 horas',
    'A energia de cada sessão se condensou num núcleo dourado.',
    'Épica',
    'Cultivador do Núcleo Dourado',
  ],
  [
    'Nascimento da Alma',
    '250 horas',
    'Uma nova consciência desperta no centro do núcleo.',
    'Épica',
    '—',
  ],
  [
    'Tribulação Celestial',
    '500 horas',
    'Os céus reconheceram seu avanço. A tempestade chegou.',
    'Lendária',
    '—',
  ],
  [
    'Ascensão Imortal',
    '1.000 horas',
    'Você cruzou a última fronteira do reino mortal.',
    'Mítica',
    'Imortal',
  ],
  ['Chama Persistente', '1 semana', 'A primeira chama resistiu ao vento.', 'Incomum', '—'],
  ['Coração de Ferro', '4 semanas', 'A repetição começou a temperar sua vontade.', 'Rara', '—'],
  [
    'Espírito Indomável',
    '8 semanas',
    'Mesmo nos dias difíceis, você reencontrou o caminho.',
    'Rara',
    'Espírito Indomável',
  ],
  [
    'Juramento Inquebrável',
    '12 semanas',
    'Sua palavra ganhou o peso de um juramento.',
    'Épica',
    '—',
  ],
  [
    'Coração do Dragão',
    '26 semanas',
    'A chama que você alimentou agora pulsa no peito de um dragão.',
    'Lendária',
    '—',
  ],
  [
    'O Inabalável',
    '52 semanas',
    'As estações mudaram e você continuou voltando ao caminho.',
    'Mítica',
    'O Inabalável',
  ],
  ['A Primeira Obra', '1 entrega', 'Uma ideia ganhou forma em suas mãos.', 'Incomum', '—'],
  [
    'Forjador de Destinos',
    '5 entregas',
    'Cada golpe na forja abriu uma nova possibilidade.',
    'Rara',
    '—',
  ],
  [
    'Mestre da Forja',
    '10 entregas',
    'Suas obras carregam uma assinatura reconhecível.',
    'Rara',
    'Mestre da Forja',
  ],
  [
    'Arquiteto de Sonhos',
    '25 entregas',
    'Onde havia esboços, agora se ergue uma cidade.',
    'Épica',
    '—',
  ],
  [
    'Criador de Relíquias',
    '50 entregas',
    'As obras saídas da sua forja atravessam gerações.',
    'Lendária',
    '—',
  ],
  [
    'Forjador de Mundos',
    '100 entregas',
    'Cem obras depois, você já pode traçar o mapa de um mundo.',
    'Mítica',
    'Forjador de Mundos',
  ],
  ['Precisão Absoluta', '1 dia', 'Você escolheu o alvo e cumpriu sua missão.', 'Comum', '—'],
  ['Estrategista', '10 dias', 'Você aprendeu a reconhecer a batalha decisiva.', 'Rara', '—'],
  ['General Invicto', '50 dias', 'Cada movimento do seu exército tem um propósito.', 'Épica', '—'],
  [
    'Monarca da Ordem',
    '100 dias',
    'Mesmo em meio ao caos, você sabe o que vem primeiro.',
    'Lendária',
    'Monarca da Ordem',
  ],
  [
    'O Retorno do Herói',
    'Concluir uma quest após 7 dias completos sem atividade registrada, havendo atividade anterior.',
    'A guilda guardou o seu lugar.',
    'Incomum',
    '—',
  ],
  [
    'Rompedor de Correntes',
    'Concluir a mesma quest após adiá-la em 3 datas distintas.',
    'O último elo caiu. Uma missão antiga chegou ao fim.',
    'Rara',
    'Rompedor de Correntes',
  ],
  [
    'Do Conhecimento à Realidade',
    'Na mesma semana e categoria, concluir um estudo teórico, uma prática e uma entrega.',
    'O saber deixou as páginas do manuscrito e ganhou forma.',
    'Rara',
    '—',
  ],
  [
    'Ressurgido das Cinzas',
    'Após 2 semanas planejadas seguidas abaixo de 50% de dias cumpridos, alcançar 2 semanas consistentes seguidas.',
    'Sob as cinzas ainda havia uma centelha.',
    'Épica',
    'Ressurgido das Cinzas',
  ],
  [
    'Anomalia do Sistema',
    'Por 4 semanas seguidas, atingir todas as metas semanais previamente definidas (mínimo 1 por semana), cumprir todas as prioridades em pelo menos 80% dos dias planejados e concluir ao menos 1 entrega por semana.',
    'O sistema solicitou uma reavaliação da sua classificação.',
    'Épica',
    'Anomalia do Sistema',
  ],
  [
    'O Monarca sem Coroa',
    '250 h de foco, 500 quests, 15 entregas e 12 semanas consistentes.',
    'A guilda reconheceu seu reinado antes mesmo da coroação.',
    'Lendária',
    'Monarca sem Coroa',
  ],
  [
    'Aquele que Desafiou os Céus',
    '1.000 h de foco, 1.000 quests, 50 entregas, 52 semanas consistentes e 100 dias com todas as prioridades cumpridas.',
    'Os céus traçaram um limite. Você escreveu o próximo capítulo.',
    'Mítica',
    'Aquele que Desafiou os Céus',
  ],
];

/**
 * As 36 conquistas, na ordem da V8. A chamada é marcada como pura: quem só usa outros nomes deste
 * módulo (a web) não leva o catálogo, com os segredos, para o navegador.
 */
export const ACHIEVEMENTS: readonly Achievement[] = /* @__PURE__ */ ROWS.map(
  ([name, requirement, story, rarity, title]) => ({
    name,
    requirement,
    story,
    rarity,
    title: title === '—' ? null : title,
  }),
);

/** Índice do grupo (em `GROUPS`) da conquista `i`. */
export function group(i: number): number {
  return GROUP_CUTS.findLastIndex((start) => i >= start);
}

/** Grupo do Caminho do Cultivo (tempo de foco). */
export const CULTIVATION_GROUP = 1;
/** Grupo das conquistas secretas. */
export const SECRET_GROUP = 5;
/** Grupo dos feitos lendários. */
export const LEGENDARY_GROUP = 6;

/** Só as do Caminho do Cultivo (índices 6–12) ficam para sempre depois de obtidas (D4). */
export function isPermanent(i: number): boolean {
  return group(i) === CULTIVATION_GROUP;
}

export interface TitleEntry {
  title: string;
  /** Índice da conquista que libera o título. */
  achievement: number;
}

/** Os 15 títulos equipáveis, com a conquista de origem. */
export function titles(): TitleEntry[] {
  return ACHIEVEMENTS.flatMap((a, achievement) =>
    a.title === null ? [] : [{ title: a.title, achievement }],
  );
}

/** Ícones que uma categoria pode usar (editor de categoria da V8), com o nome mostrado. */
export const CATEGORY_ICONS = [
  ['skill', 'Cristal'],
  ['book', 'Livro'],
  ['cloud', 'Nuvem'],
  ['heart', 'Coração'],
  ['flag', 'Bandeira'],
  ['code', 'Código'],
  ['star', 'Estrela'],
  ['bag', 'Pasta'],
  ['home', 'Casa'],
  ['FE', 'Cruz'],
] as const;

/** Cor inicial de uma categoria nova (a V8 usa o seletor nativo de cor). */
export const DEFAULT_CATEGORY_COLOR = '#6cefff';
