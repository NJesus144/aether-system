/** Tabelas fixas da V8: ranks, raridades, grupos, cadastros iniciais, atributos e modos de foco. */

/** Rótulos curtos dos dias da semana (0 = domingo). */
export const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

/** Ranks, do menor ao maior. */
export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'] as const;
export type Rank = (typeof RANKS)[number];

/** Nível a partir do qual cada Rank começa (mesma posição de `RANKS`). */
export const RANK_LEVELS = [1, 10, 20, 30, 40, 50, 75, 100] as const;

/** Classe de cada Rank (mesma posição de `RANKS`). */
export const RANK_CLASSES = [
  'Desperto',
  'Aprendiz',
  'Veterano',
  'Elite',
  'Mestre',
  'Ascendente',
  'Monarca',
  'Transcendente',
] as const;

/** Cor de cada Rank (mesma posição de `RANKS`). */
export const RANK_COLORS = [
  '#c9d6ed',
  '#71f6af',
  '#6ccfff',
  '#cda4ff',
  '#ff808c',
  '#ffdb77',
  '#88efff',
  '#f1fcff',
] as const;

/** Raridades das conquistas, da mais comum à mais rara. */
export const RARITIES = ['Comum', 'Incomum', 'Rara', 'Épica', 'Lendária', 'Mítica'] as const;
export type Rarity = (typeof RARITIES)[number];

/** XP de cada raridade (mesma posição de `RARITIES`). */
export const RARITY_PRIZES = [25, 50, 100, 250, 500, 1000] as const;

/** Grupos do catálogo de conquistas. */
export const GROUPS = [
  'Caminho do Caçador',
  'Caminho do Cultivo',
  'Caminho da Vontade',
  'Caminho da Criação',
  'Caminho do Estrategista',
  'Conquistas secretas',
  'Feitos lendários',
] as const;

/** Índice da primeira conquista de cada grupo; o último valor é o total (36). */
export const GROUP_CUTS = [0, 6, 13, 19, 25, 29, 34, 36] as const;

/**
 * Meta de cada conquista dos cinco caminhos (índices 0–28), na unidade do grupo:
 * quests, segundos de foco, semanas consistentes, entregas e dias com todas as prioridades.
 */
export const NEEDS = [
  1, 10, 50, 100, 500, 1000, 1800, 18000, 90000, 360000, 900000, 1800000, 3600000, 1, 4, 8, 12, 26,
  52, 1, 5, 10, 25, 50, 100, 1, 10, 50, 100,
] as const;

/** Tipos de atividade iniciais. A posição importa: 0 = Estudo teórico, 1 = Prática, 5 = Outros. */
export const INITIAL_ACTIVITY_TYPES = [
  'Estudo teórico',
  'Prática',
  'Projeto',
  'Revisão',
  'Produção',
  'Outros',
] as const;

/** Motivos de impedimento iniciais. */
export const INITIAL_REASONS = [
  'Distração',
  'Procrastinação',
  'Cansaço',
  'Falta de tempo',
  'Planejamento excessivo',
  'Dificuldade técnica',
  'Falta de conhecimento',
  'Imprevisto',
  'Mudança de prioridade',
  'Dependência externa',
  'Erro de estimativa',
  'Outros',
] as const;

export interface InitialCategory {
  name: string;
  color: string;
  icon: string;
}

/** Categorias iniciais. */
export const INITIAL_CATEGORIES: readonly InitialCategory[] = [
  { name: 'Engenharia de IA', color: '#64dcff', icon: 'skill' },
  { name: 'AWS', color: '#f5be68', icon: 'cloud' },
  { name: 'Desenvolvimento', color: '#ba9eff', icon: 'code' },
  { name: 'Inglês', color: '#6ce1ac', icon: 'book' },
  { name: 'Carreira', color: '#f795c5', icon: 'bag' },
  { name: 'Leitura', color: '#e6d489', icon: 'book' },
  { name: 'Pessoal', color: '#95b5ff', icon: 'home' },
  { name: 'Saúde', color: '#fc9079', icon: 'heart' },
  { name: 'Fé', color: '#e3b1ff', icon: 'FE' },
];

/** Nome mostrado para quest sem categoria. */
export const UNCATEGORIZED = 'Não categorizado';

export type AttributeKey = 'STR' | 'INT' | 'FE';

export interface Attribute {
  key: AttributeKey;
  /** Rótulo na tela (FE aparece como "FÉ"). */
  label: string;
  name: string;
  description: string;
  color: string;
}

/** Atributos (STR, INT, FÉ). */
export const ATTRIBUTES: readonly Attribute[] = [
  {
    key: 'STR',
    label: 'STR',
    name: 'Força',
    description: 'Treinos, artes marciais, corrida e cardio.',
    color: '#ffac76',
  },
  {
    key: 'INT',
    label: 'INT',
    name: 'Inteligência',
    description: 'Estudo, leitura, prática e projetos.',
    color: '#77dcff',
  },
  {
    key: 'FE',
    label: 'FÉ',
    name: 'Espiritualidade',
    description: 'Devocional, oração e leitura bíblica.',
    color: '#e3b1ff',
  },
];

/** Nomes dos modos de foco (sem o modo de teste de 10 s: decisão D8). */
export const FOCUS_MODE_NAMES = [
  'Clássico',
  'Deep Work',
  'Imersão',
  'Personalizado',
  'Cronômetro livre',
] as const;
